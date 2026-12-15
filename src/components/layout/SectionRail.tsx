"use client";

import { SECTIONS, type SectionId } from "@/types/portfolio";
import { usePortfolioAdmin } from "@/components/admin/AdminContext";

export function SectionRail({ activeId }: { activeId: SectionId }) {
  const { bundle, editMode } = usePortfolioAdmin();
  const { siteConfig } = bundle.profile;

  const railSections = SECTIONS.filter((sec) => {
    if (sec.id === "hero" || editMode) return true;
    return siteConfig.sections[sec.id].visible;
  }).map((sec) => ({
    ...sec,
    label:
      sec.id === "hero"
        ? siteConfig.hero.navLabel || sec.label
        : siteConfig.sections[sec.id].navLabel || sec.label,
  }));

  const scrollToSection = (id: SectionId) => {
    document
      .getElementById(id)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <aside
      aria-label="Section progress rail"
      className="fixed top-1/2 right-5 z-40 hidden -translate-y-1/2 flex-col items-end gap-3 xl:flex"
    >
      {railSections.map((section) => {
        const isActive = activeId === section.id;
        return (
          <button
            key={section.id}
            type="button"
            onClick={() => scrollToSection(section.id)}
            aria-label={`Jump to ${section.label}`}
            className="group flex items-center gap-2.5"
          >
            <span
              className={`font-mono text-[11px] tracking-wider uppercase transition-all ${
                isActive
                  ? "translate-x-0 text-cyan-300 opacity-100"
                  : "translate-x-2 text-slate-400 opacity-0 group-hover:translate-x-0 group-hover:opacity-100"
              }`}
            >
              {section.label}
            </span>
            <span
              className={`block rounded-full transition-all ${
                isActive
                  ? "h-3 w-3 bg-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.85)]"
                  : "h-2 w-2 bg-slate-600 group-hover:bg-slate-300"
              }`}
            />
          </button>
        );
      })}
    </aside>
  );
}
