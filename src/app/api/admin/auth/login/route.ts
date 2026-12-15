import { NextResponse } from "next/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { verifyAdminCredentialPassword } from "@/lib/supabase/admin-password";

function getServiceKey(): string {
  return (
    process.env.SUPABASE_SECRET_KEY ??
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    ""
  ).trim();
}

export async function POST(request: Request) {
  const serviceKey = getServiceKey();
  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();

  if (!serviceKey || !supabaseUrl) {
    return NextResponse.json({ fallback: true }, { status: 501 });
  }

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

  const adminClient = createAdminClient(supabaseUrl, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  // Verify against portfolio_admin_settings (or initial password 25b11ai865)
  const check = await verifyAdminCredentialPassword(adminClient, password);
  if (!check.valid) {
    return NextResponse.json(
      { error: "Invalid login credentials." },
      { status: 401 }
    );
  }

  // Ensure the Supabase Auth user has this exact password set (no email sent!)
  const { data: usersData, error: listErr } =
    await adminClient.auth.admin.listUsers({
      page: 1,
      perPage: 100,
    });

  if (listErr) {
    return NextResponse.json({ error: listErr.message }, { status: 500 });
  }

  const existingUser = usersData.users.find(
    (u) => (u.email ?? "").trim().toLowerCase() === email
  );

  if (existingUser) {
    const { error: updateErr } =
      await adminClient.auth.admin.updateUserById(existingUser.id, {
        password,
        email_confirm: true,
      });
    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }
  } else {
    const { error: createErr } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (createErr) {
      return NextResponse.json({ error: createErr.message }, { status: 500 });
    }
  }

  // Sign in through the SSR server client so auth cookies are attached to the response
  const serverSupabase = await createServerClient();
  const { error: signInErr } = await serverSupabase.auth.signInWithPassword({
    email,
    password,
  });

  if (signInErr) {
    return NextResponse.json({ error: signInErr.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, email });
}
