"use client";

import { MotionConfig } from "framer-motion";
import type { PortfolioBundle } from "@/types/portfolio";
import {
  AdminProvider,
  usePortfolioAdmin,
} from "@/components/admin/AdminContext";
import { AdminBar } from "@/components/admin/AdminBar";
import { Background3D } from "@/components/three/Background3D";
import { Navbar, useActiveSection } from "@/components/layout/Navbar";
import { RoleSelectorOverlay } from "@/components/layout/RoleSelectorOverlay";
import { SectionRail } from "@/components/layout/SectionRail";
import { Footer } from "@/components/layout/Footer";
import { HeroSection } from "@/components/sections/HeroSection";
import { AboutSection } from "@/components/sections/AboutSection";
import { ProjectsSection } from "@/components/sections/ProjectsSection";
import { CertificationsSection } from "@/components/sections/CertificationsSection";
import { AchievementsSection } from "@/components/sections/AchievementsSection";
import { SkillsSection } from "@/components/sections/SkillsSection";
import { ContactSection } from "@/components/sections/ContactSection";

function PortfolioContent() {
  const activeId = useActiveSection();
  const { bundle, editMode } = usePortfolioAdmin();
  const { profile } = bundle;
  const { siteConfig } = profile;

  const canShow = (visible: boolean) => editMode || visible;

  return (
    <MotionConfig reducedMotion="user">
      <div
        data-theme-accent={siteConfig.theme.accentPreset}
        data-glass-blur={siteConfig.theme.glassBlur}
        className="relative min-h-screen overflow-x-clip"
      >
        <Background3D
          showGrid={siteConfig.theme.showGrid}
          show3DBackground={siteConfig.theme.show3DBackground}
          characterConfig={{
            mode: profile.characterMode,
            photoUrl: profile.characterPhotoUrl,
            glbUrl: profile.characterGlbUrl,
            depthStrength: profile.characterDepthStrength,
          }}
        />
        <Navbar activeId={activeId} />
        <SectionRail activeId={activeId} />

        <main className="relative z-10">
          <HeroSection />
          {canShow(siteConfig.sections.about.visible) && <AboutSection />}
          {canShow(siteConfig.sections.projects.visible) && <ProjectsSection />}
          {canShow(siteConfig.sections.certifications.visible) && (
            <CertificationsSection />
          )}
          {canShow(siteConfig.sections.achievements.visible) && (
            <AchievementsSection />
          )}
          {canShow(siteConfig.sections.skills.visible) && <SkillsSection />}
          {canShow(siteConfig.sections.contact.visible) && <ContactSection />}
        </main>

        <Footer />
        <AdminBar />
        <RoleSelectorOverlay />
      </div>
    </MotionConfig>
  );
}

export function PortfolioShell({
  initialBundle,
  isAdmin,
  userEmail,
}: {
  initialBundle: PortfolioBundle;
  isAdmin: boolean;
  userEmail: string | null;
}) {
  return (
    <AdminProvider
      initialBundle={initialBundle}
      isAdmin={isAdmin}
      userEmail={userEmail}
    >
      <PortfolioContent />
    </AdminProvider>
  );
}
