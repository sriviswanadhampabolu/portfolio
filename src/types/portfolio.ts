import type { IdCardFrontMode, StudentIdCardData } from "./student";

export type SectionId =
  | "hero"
  | "about"
  | "projects"
  | "certifications"
  | "achievements"
  | "skills"
  | "contact";

export interface SectionMeta {
  id: SectionId;
  label: string;
  index: string;
}

export const SECTIONS: SectionMeta[] = [
  { id: "hero", label: "Hero", index: "01" },
  { id: "about", label: "About", index: "02" },
  { id: "projects", label: "Projects", index: "03" },
  { id: "certifications", label: "Certifications", index: "04" },
  { id: "achievements", label: "Achievements", index: "05" },
  { id: "skills", label: "Skills", index: "06" },
  { id: "contact", label: "Contact", index: "07" },
];

export interface ProfileHighlight {
  label: string;
  value: string;
}

export interface ProfilePillar {
  title: string;
  description: string;
}

export type CharacterMode = "2.5d" | "3d" | "off";

export type ThemeAccentPreset =
  | "cyan-indigo"
  | "emerald-cyan"
  | "violet-fuchsia"
  | "amber-rose"
  | "sky-blue";

export interface SectionHeadingConfig {
  navLabel: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  visible: boolean;
}

export interface SiteConfig {
  theme: {
    accentPreset: ThemeAccentPreset;
    showGrid: boolean;
    show3DBackground: boolean;
    glassBlur: "low" | "medium" | "high";
    footerTagline: string;
  };
  hero: {
    navLabel: string;
    primaryCtaLabel: string;
    primaryCtaHref: string;
    secondaryCtaLabel: string;
    secondaryCtaHref: string;
    scrollLabel: string;
    showScrollIndicator: boolean;
    showTelemetryStrip: boolean;
    showIdCard: boolean;
    headlineStyle: "gradient" | "solid";
  };
  sections: {
    about: SectionHeadingConfig & {
      panelTitle: string;
      showSkillTags: boolean;
    };
    projects: SectionHeadingConfig & {
      columns: 2 | 3;
      showCategoryFilter: boolean;
      liveLabel: string;
      repoLabel: string;
    };
    certifications: SectionHeadingConfig & {
      columns: 2 | 3;
      verifiedPrefix: string;
      verifyLabel: string;
    };
    achievements: SectionHeadingConfig & {
      columns: 2 | 3;
    };
    skills: SectionHeadingConfig & {
      columns: 2 | 3;
      showPercentages: boolean;
      showProgressBars: boolean;
    };
    contact: SectionHeadingConfig & {
      directChannelLabel: string;
      networkLinksLabel: string;
      showContactForm: boolean;
      submitLabel: string;
      successTitle: string;
      successMessage: string;
    };
  };
}

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  theme: {
    accentPreset: "cyan-indigo",
    showGrid: true,
    show3DBackground: true,
    glassBlur: "medium",
    footerTagline: "Powered by Next.js, Three.js & Supabase",
  },
  hero: {
    navLabel: "Hero",
    primaryCtaLabel: "Explore Projects",
    primaryCtaHref: "#projects",
    secondaryCtaLabel: "Initiate Contact",
    secondaryCtaHref: "#contact",
    scrollLabel: "Scroll",
    showScrollIndicator: true,
    showTelemetryStrip: true,
    showIdCard: true,
    headlineStyle: "gradient",
  },
  sections: {
    about: {
      navLabel: "About",
      eyebrow: "About",
      title: "Engineering with spatial depth & systems discipline.",
      subtitle:
        "Combining real-time graphics pipelines with production-grade full-stack architecture.",
      visible: true,
      panelTitle: "SYS.PROFILE",
      showSkillTags: true,
    },
    projects: {
      navLabel: "Projects",
      eyebrow: "Projects",
      title: "Selected builds & spatial interfaces.",
      subtitle:
        "Interactive 3D applications, real-time telemetry platforms, and modern web products.",
      visible: true,
      columns: 2,
      showCategoryFilter: true,
      liveLabel: "Live Preview",
      repoLabel: "Source",
    },
    certifications: {
      navLabel: "Certifications",
      eyebrow: "Certifications",
      title: "Verified credentials & specializations.",
      subtitle:
        "Industry-backed validations across cloud architecture, WebGL shaders, Postgres security, and performance engineering.",
      visible: true,
      columns: 2,
      verifiedPrefix: "Verified",
      verifyLabel: "Verify",
    },
    achievements: {
      navLabel: "Achievements",
      eyebrow: "Achievements",
      title: "Milestones, awards & ecosystem impact.",
      subtitle:
        "Recognitions from creative engineering showcases, global hackathons, and open-source communities.",
      visible: true,
      columns: 2,
    },
    skills: {
      navLabel: "Skills",
      eyebrow: "Skills",
      title: "Technical stack & proficiency matrix.",
      subtitle:
        "Tools and systems I rely on daily to deliver smooth 3D interfaces and reliable full-stack products.",
      visible: true,
      columns: 3,
      showPercentages: true,
      showProgressBars: true,
    },
    contact: {
      navLabel: "Contact",
      eyebrow: "Contact",
      title: "Let's build something extraordinary.",
      subtitle:
        "Open to creative engineering collaborations, 3D web experiences, and founding-engineer roles.",
      visible: true,
      directChannelLabel: "Direct Channel",
      networkLinksLabel: "Network Links",
      showContactForm: true,
      submitLabel: "Send Message",
      successTitle: "Transmission Received",
      successMessage:
        "Thanks for reaching out! Your message has been queued—you can also reach out directly by email.",
    },
  },
};

