-- ============================================================================
-- Phase 6 Incremental Migration: Custom / AI-Made 3D ID Card Front (Supabase)
-- Run this in Supabase Dashboard -> SQL Editor
-- ============================================================================

ALTER TABLE public.portfolio_profile
  ADD COLUMN IF NOT EXISTS id_card_front_mode TEXT NOT NULL DEFAULT 'default',
  ADD COLUMN IF NOT EXISTS id_card_front_image_url TEXT,
  ADD COLUMN IF NOT EXISTS id_card_front_overlay BOOLEAN NOT NULL DEFAULT false;
