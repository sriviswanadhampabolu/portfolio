"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useScroll, useSpring } from "framer-motion";
import { Menu, X } from "lucide-react";
import { SECTIONS, type SectionId } from "@/types/portfolio";
import { usePortfolioAdmin } from "@/components/admin/AdminContext";

export function useActiveSection(): SectionId {
  const [activeId, setActiveId] = useState<SectionId>("hero");

  useEffect(() => {
    const observers: IntersectionObserver[] = [];
    const ratios = new Map<string, number>();

    SECTIONS.forEach(({ id }) => {
      const element = document.getElementById(id);
      if (!element) return;

      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            ratios.set(id, entry.intersectionRatio);
          });

          let bestId: SectionId = "hero";
          let bestRatio = -1;
          SECTIONS.forEach((sec) => {
            const ratio = ratios.get(sec.id) ?? 0;
            if (ratio > bestRatio) {
              bestRatio = ratio;
              bestId = sec.id;
            }
          });

          if (bestRatio > 0) {
            setActiveId(bestId);
          }
        },
        {
          rootMargin: "-20% 0px -45% 0px",
          threshold: [0, 0.15, 0.35, 0.6, 0.85],
        }
      );

      observer.observe(element);
      observers.push(observer);
    });

    return () => {
      observers.forEach((obs) => obs.disconnect());
    };
  }, []);

  return activeId;
}

export function Navbar({ activeId }: { activeId: SectionId }) {
  const { bundle, editMode } = usePortfolioAdmin();
  const { profile } = bundle;
  const { siteConfig } = profile;
  const [mobileOpen, setMobileOpen] = useState(false);
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  const navSections = SECTIONS.filter((sec) => {
    if (sec.id === "hero" || editMode) return true;
    return siteConfig.sections[sec.id].visible;
  }).map((sec) => ({
    ...sec,
    label:
      sec.id === "hero"
        ? siteConfig.hero.navLabel || sec.label
        : siteConfig.sections[sec.id].navLabel || sec.label,
  }));

  const handleNavClick = (id: SectionId) => {
    setMobileOpen(false);
    const target = document.getElementById(id);
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      {/* Top scroll progress indicator */}
      <motion.div
        style={{ scaleX }}
        className="h-[2px] origin-left bg-gradient-to-r from-cyan-400 via-indigo-400 to-purple-500"
      />

      <div className="mx-auto max-w-6xl px-4 pt-3 sm:px-6 lg:px-8">
        <nav
          aria-label="Primary navigation"
          className="glass-panel flex items-center justify-between rounded-2xl px-4 py-2.5 sm:px-5"
        >
          <a
            href="#hero"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick("hero");
            }}
            className="flex items-center gap-2.5"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-400 to-indigo-500 font-mono text-xs font-bold text-slate-950">
              {profile.monogram}
            </span>
            <span className="text-sm font-semibold tracking-tight text-white sm:text-base">
              {profile.fullName}
            </span>
          </a>

          {/* Desktop links */}
          <div className="hidden items-center gap-1 lg:flex">
            {navSections.map((section) => {
              const isActive = activeId === section.id;
              return (
                <a
                  key={section.id}
                  href={`#${section.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavClick(section.id);
                  }}
                  className={`relative rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    isActive
                      ? "text-white"
                      : "text-slate-400 hover:text-slate-100"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="navbar-active-pill"
                      transition={{
                        type: "spring",
                        stiffness: 380,
                        damping: 32,
                      }}
                      className="absolute inset-0 rounded-full border border-cyan-400/30 bg-cyan-400/12"
                    />
                  )}
                  <span className="relative z-10">{section.label}</span>
                </a>
              );
            })}
          </div>

          {/* Mobile menu toggle */}
          <button
            type="button"
            aria-label={
              mobileOpen ? "Close navigation menu" : "Open navigation menu"
            }
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-slate-900/70 text-slate-200 transition-colors hover:border-cyan-400/40 lg:hidden"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Menu className="h-4 w-4" />
            )}
          </button>
        </nav>

        {/* Mobile navigation drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              className="glass-panel mt-2 rounded-2xl p-3 lg:hidden"
            >
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {navSections.map((section) => {
                  const isActive = activeId === section.id;
                  return (
                    <button
                      key={section.id}
                      type="button"
                      onClick={() => handleNavClick(section.id)}
                      className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-medium transition-colors ${
                        isActive
                          ? "border border-cyan-400/35 bg-cyan-400/15 text-cyan-200"
                          : "text-slate-300 hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      <span className="font-mono text-[10px] text-cyan-400/80">
                        {section.index}
                      </span>
                      <span>{section.label}</span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