export function mergeSiteConfig(raw: unknown): SiteConfig {
  const obj =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const rawTheme =
    obj.theme && typeof obj.theme === "object"
      ? (obj.theme as Partial<SiteConfig["theme"]>)
      : {};
  const rawHero =
    obj.hero && typeof obj.hero === "object"
      ? (obj.hero as Partial<SiteConfig["hero"]>)
      : {};
  const rawSections =
    obj.sections && typeof obj.sections === "object"
      ? (obj.sections as Record<string, Record<string, unknown>>)
      : {};

  return {
    theme: {
      ...DEFAULT_SITE_CONFIG.theme,
      ...rawTheme,
    },
    hero: {
      ...DEFAULT_SITE_CONFIG.hero,
      ...rawHero,
    },
    sections: {
      about: {
        ...DEFAULT_SITE_CONFIG.sections.about,
        ...(rawSections.about as Partial<SiteConfig["sections"]["about"]>),
      },
      projects: {
        ...DEFAULT_SITE_CONFIG.sections.projects,
        ...(rawSections.projects as Partial<
          SiteConfig["sections"]["projects"]
        >),
      },
      certifications: {
        ...DEFAULT_SITE_CONFIG.sections.certifications,
        ...(rawSections.certifications as Partial<
          SiteConfig["sections"]["certifications"]
        >),
      },
      achievements: {
        ...DEFAULT_SITE_CONFIG.sections.achievements,
        ...(rawSections.achievements as Partial<
          SiteConfig["sections"]["achievements"]
        >),
      },
      skills: {
        ...DEFAULT_SITE_CONFIG.sections.skills,
        ...(rawSections.skills as Partial<SiteConfig["sections"]["skills"]>),
      },
      contact: {
        ...DEFAULT_SITE_CONFIG.sections.contact,
        ...(rawSections.contact as Partial<SiteConfig["sections"]["contact"]>),
      },
    },
  };
}

