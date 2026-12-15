"use client";

import { createClient } from "@/lib/supabase/client";

export type OrderableTable =
  | "portfolio_projects"
  | "portfolio_certifications"
  | "portfolio_achievements"
  | "portfolio_skill_groups"
  | "portfolio_social_links";

export async function reorderRowsInSupabase<T extends { id: string; sortOrder: number }>(
  table: OrderableTable,
  items: T[],
  index: number,
  direction: -1 | 1
): Promise<T[]> {
  const targetIndex = index + direction;
  if (targetIndex < 0 || targetIndex >= items.length) {
    return items;
  }

  const next = [...items];
  const [moved] = next.splice(index, 1);
  next.splice(targetIndex, 0, moved);

  const normalized = next.map((item, idx) => ({
    ...item,
    sortOrder: idx,
  }));

  const supabase = createClient();
  const updates = normalized.map((item) =>
    supabase
      .from(table)
      .update({ sort_order: item.sortOrder, updated_at: new Date().toISOString() })
      .eq("id", item.id)
  );

  const results = await Promise.all(updates);
  const firstErr = results.find((r) => r.error)?.error;
  if (firstErr) {
    throw new Error(firstErr.message);
  }

  return normalized;
}
