import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/supabase/admin-auth";

function isFeatureEnabled(): boolean {
  return process.env.NEXT_PUBLIC_ENABLE_3D_MODEL_GEN === "true";
}

function getApiConfig() {
  const apiKey = (process.env.IMAGE_TO_3D_API_KEY ?? "").trim();
  const apiUrl = (
    process.env.IMAGE_TO_3D_API_URL ??
    "https://api.meshy.ai/openapi/v1/image-to-3d"
  ).trim();
  return { apiKey, apiUrl };
}

export async function POST(request: Request) {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  if (!isFeatureEnabled()) {
    return NextResponse.json(
      {
        error:
          "3D model generation is disabled. Set NEXT_PUBLIC_ENABLE_3D_MODEL_GEN=true and IMAGE_TO_3D_API_KEY in .env.local to enable Step B.",
      },
      { status: 403 }
    );
  }

  const { apiKey, apiUrl } = getApiConfig();
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "IMAGE_TO_3D_API_KEY is not configured on the server. Falling back to 2.5D depth-map mode.",
      },
      { status: 503 }
    );
  }

  let body: { imageUrl?: string } = {};
  try {
    body = (await request.json()) as { imageUrl?: string };
  } catch {
    body = {};
  }

  const imageUrl = (body.imageUrl ?? "").trim();
  if (!imageUrl || !/^https?:\/\//i.test(imageUrl)) {
    return NextResponse.json(
      {
        error:
          "Image-to-3D APIs require a publicly accessible HTTPS image URL (upload a photo via the Upload Image button first).",
      },
      { status: 400 }
    );
  }

  try {
    const upstream = await fetch(apiUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        image_url: imageUrl,
        enable_pbr: true,
        should_remesh: true,
        topology: "triangle",
      }),
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
    });

    const rawText = await upstream.text();
    let data: Record<string, unknown> = {};
    try {
      data = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      data = {};
    }

    if (!upstream.ok) {
      return NextResponse.json(
        {
          error: `3D API returned ${upstream.status}: ${
            String(data.message ?? data.error ?? rawText).slice(0, 200)
          }`,
        },
        { status: upstream.status }
      );
    }

    const directGlb =
      (data.model_urls as Record<string, unknown> | undefined)?.glb ??
      data.glb_url;
    if (typeof directGlb === "string" && directGlb.startsWith("http")) {
      return NextResponse.json({
        status: "succeeded",
        glbUrl: directGlb,
      });
    }

    const taskId = String(data.result ?? data.task_id ?? data.id ?? "");
    if (!taskId) {
      return NextResponse.json(
        {
          error:
            "Image-to-3D provider did not return a taskId or .glb URL. Falling back to 2.5D mode.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      status: "processing",
      taskId,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Image-to-3D generation request failed.",
      },
      { status: 502 }
    );
  }
}

export async function GET(request: Request) {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  if (!isFeatureEnabled()) {
    return NextResponse.json(
      { error: "3D model generation feature flag is disabled." },
      { status: 403 }
    );
  }

  const { apiKey, apiUrl } = getApiConfig();
  if (!apiKey) {
    return NextResponse.json(
      { error: "IMAGE_TO_3D_API_KEY is not configured." },
      { status: 503 }
    );
  }

  const { searchParams } = new URL(request.url);
  const taskId = (searchParams.get("taskId") ?? "").trim();
  if (!taskId || !/^[a-zA-Z0-9_-]{4,128}$/.test(taskId)) {
    return NextResponse.json({ error: "Invalid taskId." }, { status: 400 });
  }

  try {
    const statusRes = await fetch(
      `${apiUrl.replace(/\/$/, "")}/${encodeURIComponent(taskId)}`,
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
        signal: AbortSignal.timeout(10000),
        cache: "no-store",
      }
    );

    if (!statusRes.ok) {
      return NextResponse.json(
        { error: `Status check failed (${statusRes.status}).` },
        { status: statusRes.status }
      );
    }

    const payload = (await statusRes.json()) as Record<string, unknown>;
    const rawStatus = String(payload.status ?? "").toUpperCase();
    const glbUrl =
      ((payload.model_urls as Record<string, unknown> | undefined)?.glb as
        | string
        | undefined) ??
      (typeof payload.glb_url === "string" ? payload.glb_url : undefined);

    if (rawStatus === "SUCCEEDED" && glbUrl) {
      return NextResponse.json({
        status: "succeeded",
        progress: 100,
        glbUrl,
      });
    }

    if (rawStatus === "FAILED" || rawStatus === "EXPIRED") {
      return NextResponse.json({
        status: "failed",
        error: String(
          (payload.task_error as Record<string, unknown> | undefined)?.message ??
            "3D generation failed on provider."
        ),
      });
    }

    return NextResponse.json({
      status: "processing",
      progress: Number(payload.progress ?? 0),
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to poll 3D task status.",
      },
      { status: 502 }
    );
  }
}
