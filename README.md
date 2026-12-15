# Interactive 3D Personal Portfolio

A dark futuristic, responsive 3D personal portfolio built with **Next.js (App Router)**, **React Three Fiber**, **Drei**, **Three.js**, **Framer Motion**, **Tailwind CSS**, and **Supabase**.

## Features

- **Full-Screen Reactive 3D Background**: Instanced particle starfield and floating geometric shapes that react smoothly to pointer movement and scroll progress, tuned for desktop and mobile performance (adaptive DPR and particle count).
- **2.5D & 3D Hero Character Backdrop**:
  - **Step A (Default)**: Generates a smooth depth map from your uploaded portrait photo and renders a custom GLSL parallax shader that floats and responds to mouse movement and scroll.
  - **Step B (Optional, behind feature flag)**: Server-side Image-to-3D API integration that loads a `.glb` model with `useGLTF` and animates idle breathing and cursor tracking, with automatic fallback to Step A if generation fails or the flag is disabled.
- **Interactive 3D Student ID Card**: Floating, mouse-tilting, click-to-flip 3D student credential card displaying photo, name, university, branch, CGPA, semester, roll number, skill badges, and a scannable QR code—all fetched live from Supabase.
- **Seven Smooth-Scrolling Sections**: Hero, About, Projects, Certifications, Achievements, Skills, and Contact with active-section navigation and scroll choreography.
- **Admin Mode (Owner-Only)**:
  - Protected by Supabase Auth + PostgreSQL Row-Level Security (RLS). Visitors see a strictly read-only portfolio.
  - Inline **Edit Mode** toggle to add, edit, delete, and reorder profile/CGPA, projects, certifications, achievements, skill groups, and social links with Supabase Storage image uploads.
  - **Sync My Profiles** studio for reviewing and approving GitHub repositories/activity, LinkedIn ZIP/CSV data exports (no scraping), and Credly/Coursera certification URLs, complete with a **Last synced** timestamp and change log.

---

## Setup Steps

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your values:

```bash
cp .env.example .env.local
```

```env
# Supabase (Public browser/SSR keys)
NEXT_PUBLIC_SUPABASE_URL="https://your-project-ref.supabase.co"
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="sb_publishable_your_key"

# Authorized Admin Email (must match your Supabase Auth user & RLS policy)
ADMIN_EMAIL="your-admin-email@example.com"
NEXT_PUBLIC_ADMIN_EMAIL="your-admin-email@example.com"

# Phase 4 – GitHub Sync (Server-only token, optional for public repos)
GITHUB_TOKEN=""
GITHUB_USERNAME=""

# Phase 5 Step B – Optional Image-to-3D GLB Generation (Feature-flagged)
NEXT_PUBLIC_ENABLE_3D_MODEL_GEN="false"
IMAGE_TO_3D_API_KEY=""
IMAGE_TO_3D_API_URL="https://api.meshy.ai/openapi/v1/image-to-3d"
```

> **Security**: `GITHUB_TOKEN` and `IMAGE_TO_3D_API_KEY` are read strictly in Next.js server routes (`src/app/api/admin/...`) and are never exposed to client bundles.

### 3. Initialize Supabase Database, RLS & Storage

1. Open your Supabase Dashboard → **SQL Editor → New Query**.
2. Paste the contents of `supabase/schema.sql` and click **Run**.
   - Make sure the email inside `public.is_portfolio_admin()` matches your `ADMIN_EMAIL`.
   - If you ran `schema.sql` in an earlier phase and only need to add newer columns/tables, run `supabase/phase4_sync_logs.sql` and `supabase/phase5_character.sql`.
3. This creates:
   - Tables: `portfolio_profile`, `portfolio_projects`, `portfolio_certifications`, `portfolio_achievements`, `portfolio_skill_groups`, `portfolio_social_links`, and `portfolio_sync_logs`.
   - Public read-only RLS policies for visitors and strict admin-only write policies.
   - Public `portfolio-media` Storage bucket (`5 MB` max image uploads) with admin-only upload/update/delete policies.

### 4. Create Your Admin Login User

1. In Supabase Dashboard, go to **Authentication → Users → Add user → Create new user**.
2. Enter your `ADMIN_EMAIL` and password, check **Auto Confirm User**, and save.
3. Start the app and visit `/login` (or click **Admin** in the footer) to sign in.

### 5. Run Locally or Build for Production

```bash
# Development
npm run dev

# Production check & start
npx tsc --noEmit
npm run lint
npm run build
npm run start
```

---

## Enabling Step B (Optional Image-to-3D `.glb` Generation)

1. Set `NEXT_PUBLIC_ENABLE_3D_MODEL_GEN="true"` in `.env.local`.
2. Add your server-side `IMAGE_TO_3D_API_KEY` (and `IMAGE_TO_3D_API_URL` if using a custom provider).
3. Restart the Next.js server, sign in as admin, click **3D Character** in the bottom admin bar, upload a portrait image, and click **Generate 3D .glb**.
4. If generation fails or is disabled, the Hero background automatically falls back to **Step A (2.5D depth-map parallax)** and the procedural 3D particle field.

---

## Key Project Structure

- `src/app/` — App Router pages (`/`, `/login`, `/auth/callback`) and server API routes (`/api/student-card`, `/api/admin/sync/*`, `/api/admin/character/generate-3d`).
- `src/components/three/` — `Background3D`, `SceneCanvas`, `ParticleField`, `FloatingShapes`, `DepthParallaxCharacter`, `GLBCharacterModel`, `HeroCharacterLayer`, and `StudentIdCard3D`.
- `src/components/sections/` — All 7 portfolio sections with inline Admin Edit Mode CRUD & reordering.
- `src/components/admin/` — `AdminContext`, `AdminBar`, `LoginCard`, `ImageUploadField`, `InlineItemControls`, `SyncProfilesModal`, and `CharacterStudioModal`.
- `src/lib/` — Supabase SSR/browser clients, data loaders, Storage uploader, depth-map generator, LinkedIn ZIP/CSV parser, and 3D ID card texture generator.
- `supabase/` — SQL schema, RLS policies, Storage setup, and incremental migrations.
