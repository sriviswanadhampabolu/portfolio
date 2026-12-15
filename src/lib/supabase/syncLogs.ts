"use client";

import { createClient } from "@/lib/supabase/client";
import type {
  PortfolioSyncLog,
  SyncChangeItem,
  SyncSource,
} from "@/types/portfolio";

export async function recordSyncLog(params: {
  source: SyncSource;
  summary: string;
  addedCount: number;
  updatedCount: number;
  changes: SyncChangeItem[];
  syncedBy: string;
}): Promise<PortfolioSyncLog | null> {
  const supabase = createClient();

  const { data, error } = await supabase
    .from("portfolio_sync_logs")
    .insert({
      source: params.source,
      summary: params.summary,
      added_count: params.addedCount,
      updated_count: params.updatedCount,
      changes: params.changes,
      synced_by: params.syncedBy,
    })
    .select("*")
    .maybeSingle();

  if (error || !data) {
    console.warn("Could not persist sync log:", error?.message);
    return null;
  }

  return {
    id: String(data.id),
    source: (data.source as SyncSource) ?? params.source,
    summary: String(data.summary ?? params.summary),
    addedCount: Number(data.added_count ?? params.addedCount),
    updatedCount: Number(data.updated_count ?? params.updatedCount),
    changes: Array.isArray(data.changes)
      ? (data.changes as SyncChangeItem[])
      : params.changes,
    syncedBy: String(data.synced_by ?? params.syncedBy),
    syncedAt: String(data.synced_at ?? new Date().toISOString()),
  };
}
