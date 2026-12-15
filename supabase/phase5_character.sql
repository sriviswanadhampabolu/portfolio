-- ============================================================================
-- Phase 5 Incremental Migration: Hero 3D Character Fields (Supabase)
-- Run this if you already ran supabase/schema.sql in Phase 3/4
-- ============================================================================

ALTER TABLE public.portfolio_profile
  ADD COLUMN IF NOT EXISTS character_photo_url TEXT NOT NULL DEFAULT '/images/student-photo.jpg',
  ADD COLUMN IF NOT EXISTS character_glb_url TEXT,
  ADD COLUMN IF NOT EXISTS character_mode TEXT NOT NULL DEFAULT '2.5d',
  ADD COLUMN IF NOT EXISTS character_depth_strength NUMERIC(3, 2) NOT NULL DEFAULT 0.38;
