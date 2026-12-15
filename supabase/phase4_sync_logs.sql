-- ============================================================================
-- Phase 4 Incremental Migration: Sync History & Change Logs (Supabase)
-- Run this if you already ran supabase/schema.sql in Phase 3
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.portfolio_sync_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source TEXT NOT NULL,
  summary TEXT NOT NULL,
  added_count INTEGER NOT NULL DEFAULT 0,
  updated_count INTEGER NOT NULL DEFAULT 0,
  changes JSONB NOT NULL DEFAULT '[]'::jsonb,
  synced_by TEXT NOT NULL,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sync_logs_time
  ON public.portfolio_sync_logs (synced_at DESC);

GRANT SELECT, INSERT, DELETE ON public.portfolio_sync_logs TO authenticated;
ALTER TABLE public.portfolio_sync_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin read portfolio_sync_logs" ON public.portfolio_sync_logs;
CREATE POLICY "Admin read portfolio_sync_logs" ON public.portfolio_sync_logs
  FOR SELECT TO authenticated
  USING ((SELECT public.is_portfolio_admin()));

DROP POLICY IF EXISTS "Admin insert portfolio_sync_logs" ON public.portfolio_sync_logs;
CREATE POLICY "Admin insert portfolio_sync_logs" ON public.portfolio_sync_logs
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_portfolio_admin()));

DROP POLICY IF EXISTS "Admin delete portfolio_sync_logs" ON public.portfolio_sync_logs;
CREATE POLICY "Admin delete portfolio_sync_logs" ON public.portfolio_sync_logs
  FOR DELETE TO authenticated
  USING ((SELECT public.is_portfolio_admin()));
