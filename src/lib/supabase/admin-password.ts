import crypto from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

const INITIAL_ADMIN_PASSWORD =
  process.env.ADMIN_INITIAL_PASSWORD ?? "25b11ai865";

export function hashAdminPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(plain, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPasswordAgainstHash(
  plain: string,
  storedHash: string
): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  try {
    const derived = crypto.scryptSync(plain, salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function timingSafeStringMatch(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a).digest();
  const hashB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export async function verifyAdminCredentialPassword(
  supabase: SupabaseClient,
  plainPassword: string
): Promise<{ valid: boolean; hasCustomPassword: boolean; missingTable: boolean }> {
  const { data, error } = await supabase
    .from("portfolio_admin_settings")
    .select("password_hash")
    .eq("id", "primary")
    .maybeSingle();

  if (error) {
    const msg = error.message ?? "";
    const missingTable =
      error.code === "PGRST205" ||
      error.code === "42P01" ||
      msg.includes("Could not find the table") ||
      msg.includes("does not exist");

    if (missingTable) {
      return {
        valid: timingSafeStringMatch(plainPassword, INITIAL_ADMIN_PASSWORD),
        hasCustomPassword: false,
        missingTable: true,
      };
    }

    return {
      valid: false,
      hasCustomPassword: false,
      missingTable: false,
    };
  }

  if (data && typeof data.password_hash === "string" && data.password_hash) {
    return {
      valid: verifyPasswordAgainstHash(plainPassword, data.password_hash),
      hasCustomPassword: true,
      missingTable: false,
    };
  }

  return {
    valid: timingSafeStringMatch(plainPassword, INITIAL_ADMIN_PASSWORD),
    hasCustomPassword: false,
    missingTable: false,
  };
}
