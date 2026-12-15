"use client";

import { createClient } from "@/lib/supabase/client";
import type { SiteConfig } from "@/types/portfolio";

export interface SaveSiteConfigResult {
  ok: boolean;
  needsMigration?: boolean;
  error?: string;
}

export async function saveSiteConfigToSupabase(
  profileId: number,
  siteConfig: SiteConfig
): Promise<SaveSiteConfigResult> {
  const supabase = createClient();
  const { error } = await supabase
    .from("portfolio_profile")
    .update({
      site_config: siteConfig,
      updated_at: new Date().toISOString(),
    })
    .eq("id", profileId);

  if (error) {
    const msg = error.message ?? "Unable to save site customization.";
    const needsMigration =
      msg.includes("site_config") ||
      error.code === "PGRST204" ||
      error.code === "42703";
    return {
      ok: false,
      needsMigration,
      error: needsMigration
        ? "Run supabase/phase7_customizations_and_auth.sql in your Supabase SQL Editor to persist heading and theme customizations."
        : msg,
    };
  }

  return { ok: true };
}
