import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/supabase/admin-auth";
import type { CertUrlCandidate } from "@/types/portfolio";

const ALLOWED_HOSTS = new Set([
  "credly.com",
  "www.credly.com",
  "coursera.org",
  "www.coursera.org",
  "learn.microsoft.com",
  "www.udemy.com",
  "udemy.com",
  "freecodecamp.org",
  "www.freecodecamp.org",
  "courses.edx.org",
  "credentials.edx.org",
]);

function extractMeta(html: string, property: string): string {
  const escaped = property.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [
    new RegExp(
      `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`,
      "i"
    ),
    new RegExp(
      `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`,
      "i"
    ),
  ];

  for (const regex of patterns) {
    const match = html.match(regex);
    if (match?.[1]) {
      return match[1]
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .trim();
    }
  }
  return "";
}

function extractTitleTag(html: string): string {
  const match = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  return match?.[1]?.trim() ?? "";
}

function parseYearFromDate(value?: string | null): string {
  if (!value) return String(new Date().getFullYear());
  const match = value.match(/\b(20\d{2}|19\d{2})\b/);
  return match?.[1] ?? String(new Date().getFullYear());
}

export async function POST(request: Request) {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  let body: { url?: string } = {};
  try {
    body = (await request.json()) as { url?: string };
  } catch {
    body = {};
  }

  const rawUrl = (body.url ?? "").trim();
  if (!rawUrl) {
    return NextResponse.json(
      { error: "Please provide a Credly, Coursera, or Microsoft Learn certificate URL." },
      { status: 400 }
    );
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    return NextResponse.json(
      { error: "Invalid URL format." },
      { status: 400 }
    );
  }

  const host = parsedUrl.hostname.toLowerCase();
  if (parsedUrl.protocol !== "https:" || !ALLOWED_HOSTS.has(host)) {
    return NextResponse.json(
      {
        error:
          "Supported HTTPS certificate hosts: credly.com, coursera.org, learn.microsoft.com, udemy.com, edx.org, freecodecamp.org.",
      },
      { status: 400 }
    );
  }

  const isCredly = host.includes("credly.com");
  const isMicrosoft = host.includes("learn.microsoft.com");
  const provider: "credly" | "coursera" = isCredly ? "credly" : "coursera";

  let title = "";
  let issuer = isCredly
    ? "Credly Verified Issuer"
    : isMicrosoft
      ? "Microsoft"
      : host.replace(/^www\./, "");
  let year = String(new Date().getFullYear());
  let credentialId = "";
  let skills: string[] = [];
  let warning: string | null = null;

  try {
    if (isCredly) {
      const badgeMatch = parsedUrl.pathname.match(/\/badges\/([a-f0-9-]+)/i);
      if (badgeMatch?.[1]) {
        credentialId = badgeMatch[1].slice(0, 12).toUpperCase();
        const jsonRes = await fetch(
          `https://www.credly.com/badges/${badgeMatch[1]}.json`,
          {
            headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0" },
            signal: AbortSignal.timeout(8000),
            cache: "no-store",
          }
        );

        if (jsonRes.ok) {
          const json = (await jsonRes.json()) as {
            issued_at?: string;
            badge_template?: {
              name?: string;
              skills?: Array<{ name?: string }>;
            };
            issuer?: {
              entities?: Array<{ entity?: { name?: string } }>;
              summary?: string;
            };
          };
          title = json.badge_template?.name ?? "";
          issuer =
            json.issuer?.entities?.[0]?.entity?.name ??
            json.issuer?.summary ??
            issuer;
          year = parseYearFromDate(json.issued_at);
          skills = (json.badge_template?.skills ?? [])
            .map((s) => s.name?.trim() ?? "")
            .filter(Boolean)
            .slice(0, 5);
        }
      }
    }

    if (!title) {
      const htmlRes = await fetch(parsedUrl.toString(), {
        headers: {
          Accept: "text/html,application/xhtml+xml",
          "User-Agent":
            "Mozilla/5.0 (compatible; PortfolioMetadataBot/1.0)",
        },
        signal: AbortSignal.timeout(8000),
        cache: "no-store",
      });

      if (htmlRes.ok) {
        const html = await htmlRes.text();
        const ogTitle =
          extractMeta(html, "og:title") ||
          extractMeta(html, "twitter:title") ||
          extractTitleTag(html);
        const ogDesc =
          extractMeta(html, "og:description") ||
          extractMeta(html, "description");

        title = ogTitle
          .replace(/\s*\|\s*(Coursera|Microsoft Learn).*$/i, "")
          .replace(/\s*-\s*Credly.*$/i, "")
          .replace(/^Completion Certificate for\s+/i, "")
          .trim();

        if (!isCredly && ogDesc) {
          const byMatch = ogDesc.match(/offered by\s+([^.,;]+)/i);
          if (byMatch?.[1]) {
            issuer = byMatch[1].trim();
          }
        }
        year = parseYearFromDate(ogDesc || html.slice(0, 4000));
      } else {
        warning = `Provider returned HTTP ${htmlRes.status}; you can fill or adjust the fields below before saving.`;
      }
    }
  } catch {
    warning =
      "Could not auto-fetch metadata from the provider (blocked or timed out). You can still edit the details below and save.";
  }

  if (!credentialId) {
    const slugTail =
      parsedUrl.pathname.split("/").filter(Boolean).pop() ?? "CERT";
    credentialId = slugTail.slice(0, 14).toUpperCase();
  }

  if (!title) {
    title = isCredly
      ? "Credly Verified Certification"
      : isMicrosoft
        ? "Microsoft Verified Credential"
        : "Verified Online Certification";
    if (!warning) {
      warning =
        "Metadata title was unavailable; please customize the fields before saving.";
    }
  }

  const { data: existingRows } = await auth.supabase
    .from("portfolio_certifications")
    .select("id, verify_url, credential_id, title");

  const existing = (existingRows ?? []).find(
    (r) =>
      String(r.verify_url ?? "").toLowerCase() ===
        parsedUrl.toString().toLowerCase() ||
      (credentialId &&
        String(r.credential_id ?? "").toLowerCase() ===
          credentialId.toLowerCase())
  );

  const candidate: CertUrlCandidate = {
    title,
    issuer,
    year,
    credentialId,
    verifyUrl: parsedUrl.toString(),
    provider,
    skills,
    action: existing ? "update" : "add",
    existingId: existing ? String(existing.id) : undefined,
  };

  return NextResponse.json({
    candidate,
    warning,
  });
}
