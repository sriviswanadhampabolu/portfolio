-- ============================================================================
-- Phase 3 Portfolio Schema, Strict Admin RLS & Storage Setup (Supabase)
-- Run this once in your Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Admin authorization helper (SECURITY INVOKER: never bypasses RLS)
CREATE OR REPLACE FUNCTION public.is_portfolio_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT
    (SELECT auth.uid()) IS NOT NULL
    AND lower(coalesce((SELECT auth.jwt() ->> 'email'), '')) = 'sriviswanadhampabolu@gmail.com';
$$;

-- 2. Tables
CREATE TABLE IF NOT EXISTS public.portfolio_profile (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL DEFAULT 'primary',
  monogram TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL,
  availability TEXT NOT NULL,
  location TEXT NOT NULL,
  timezone TEXT NOT NULL,
  email TEXT NOT NULL,
  headline TEXT NOT NULL,
  subheadline TEXT NOT NULL,
  about_paragraphs TEXT[] NOT NULL DEFAULT '{}',
  highlights JSONB NOT NULL DEFAULT '[]'::jsonb,
  pillars JSONB NOT NULL DEFAULT '[]'::jsonb,
  photo_url TEXT NOT NULL,
  university TEXT NOT NULL,
  branch TEXT NOT NULL,
  cgpa NUMERIC(4, 2) NOT NULL,
  semester TEXT NOT NULL,
  roll_number TEXT NOT NULL,
  academic_year TEXT NOT NULL,
  site_url TEXT NOT NULL,
  id_card_skills TEXT[] NOT NULL DEFAULT '{}',
  character_photo_url TEXT NOT NULL DEFAULT '/images/student-photo.jpg',
  character_glb_url TEXT,
  character_mode TEXT NOT NULL DEFAULT '2.5d',
  character_depth_strength NUMERIC(3, 2) NOT NULL DEFAULT 0.38,
  id_card_front_mode TEXT NOT NULL DEFAULT 'default',
  id_card_front_image_url TEXT,
  id_card_front_overlay BOOLEAN NOT NULL DEFAULT false,
  site_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.portfolio_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  summary TEXT NOT NULL,
  impact TEXT NOT NULL,
  tech TEXT[] NOT NULL DEFAULT '{}',
  image_url TEXT,
  live_url TEXT NOT NULL DEFAULT '',
  repo_url TEXT NOT NULL DEFAULT '',
  accent TEXT NOT NULL DEFAULT 'from-cyan-400/20 to-indigo-500/20',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.portfolio_certifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  issuer TEXT NOT NULL,
  year TEXT NOT NULL,
  credential_id TEXT NOT NULL,
  skills TEXT[] NOT NULL DEFAULT '{}',
  image_url TEXT,
  verify_url TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.portfolio_achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  context TEXT NOT NULL,
  year TEXT NOT NULL,
  metric TEXT NOT NULL,
  description TEXT NOT NULL,
  image_url TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.portfolio_skill_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category TEXT NOT NULL,
  tagline TEXT NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.portfolio_social_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  label TEXT NOT NULL,
  handle TEXT NOT NULL,
  href TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for ordered section queries
CREATE INDEX IF NOT EXISTS idx_projects_sort ON public.portfolio_projects (sort_order, created_at);
CREATE INDEX IF NOT EXISTS idx_certs_sort ON public.portfolio_certifications (sort_order, created_at);
CREATE INDEX IF NOT EXISTS idx_achievements_sort ON public.portfolio_achievements (sort_order, created_at);
CREATE INDEX IF NOT EXISTS idx_skills_sort ON public.portfolio_skill_groups (sort_order, created_at);
CREATE INDEX IF NOT EXISTS idx_socials_sort ON public.portfolio_social_links (sort_order, created_at);

-- 3. Explicit Data API Grants
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON
  public.portfolio_profile,
  public.portfolio_projects,
  public.portfolio_certifications,
  public.portfolio_achievements,
  public.portfolio_skill_groups,
  public.portfolio_social_links
TO anon, authenticated;

GRANT INSERT, UPDATE, DELETE ON
  public.portfolio_profile,
  public.portfolio_projects,
  public.portfolio_certifications,
  public.portfolio_achievements,
  public.portfolio_skill_groups,
  public.portfolio_social_links
TO authenticated;

-- 4. Enable Row Level Security (RLS) on every table
ALTER TABLE public.portfolio_profile ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_certifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_skill_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_social_links ENABLE ROW LEVEL SECURITY;

-- Public read-only SELECT policies for visitors + admin
DROP POLICY IF EXISTS "Public read portfolio_profile" ON public.portfolio_profile;
CREATE POLICY "Public read portfolio_profile" ON public.portfolio_profile
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public read portfolio_projects" ON public.portfolio_projects;
CREATE POLICY "Public read portfolio_projects" ON public.portfolio_projects
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public read portfolio_certifications" ON public.portfolio_certifications;
CREATE POLICY "Public read portfolio_certifications" ON public.portfolio_certifications
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public read portfolio_achievements" ON public.portfolio_achievements;
CREATE POLICY "Public read portfolio_achievements" ON public.portfolio_achievements
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public read portfolio_skill_groups" ON public.portfolio_skill_groups;
CREATE POLICY "Public read portfolio_skill_groups" ON public.portfolio_skill_groups
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public read portfolio_social_links" ON public.portfolio_social_links;
CREATE POLICY "Public read portfolio_social_links" ON public.portfolio_social_links
  FOR SELECT TO anon, authenticated USING (true);

-- Admin-only INSERT / UPDATE / DELETE policies
DROP POLICY IF EXISTS "Admin write portfolio_profile" ON public.portfolio_profile;
CREATE POLICY "Admin write portfolio_profile" ON public.portfolio_profile
  FOR ALL TO authenticated
  USING ((SELECT public.is_portfolio_admin()))
  WITH CHECK ((SELECT public.is_portfolio_admin()));

DROP POLICY IF EXISTS "Admin write portfolio_projects" ON public.portfolio_projects;
CREATE POLICY "Admin write portfolio_projects" ON public.portfolio_projects
  FOR ALL TO authenticated
  USING ((SELECT public.is_portfolio_admin()))
  WITH CHECK ((SELECT public.is_portfolio_admin()));

DROP POLICY IF EXISTS "Admin write portfolio_certifications" ON public.portfolio_certifications;
CREATE POLICY "Admin write portfolio_certifications" ON public.portfolio_certifications
  FOR ALL TO authenticated
  USING ((SELECT public.is_portfolio_admin()))
  WITH CHECK ((SELECT public.is_portfolio_admin()));

DROP POLICY IF EXISTS "Admin write portfolio_achievements" ON public.portfolio_achievements;
CREATE POLICY "Admin write portfolio_achievements" ON public.portfolio_achievements
  FOR ALL TO authenticated
  USING ((SELECT public.is_portfolio_admin()))
  WITH CHECK ((SELECT public.is_portfolio_admin()));

DROP POLICY IF EXISTS "Admin write portfolio_skill_groups" ON public.portfolio_skill_groups;
CREATE POLICY "Admin write portfolio_skill_groups" ON public.portfolio_skill_groups
  FOR ALL TO authenticated
  USING ((SELECT public.is_portfolio_admin()))
  WITH CHECK ((SELECT public.is_portfolio_admin()));

DROP POLICY IF EXISTS "Admin write portfolio_social_links" ON public.portfolio_social_links;
CREATE POLICY "Admin write portfolio_social_links" ON public.portfolio_social_links
  FOR ALL TO authenticated
  USING ((SELECT public.is_portfolio_admin()))
  WITH CHECK ((SELECT public.is_portfolio_admin()));

-- 5. Storage Bucket for inline Image Uploads (Profile Photo, Projects, Certs, Achievements)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'portfolio-media',
  'portfolio-media',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public read portfolio-media" ON storage.objects;
CREATE POLICY "Public read portfolio-media" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'portfolio-media');

