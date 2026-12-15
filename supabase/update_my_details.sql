-- ============================================================================
-- Update Live Portfolio & Apply Phase 4/5 Schema Extensions
-- Run this in Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Ensure Phase 4 sync logs table & Phase 5 character columns exist
ALTER TABLE public.portfolio_profile
  ADD COLUMN IF NOT EXISTS character_photo_url TEXT NOT NULL DEFAULT '/images/student-photo.jpg',
  ADD COLUMN IF NOT EXISTS character_glb_url TEXT,
  ADD COLUMN IF NOT EXISTS character_mode TEXT NOT NULL DEFAULT '2.5d',
  ADD COLUMN IF NOT EXISTS character_depth_strength NUMERIC(3, 2) NOT NULL DEFAULT 0.38;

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

-- 2. Update Profile & 3D ID Card (preserves any photo_url / character_photo_url you already uploaded)
UPDATE public.portfolio_profile
SET
  monogram = 'PS',
  full_name = 'Pabolu Sri Viswanadham',
  role = 'AIML Undergraduate · Power BI, SQL & Azure AI',
  availability = 'Seeking Power BI, Data Analyst & Cloud Analytics roles',
  location = 'Aditya University · India',
  timezone = 'UTC+5:30',
  email = 'sriviswanadhampabolu@gmail.com',
  headline = 'Driven by data storytelling, cloud tech, and practical AI.',
  subheadline = 'Hands-on with Power BI, SQL, Excel, and certified foundations in Azure Cloud & Azure AI. Actively looking for Power BI, Data Analyst, and entry-level Cloud Analytics opportunities.',
  about_paragraphs = ARRAY[
    'Driven by data storytelling, cloud tech, and practical AI implementation.',
    'Hands-on with Power BI, SQL, Excel, and certified foundations in Azure Cloud & Azure AI. Actively looking for Power BI, Data Analyst, and entry-level Cloud Analytics opportunities.'
  ],
  highlights = '[
    {"label": "Current CGPA", "value": "8.27"},
    {"label": "Semester", "value": "4"},
    {"label": "Hackathon Wins", "value": "2"},
    {"label": "Core Focus", "value": "BI & AI"}
  ]'::jsonb,
  pillars = '[
    {"title": "Data Storytelling & BI", "description": "Interactive dashboards and actionable insights powered by Power BI, SQL, DBMS, and Microsoft Excel."},
    {"title": "Azure Cloud & AI", "description": "Certified foundations in Azure Fundamentals and Azure AI applied to cloud analytics and intelligent workflows."},
    {"title": "Practical Agentic AI", "description": "Hackathon-tested implementation of agentic AI applications including LocalMedAI and Personal Health Copilot."}
  ]'::jsonb,
  university = 'Aditya University',
  branch = 'AIML',
  cgpa = 8.27,
  semester = 'Semester 4',
  roll_number = '25B11AI865',
  academic_year = '2026',
  id_card_skills = ARRAY['Power BI', 'SQL', 'Excel', 'Azure', 'DBMS', 'AI Tools'],
  updated_at = NOW()
WHERE slug = 'primary';

-- 3. Update Projects
DELETE FROM public.portfolio_projects;
INSERT INTO public.portfolio_projects (title, category, summary, impact, tech, live_url, repo_url, accent, sort_order)
VALUES
  (
    'LocalMedAI',
    'AI Systems',
    'Agentic AI application built for the AMD x byteXL Mini Hackathon to deliver local-first medical triage and clinical workflow assistance.',
    '2nd Place · AMD x byteXL Mini Hackathon',
    ARRAY['Agentic AI', 'AI Tools', 'Python', 'SQL'],
    '',
    'https://github.com',
    'from-cyan-400/20 to-indigo-500/20',
    0
  ),
  (
    'AI-Powered Personal Health Copilot',
    'AI Systems',
    'Intelligent personal health guidance and analytics assistant developed for the byteXL HacXlerate 2026 problem statement.',
    '3rd Place (Round 1) · byteXL HacXlerate 2026',
    ARRAY['AI Tools', 'Azure AI', 'Data Analytics', 'DBMS'],
    '',
    'https://github.com',
    'from-indigo-500/20 to-violet-500/20',
    1
  );

-- 4. Update Certifications (add exact Credly/Coursera links anytime via Sync My Profiles)
DELETE FROM public.portfolio_certifications;
INSERT INTO public.portfolio_certifications (title, issuer, year, credential_id, skills, verify_url, sort_order)
VALUES
  (
    'Microsoft Certified: Azure Fundamentals',
    'Microsoft Azure',
    '2026',
    'AZURE-FUNDAMENTALS',
    ARRAY['Azure Cloud', 'Cloud Analytics', 'Core Services'],
    'https://learn.microsoft.com/en-us/credentials/',
    0
  ),
  (
    'Microsoft Certified: Azure AI Fundamentals',
    'Microsoft Azure',
    '2026',
    'AZURE-AI-FUNDAMENTALS',
    ARRAY['Azure AI', 'Machine Learning', 'Practical AI'],
    'https://learn.microsoft.com/en-us/credentials/',
    1
  );

-- 5. Update Achievements
DELETE FROM public.portfolio_achievements;
INSERT INTO public.portfolio_achievements (title, context, year, metric, description, sort_order)
VALUES
  (
    '2nd Place – AMD x byteXL Mini Hackathon',
    'AMD, byteXL, Aditya University',
    '2026',
    '2nd Place',
    'Secured 2nd place by developing LocalMedAI, an agentic AI application.',
    0
  ),
  (
    'byteXL HacXlerate 2026 – Round 1 (3rd Place)',
    'byteXL',
    '2026',
    '3rd Place · Round 1',
    'Worked on the problem statement: AI-Powered Personal Health Copilot and secured 3rd place in Round 1.',
    1
  );

-- 6. Update Skills
DELETE FROM public.portfolio_skill_groups;
INSERT INTO public.portfolio_skill_groups (category, tagline, items, sort_order)
VALUES
  (
    'Data Analytics & BI',
    'Reporting, querying & data modeling',
    '[{"name": "Power BI", "level": 90}, {"name": "SQL & DBMS", "level": 88}, {"name": "Excel", "level": 90}]'::jsonb,
    0
  ),
  (
    'Cloud & AI Foundations',
    'Microsoft Azure & practical AI',
    '[{"name": "Azure Fundamentals", "level": 88}, {"name": "Azure AI", "level": 85}, {"name": "AI Tools", "level": 87}]'::jsonb,
    1
  );

-- 7. Update Social Links
DELETE FROM public.portfolio_social_links;
INSERT INTO public.portfolio_social_links (label, handle, href, sort_order)
VALUES
  (
    'LinkedIn',
    'sri-viswanadham-pabolu-707875384',
    'https://www.linkedin.com/in/sri-viswanadham-pabolu-707875384',
    0
  ),
  (
    'GitHub',
    'Sri viswanadham Pabolu',
    'https://github.com',
    1
  ),
  (
    'Email',
    'sriviswanadhampabolu@gmail.com',
    'mailto:sriviswanadhampabolu@gmail.com',
    2
  );
