import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export type AdminAuthResult =
  | {
      ok: true;
      supabase: Awaited<ReturnType<typeof createClient>>;
      userEmail: string;
    }
  | {
      ok: false;
      response: NextResponse;
    };

export async function requireAdminSession(): Promise<AdminAuthResult> {
  const supabase = await createClient();
  const configuredAdmin = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();

  let userEmail = "";

  const { data: claimsData } = await supabase.auth.getClaims();
  const claimsEmail = claimsData?.claims?.email;
  if (typeof claimsEmail === "string" && claimsEmail.trim()) {
    userEmail = claimsEmail.trim();
  } else {
    const { data: userData } = await supabase.auth.getUser();
    if (userData?.user?.email) {
      userEmail = userData.user.email.trim();
    }
  }

  if (!userEmail) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required. Please sign in at /login first." },
        { status: 401 }
      ),
    };
  }

  if (!configuredAdmin || userEmail.toLowerCase() !== configuredAdmin) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Admin authorization required." },
        { status: 403 }
      ),
    };
  }

  return { ok: true, supabase, userEmail };
}