DROP POLICY IF EXISTS "Admin insert portfolio-media" ON storage.objects;
CREATE POLICY "Admin insert portfolio-media" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'portfolio-media' AND (SELECT public.is_portfolio_admin()));

DROP POLICY IF EXISTS "Admin update portfolio-media" ON storage.objects;
CREATE POLICY "Admin update portfolio-media" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'portfolio-media' AND (SELECT public.is_portfolio_admin()))
  WITH CHECK (bucket_id = 'portfolio-media' AND (SELECT public.is_portfolio_admin()));

DROP POLICY IF EXISTS "Admin delete portfolio-media" ON storage.objects;
CREATE POLICY "Admin delete portfolio-media" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'portfolio-media' AND (SELECT public.is_portfolio_admin()));

-- 6. Initial Seed Data (idempotent: only inserts when tables are empty)
INSERT INTO public.portfolio_profile (
  slug, monogram, full_name, role, availability, location, timezone, email,
  headline, subheadline, about_paragraphs, highlights, pillars,
  photo_url, university, branch, cgpa, semester, roll_number, academic_year, site_url, id_card_skills
)
SELECT
  'primary',
  'SV',
  'Sriviswanadh Pampabolu',
  'Creative Technologist & Full-Stack 3D Engineer',
  'Available for select 2026–2027 collaborations',
  'Andhra Pradesh / Remote',
  'UTC+5:30',
  'sriviswanadhampabolu@gmail.com',
  'Architecting immersive 3D interfaces & resilient web systems.',
  'I blend real-time WebGL shaders, spatial motion, and modern full-stack engineering to craft responsive digital experiences that feel alive at 60 FPS.',
  ARRAY[
    'Computer Science & Engineering student at Aditya University building interactive 3D web platforms, real-time shaders, and AI-powered cloud products.',
    'My focus sits at the intersection of GPU-accelerated graphics and clean full-stack architecture—ensuring every shader, transition, and query remains fast on both desktop and mobile.'
  ],
  '[
    {"label": "Years Building", "value": "3+"},
    {"label": "Production Launches", "value": "14"},
    {"label": "Avg. Lighthouse Perf", "value": "98"},
    {"label": "Current CGPA", "value": "9.24"}
  ]'::jsonb,
  '[
    {"title": "Spatial & Real-Time 3D", "description": "Custom Three.js / React Three Fiber pipelines with instanced geometry, adaptive DPR, and silky scroll choreography."},
    {"title": "Full-Stack Precision", "description": "Type-safe Next.js architectures, Supabase Postgres + RLS, real-time APIs, and resilient cloud deployments."},
    {"title": "Motion with Restraint", "description": "Physics-driven micro-interactions via Framer Motion that respect reduced-motion preferences and mobile thermals."}
  ]'::jsonb,
  '/images/student-photo.jpg',
  'Aditya University',
  'B.Tech — Computer Science & Engineering',
  9.24,
  'Semester VI',
  '23A91A0542',
  '2023 – 2027',
  'https://porthfolio.dev',
  ARRAY['Next.js', 'Three.js', 'TypeScript', 'Supabase', 'Python', 'Tailwind']
