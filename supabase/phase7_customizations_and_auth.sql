-- ============================================================================
-- Phase 7 Migration: Site Customizations (Headings/Theme) & Admin Password
-- Run this once in your Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Add site_config JSONB to portfolio_profile for section headings,
--    layout preferences, hero CTAs, visibility toggles, and theme presets.
ALTER TABLE public.portfolio_profile
  ADD COLUMN IF NOT EXISTS site_config JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 2. Admin-only credentials settings table (no anon access; strictly admin RLS)
CREATE TABLE IF NOT EXISTS public.portfolio_admin_settings (
  id TEXT PRIMARY KEY DEFAULT 'primary',
  password_hash TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

GRANT SELECT, INSERT, UPDATE ON public.portfolio_admin_settings TO authenticated;
ALTER TABLE public.portfolio_admin_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin read portfolio_admin_settings" ON public.portfolio_admin_settings;
CREATE POLICY "Admin read portfolio_admin_settings" ON public.portfolio_admin_settings
  FOR SELECT TO authenticated
  USING ((SELECT public.is_portfolio_admin()));

DROP POLICY IF EXISTS "Admin insert portfolio_admin_settings" ON public.portfolio_admin_settings;
CREATE POLICY "Admin insert portfolio_admin_settings" ON public.portfolio_admin_settings
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_portfolio_admin()));

DROP POLICY IF EXISTS "Admin update portfolio_admin_settings" ON public.portfolio_admin_settings;
CREATE POLICY "Admin update portfolio_admin_settings" ON public.portfolio_admin_settings
  FOR UPDATE TO authenticated
  USING ((SELECT public.is_portfolio_admin()))
  WITH CHECK ((SELECT public.is_portfolio_admin()));
