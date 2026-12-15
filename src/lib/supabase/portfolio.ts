import { createClient } from "@/lib/supabase/server";
import {
  mergeSiteConfig,
  type CharacterMode,
  type PortfolioAchievement,
  type PortfolioBundle,
  type PortfolioCertification,
  type PortfolioProfile,
  type PortfolioProject,
  type PortfolioSkillGroup,
  type PortfolioSocialLink,
  type PortfolioSyncLog,
  type ProfileHighlight,
  type ProfilePillar,
  type SkillItem,
  type SyncChangeItem,
  type SyncSource,
} from "@/types/portfolio";

export interface PortfolioLoadResult {
  status: "ready" | "needs_setup" | "error";
  data: PortfolioBundle | null;
  isAdmin: boolean;
  userEmail: string | null;
  errorMessage?: string;
}

function mapProfile(row: Record<string, unknown>): PortfolioProfile {
  return {
    id: Number(row.id),
    slug: String(row.slug ?? "primary"),
    monogram: String(row.monogram ?? ""),
    fullName: String(row.full_name ?? ""),
    role: String(row.role ?? ""),
    availability: String(row.availability ?? ""),
    location: String(row.location ?? ""),
    timezone: String(row.timezone ?? ""),
    email: String(row.email ?? ""),
    headline: String(row.headline ?? ""),
    subheadline: String(row.subheadline ?? ""),
    aboutParagraphs: Array.isArray(row.about_paragraphs)
      ? row.about_paragraphs.map(String)
      : [],
    highlights: Array.isArray(row.highlights)
      ? (row.highlights as ProfileHighlight[])
      : [],
    pillars: Array.isArray(row.pillars)
      ? (row.pillars as ProfilePillar[])
      : [],
    photoUrl: String(row.photo_url ?? ""),
    university: String(row.university ?? ""),
    branch: String(row.branch ?? ""),
    cgpa: String(row.cgpa ?? ""),
    semester: String(row.semester ?? ""),
    rollNumber: String(row.roll_number ?? ""),
    academicYear: String(row.academic_year ?? ""),
    siteUrl: String(row.site_url ?? ""),
    idCardSkills: Array.isArray(row.id_card_skills)
      ? row.id_card_skills.map(String)
      : [],
    characterPhotoUrl: String(
      row.character_photo_url ?? row.photo_url ?? "/images/student-photo.jpg"
    ),
    characterGlbUrl: row.character_glb_url
      ? String(row.character_glb_url)
      : null,
    characterMode: (
      ["2.5d", "3d", "off"].includes(String(row.character_mode ?? ""))
        ? String(row.character_mode)
        : "2.5d"
    ) as CharacterMode,
    characterDepthStrength: Number(row.character_depth_strength ?? 0.38),
    idCardFrontMode:
      String(row.id_card_front_mode ?? "default") === "custom_image"
        ? "custom_image"
        : "default",
    idCardFrontImageUrl: row.id_card_front_image_url
      ? String(row.id_card_front_image_url)
      : null,
    idCardFrontOverlay: Boolean(row.id_card_front_overlay ?? false),
    siteConfig: mergeSiteConfig(row.site_config),
    updatedAt: String(row.updated_at ?? ""),
  };
}

function mapProject(row: Record<string, unknown>): PortfolioProject {
  return {
    id: String(row.id),
    title: String(row.title ?? ""),
    category: String(row.category ?? "Full-Stack"),
    summary: String(row.summary ?? ""),
    impact: String(row.impact ?? ""),
    tech: Array.isArray(row.tech) ? row.tech.map(String) : [],
    imageUrl: row.image_url ? String(row.image_url) : null,
    liveUrl: String(row.live_url ?? ""),
    repoUrl: String(row.repo_url ?? ""),
    accent: String(row.accent ?? "from-cyan-400/20 to-indigo-500/20"),
    sortOrder: Number(row.sort_order ?? 0),
  };
}

function mapCertification(
  row: Record<string, unknown>
): PortfolioCertification {
  return {
    id: String(row.id),
    title: String(row.title ?? ""),
    issuer: String(row.issuer ?? ""),
    year: String(row.year ?? ""),
    credentialId: String(row.credential_id ?? ""),
    skills: Array.isArray(row.skills) ? row.skills.map(String) : [],
    imageUrl: row.image_url ? String(row.image_url) : null,
    verifyUrl: String(row.verify_url ?? ""),
    sortOrder: Number(row.sort_order ?? 0),
  };
}