WHERE NOT EXISTS (SELECT 1 FROM public.portfolio_profile WHERE slug = 'primary');

INSERT INTO public.portfolio_projects (title, category, summary, impact, tech, live_url, repo_url, accent, sort_order)
SELECT * FROM (
  VALUES
    ('Nebula Spatial Studio', '3D & WebGL', 'Browser-based real-time 3D scene composer built with React Three Fiber, custom GLSL bloom passes, and collaborative state sync.', '60 FPS on mid-tier mobile GPUs', ARRAY['Next.js', 'Three.js', 'R3F', 'GLSL', 'TypeScript'], 'https://example.com/nebula', 'https://github.com', 'from-cyan-400/20 to-indigo-500/20', 0),
    ('Aether Telemetry Mesh', 'AI Systems', 'Distributed observability dashboard streaming live inference events per minute with anomaly detection and interactive 3D node graphs.', '42% faster root-cause triage', ARRAY['React', 'Supabase', 'WebSockets', 'Tailwind'], 'https://example.com/aether', 'https://github.com', 'from-indigo-500/20 to-violet-500/20', 1),
    ('Prism AR Configurator', '3D & WebGL', 'Interactive hardware product customizer featuring physically based materials, dynamic lighting presets, and instant mobile AR handoff.', '+34% checkout conversion lift', ARRAY['R3F', 'Drei', 'Framer Motion', 'Next.js'], 'https://example.com/prism', 'https://github.com', 'from-emerald-400/20 to-cyan-500/20', 2),
    ('Synapse Knowledge OS', 'Full-Stack', 'Multiplayer engineering workspace combining semantic vector search, keyboard-first command palettes, and instant edge persistence.', '12k+ monthly active engineers', ARRAY['Next.js', 'PostgreSQL', 'pgvector', 'TypeScript'], 'https://example.com/synapse', 'https://github.com', 'from-violet-500/20 to-fuchsia-500/20', 3)
) AS v(title, category, summary, impact, tech, live_url, repo_url, accent, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.portfolio_projects);