export interface PortfolioProfile {
  id: number;
  slug: string;
  monogram: string;
  fullName: string;
  role: string;
  availability: string;
  location: string;
  timezone: string;
  email: string;
  headline: string;
  subheadline: string;
  aboutParagraphs: string[];
  highlights: ProfileHighlight[];
  pillars: ProfilePillar[];
  photoUrl: string;
  university: string;
  branch: string;
  cgpa: string;
  semester: string;
  rollNumber: string;
  academicYear: string;
  siteUrl: string;
  idCardSkills: string[];
  characterPhotoUrl: string;
  characterGlbUrl: string | null;
  characterMode: CharacterMode;
  characterDepthStrength: number;
  idCardFrontMode: IdCardFrontMode;
  idCardFrontImageUrl: string | null;
  idCardFrontOverlay: boolean;
  siteConfig: SiteConfig;
  updatedAt: string;
}

export interface PortfolioProject {
  id: string;
  title: string;
  category: string;
  summary: string;
  impact: string;
  tech: string[];
  imageUrl: string | null;
  liveUrl: string;
  repoUrl: string;
  accent: string;
  sortOrder: number;
}

export interface PortfolioCertification {
  id: string;
  title: string;
  issuer: string;
  year: string;
  credentialId: string;
  skills: string[];
  imageUrl: string | null;
  verifyUrl: string;
  sortOrder: number;
}

export interface PortfolioAchievement {
  id: string;
  title: string;
  context: string;
  year: string;
  metric: string;
  description: string;
  imageUrl: string | null;
  sortOrder: number;
}

export interface SkillItem {
  name: string;
  level: number;
}

export interface PortfolioSkillGroup {
  id: string;
  category: string;
  tagline: string;
  items: SkillItem[];
  sortOrder: number;
}

export interface PortfolioSocialLink {
  id: string;
  label: string;
  handle: string;
  href: string;
  sortOrder: number;
}

export type SyncSource = "github" | "linkedin" | "certification_url";

export interface SyncChangeItem {
  action: "added" | "updated";
  entity: "project" | "certification" | "skill" | "achievement";
  title: string;
  detail: string;
}

export interface PortfolioSyncLog {
  id: string;
  source: SyncSource;
  summary: string;
  addedCount: number;
  updatedCount: number;
  changes: SyncChangeItem[];
  syncedBy: string;
  syncedAt: string;
}

export interface GitHubRepoCandidate {
  repoUrl: string;
  name: string;
  title: string;
  category: string;
  summary: string;
  impact: string;
  tech: string[];
  liveUrl: string;
  stars: number;
  language: string | null;
  pushedAt: string;
  latestActivity: string;
  isFork: boolean;
  action: "add" | "update" | "unchanged";
  existingId?: string;
}

export interface CertUrlCandidate {
  title: string;
  issuer: string;
  year: string;
  credentialId: string;
  verifyUrl: string;
  provider: "credly" | "coursera";
  skills: string[];
  action: "add" | "update";
  existingId?: string;
}

export interface PortfolioBundle {
  profile: PortfolioProfile;
  projects: PortfolioProject[];
  certifications: PortfolioCertification[];
  achievements: PortfolioAchievement[];
  skillGroups: PortfolioSkillGroup[];
  socialLinks: PortfolioSocialLink[];
  syncLogs: PortfolioSyncLog[];
}

export function profileToStudentIdCard(
  profile: PortfolioProfile
): StudentIdCardData {
  return {
    id: profile.id,
    slug: profile.slug,
    fullName: profile.fullName,
    photoUrl: profile.photoUrl,
    university: profile.university,
    branch: profile.branch,
    cgpa: profile.cgpa,
    semester: profile.semester,
    rollNumber: profile.rollNumber,
    skills: profile.idCardSkills,
    siteUrl: profile.siteUrl,
    academicYear: profile.academicYear,
    frontMode: profile.idCardFrontMode,
    frontImageUrl: profile.idCardFrontImageUrl,
    frontOverlay: profile.idCardFrontOverlay,
    updatedAt: profile.updatedAt,
  };
}