function mapAchievement(row: Record<string, unknown>): PortfolioAchievement {
  return {
    id: String(row.id),
    title: String(row.title ?? ""),
    context: String(row.context ?? ""),
    year: String(row.year ?? ""),
    metric: String(row.metric ?? ""),
    description: String(row.description ?? ""),
    imageUrl: row.image_url ? String(row.image_url) : null,
    sortOrder: Number(row.sort_order ?? 0),
  };
}

function mapSkillGroup(row: Record<string, unknown>): PortfolioSkillGroup {
  return {
    id: String(row.id),
    category: String(row.category ?? ""),
    tagline: String(row.tagline ?? ""),
    items: Array.isArray(row.items) ? (row.items as SkillItem[]) : [],
    sortOrder: Number(row.sort_order ?? 0),
  };
}

function mapSocialLink(row: Record<string, unknown>): PortfolioSocialLink {
  return {
    id: String(row.id),
    label: String(row.label ?? ""),
    handle: String(row.handle ?? ""),
    href: String(row.href ?? ""),
    sortOrder: Number(row.sort_order ?? 0),
  };
}

function mapSyncLog(row: Record<string, unknown>): PortfolioSyncLog {
  return {
    id: String(row.id),
    source: (row.source as SyncSource) ?? "github",
    summary: String(row.summary ?? ""),
    addedCount: Number(row.added_count ?? 0),
    updatedCount: Number(row.updated_count ?? 0),
    changes: Array.isArray(row.changes)
      ? (row.changes as SyncChangeItem[])
      : [],
    syncedBy: String(row.synced_by ?? ""),
    syncedAt: String(row.synced_at ?? ""),
  };
}

export async function getPortfolioPageData(): Promise<PortfolioLoadResult> {
  const supabase = await createClient();

  const { data: claimsData } = await supabase.auth.getClaims();
  const rawEmail = claimsData?.claims?.email;
  const userEmail = typeof rawEmail === "string" ? rawEmail : null;
  const configuredAdmin = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
  const isAdmin = Boolean(
    userEmail &&
      configuredAdmin &&
      userEmail.trim().toLowerCase() === configuredAdmin
  );

  const [
    profileRes,
    projectsRes,
    certsRes,
    achievementsRes,
    skillsRes,
    socialsRes,
    syncLogsRes,
  ] = await Promise.all([
    supabase
      .from("portfolio_profile")
      .select("*")
      .eq("slug", "primary")
      .maybeSingle(),
    supabase
      .from("portfolio_projects")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("portfolio_certifications")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("portfolio_achievements")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("portfolio_skill_groups")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("portfolio_social_links")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    isAdmin
      ? supabase
          .from("portfolio_sync_logs")
          .select("*")
          .order("synced_at", { ascending: false })
          .limit(20)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const firstError =
    profileRes.error ??
    projectsRes.error ??
    certsRes.error ??
    achievementsRes.error ??
    skillsRes.error ??
    socialsRes.error;

  if (firstError) {
    const code = firstError.code ?? "";
    const msg = firstError.message ?? "";
    if (
      code === "PGRST205" ||
      code === "42P01" ||
      msg.includes("Could not find the table") ||
      msg.includes("does not exist")
    ) {
      return {
        status: "needs_setup",
        data: null,
        isAdmin,
        userEmail,
        errorMessage:
          "Supabase tables are not initialized yet. Run supabase/schema.sql in your Supabase SQL Editor.",
      };
    }

    return {
      status: "error",
      data: null,
      isAdmin,
      userEmail,
      errorMessage: firstError.message,
    };
  }

  if (!profileRes.data) {
    return {
      status: "needs_setup",
      data: null,
      isAdmin,
      userEmail,
      errorMessage:
        "No primary profile row found in portfolio_profile. Run supabase/schema.sql in your Supabase SQL Editor.",
    };
  }

  const syncLogs =
    syncLogsRes && !syncLogsRes.error && Array.isArray(syncLogsRes.data)
      ? syncLogsRes.data.map((r) => mapSyncLog(r as Record<string, unknown>))
      : [];

  return {
    status: "ready",
    isAdmin,
    userEmail,
    data: {
      profile: mapProfile(profileRes.data as Record<string, unknown>),
      projects: (projectsRes.data ?? []).map((r) =>
        mapProject(r as Record<string, unknown>)
      ),
      certifications: (certsRes.data ?? []).map((r) =>
        mapCertification(r as Record<string, unknown>)
      ),
      achievements: (achievementsRes.data ?? []).map((r) =>
        mapAchievement(r as Record<string, unknown>)
      ),
      skillGroups: (skillsRes.data ?? []).map((r) =>
        mapSkillGroup(r as Record<string, unknown>)
      ),
      socialLinks: (socialsRes.data ?? []).map((r) =>
        mapSocialLink(r as Record<string, unknown>)
      ),
      syncLogs,
    },
  };
}