INSERT INTO public.portfolio_certifications (title, issuer, year, credential_id, skills, verify_url, sort_order)
SELECT * FROM (
  VALUES
    ('AWS Certified Solutions Architect – Associate', 'Amazon Web Services', '2025', 'AWS-SAA-98421', ARRAY['Cloud Architecture', 'Zero-Trust', 'Edge Routing'], 'https://aws.amazon.com/verification', 0),
    ('Three.js & Custom Shaders Specialization', 'Three.js Journey', '2024', 'TJS-GLSL-4410', ARRAY['WebGL2', 'GLSL Shaders', 'R3F Optimization'], 'https://threejs-journey.com', 1),
    ('PostgreSQL & Supabase Security Foundations', 'Supabase', '2025', 'SUPA-RLS-7731', ARRAY['Postgres RLS', 'Auth SSR', 'Storage Policies'], 'https://supabase.com', 2),
    ('Mobile Web Performance & Core Vitals', 'Google Developers', '2024', 'GDEV-CWV-2093', ARRAY['INP Tuning', 'GPU Compositing', 'Accessibility'], 'https://web.dev', 3)
) AS v(title, issuer, year, credential_id, skills, verify_url, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.portfolio_certifications);

INSERT INTO public.portfolio_achievements (title, context, year, metric, description, sort_order)
SELECT * FROM (
  VALUES
    ('1st Place – Campus Spatial AI Hackathon', 'Aditya University Tech Fest', '2025', '1st out of 120+ Teams', 'Led a team to build a voice-assisted 3D engineering explorer running geometry inspection directly in the browser.', 0),
    ('Developer Excellence Award', 'WebGL & Creative Engineering Showcase', '2025', 'Top 1% Finalist', 'Recognized for pairing procedural 3D particle choreography with sub-second First Contentful Paint on mobile.', 1),
    ('Open-Source WebGL Utilities Contributor', 'GitHub Community', '2024', '1,200+ Stars', 'Contributed adaptive-DPR and scroll-rig hooks for modern React Three Fiber applications.', 2),
    ('Dean''s Academic Merit List', 'Aditya University · CSE', '2025', '9.24 CGPA', 'Maintained top academic standing across Data Structures, Operating Systems, DBMS, and AI/ML coursework.', 3)
) AS v(title, context, year, metric, description, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.portfolio_achievements);

INSERT INTO public.portfolio_skill_groups (category, tagline, items, sort_order)
SELECT * FROM (
  VALUES
    ('3D & Interactive Motion', 'Real-time rendering & physics', '[{"name": "Three.js / React Three Fiber", "level": 95}, {"name": "Drei & Postprocessing", "level": 92}, {"name": "Framer Motion", "level": 94}, {"name": "GLSL / Custom Shaders", "level": 84}]'::jsonb, 0),
    ('Frontend Architecture', 'Accessible, blazing-fast UI', '[{"name": "Next.js (App Router)", "level": 96}, {"name": "TypeScript", "level": 95}, {"name": "Tailwind CSS", "level": 96}, {"name": "Web Performance / CWV", "level": 92}]'::jsonb, 1),
    ('Backend & Cloud Systems', 'Supabase, Postgres & APIs', '[{"name": "Supabase (Auth, RLS, Storage)", "level": 93}, {"name": "PostgreSQL & SQL Tuning", "level": 90}, {"name": "Node.js / Edge Runtimes", "level": 89}, {"name": "Docker & CI/CD", "level": 83}]'::jsonb, 2)
) AS v(category, tagline, items, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.portfolio_skill_groups);

INSERT INTO public.portfolio_social_links (label, handle, href, sort_order)
SELECT * FROM (
  VALUES
    ('GitHub', '@sriviswanadh', 'https://github.com', 0),
    ('LinkedIn', '/in/sriviswanadh', 'https://linkedin.com', 1),
    ('X / Twitter', '@sriviswanadh', 'https://x.com', 2)
) AS v(label, handle, href, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.portfolio_social_links);

-- 7. Phase 4 Sync History & Change Logs (Admin-only RLS)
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

-- 8. Phase 7 Admin Password Settings (Admin-only RLS; no anon access)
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
