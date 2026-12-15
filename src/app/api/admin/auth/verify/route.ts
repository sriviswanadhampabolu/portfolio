import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/supabase/admin-auth";
import { verifyAdminCredentialPassword } from "@/lib/supabase/admin-password";

export async function POST(request: Request) {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  let body: { email?: string; password?: string } = {};
  try {
    body = (await request.json()) as { email?: string; password?: string };
  } catch {
    body = {};
  }

  const email = (body.email ?? "").trim().toLowerCase();
  const password = body.password ?? "";
  const configuredAdmin = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();

  if (!email || !configuredAdmin || email !== configuredAdmin) {
    return NextResponse.json(
      { error: "Only the portfolio owner email is authorized for Admin Mode." },
      { status: 403 }
    );
  }

  if (!password) {
    return NextResponse.json(
      { error: "Password is required." },
      { status: 400 }
    );
  }

  const check = await verifyAdminCredentialPassword(auth.supabase, password);
  if (!check.valid) {
    return NextResponse.json(
      { error: "Incorrect admin password." },
      { status: 401 }
    );
  }

  return NextResponse.json({
    ok: true,
    email: auth.userEmail,
  });
}
