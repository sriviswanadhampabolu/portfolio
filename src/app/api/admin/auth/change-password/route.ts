import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/supabase/admin-auth";
import {
  hashAdminPassword,
  verifyAdminCredentialPassword,
} from "@/lib/supabase/admin-password";

export async function POST(request: Request) {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  let body: { currentPassword?: string; newPassword?: string } = {};
  try {
    body = (await request.json()) as {
      currentPassword?: string;
      newPassword?: string;
    };
  } catch {
    body = {};
  }

  const currentPassword = body.currentPassword ?? "";
  const newPassword = (body.newPassword ?? "").trim();

  if (!currentPassword || !newPassword) {
    return NextResponse.json(
      { error: "Both current password and new password are required." },
      { status: 400 }
    );
  }

  if (newPassword.length < 6) {
    return NextResponse.json(
      { error: "New password must be at least 6 characters long." },
      { status: 400 }
    );
  }

  const check = await verifyAdminCredentialPassword(
    auth.supabase,
    currentPassword
  );

  if (!check.valid) {
    return NextResponse.json(
      { error: "Current password is incorrect." },
      { status: 401 }
    );
  }

  const nextHash = hashAdminPassword(newPassword);
  const { error: upsertError } = await auth.supabase
    .from("portfolio_admin_settings")
    .upsert(
      {
        id: "primary",
        password_hash: nextHash,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );

  if (upsertError) {
    const msg = upsertError.message ?? "Failed to update password.";
    const needsMigration =
      upsertError.code === "PGRST205" ||
      upsertError.code === "42P01" ||
      msg.includes("Could not find the table") ||
      msg.includes("does not exist");

    return NextResponse.json(
      {
        error: needsMigration
          ? "Run supabase/phase7_customizations_and_auth.sql in your Supabase SQL Editor first to persist password changes."
          : msg,
        needsMigration,
      },
      { status: needsMigration ? 503 : 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    message: "Admin password updated successfully.",
  });
}
