"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  ExternalLink,
  KeyRound,
  LayoutGrid,
  Loader2,
  Palette,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { saveSiteConfigToSupabase } from "@/lib/supabase/siteConfig";
import { usePortfolioAdmin } from "@/components/admin/AdminContext";
import { ChangePasswordCard } from "@/components/admin/ChangePasswordCard";
import type { SiteConfig, ThemeAccentPreset } from "@/types/portfolio";

type TabId = "headings" | "theme" | "security";

const ACCENT_PRESETS: Array<{
  id: ThemeAccentPreset;
  label: string;
  swatch: string;
}> = [
  {
    id: "cyan-indigo",
    label: "Cyan × Indigo",
    swatch: "from-cyan-400 via-indigo-400 to-purple-500",
  },
  {
    id: "emerald-cyan",
    label: "Emerald × Cyan",
    swatch: "from-emerald-400 via-teal-400 to-cyan-400",
  },
  {
    id: "violet-fuchsia",
    label: "Violet × Fuchsia",
    swatch: "from-violet-400 via-fuchsia-400 to-indigo-400",
  },
  {
    id: "amber-rose",
    label: "Amber × Rose",
    swatch: "from-amber-400 via-rose-400 to-pink-500",
  },
  {
    id: "sky-blue",
    label: "Sky × Ice Blue",
    swatch: "from-sky-400 via-blue-400 to-indigo-300",
  },
];

function CustomizeModalForm({ onClose }: { onClose: () => void }) {
  const { bundle, setBundle, notify } = usePortfolioAdmin();
  const { profile } = bundle;
  const [tab, setTab] = useState<TabId>("headings");
  const [draft, setDraft] = useState<SiteConfig>(profile.siteConfig);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const res = await saveSiteConfigToSupabase(profile.id, draft);
    setSaving(false);

    if (!res.ok) {
      setError(res.error ?? "Unable to save customizations.");
      return;
    }

    setBundle((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        siteConfig: draft,
      },
    }));
    notify("Site customizations saved to Supabase");
    onClose();
  };

  const sectionOrder: Array<{
    key: keyof SiteConfig["sections"];
    label: string;
  }> = [
    { key: "about", label: "02 · About" },
    { key: "projects", label: "03 · Projects" },
    { key: "certifications", label: "04 · Certifications" },
    { key: "achievements", label: "05 · Achievements" },
    { key: "skills", label: "06 · Skills" },
    { key: "contact", label: "07 · Contact" },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 18, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 18, scale: 0.98 }}
      transition={{ duration: 0.2 }}
      className="glass-panel flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-cyan-400/35"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-6 py-4">
        <div className="flex items-center gap-2.5">
          <SlidersHorizontal className="h-4 w-4 text-cyan-400" />
          <h2 className="text-lg font-bold text-white">
            Site Customization & Security
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/admin"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/35 bg-indigo-400/15 px-3 py-1.5 font-mono text-xs text-indigo-200 hover:bg-indigo-400/25"
          >
            <span>Full Admin Page</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/10 bg-slate-900/70 p-2 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-white/10 bg-slate-950/45 px-6 py-2.5">
        <button
          type="button"
          onClick={() => setTab("headings")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 font-mono text-xs transition-colors ${
            tab === "headings"
              ? "bg-cyan-400/20 text-cyan-200"
              : "text-slate-400 hover:text-white"
          }`}
        >
          <LayoutGrid className="h-3.5 w-3.5" />
          <span>Main Headings & Sections</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("theme")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 font-mono text-xs transition-colors ${
            tab === "theme"
              ? "bg-cyan-400/20 text-cyan-200"
              : "text-slate-400 hover:text-white"
          }`}
        >
          <Palette className="h-3.5 w-3.5" />
          <span>Theme & Hero CTAs</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("security")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 font-mono text-xs transition-colors ${
            tab === "security"
              ? "bg-cyan-400/20 text-cyan-200"
              : "text-slate-400 hover:text-white"
          }`}
        >
          <KeyRound className="h-3.5 w-3.5" />
          <span>Password</span>
        </button>
      </div>

      {tab === "security" ? (
        <div className="flex-1 overflow-y-auto p-6">
          <ChangePasswordCard onSuccess={(msg) => notify(msg)} />
        </div>
      ) : (
        <form
          onSubmit={handleSave}
          className="flex flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 space-y-5 overflow-y-auto p-6">
            {tab === "headings" && (
              <div className="space-y-4">
                {sectionOrder.map(({ key, label }) => {
                  const sec = draft.sections[key];
                  return (
                    <div
                      key={key}
                      className="space-y-3 rounded-2xl border border-white/10 bg-slate-950/55 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-cyan-300">
                          {label}
                        </span>
                        <label className="flex cursor-pointer items-center gap-2 font-mono text-xs text-slate-300">
                          <input
                            type="checkbox"
                            checked={sec.visible}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                sections: {
                                  ...prev.sections,
                                  [key]: {
                                    ...prev.sections[key],
                                    visible: e.target.checked,
                                  },
                                },
                              }))
                            }
                            className="accent-cyan-400"
                          />
                          <span>Visible</span>
                        </label>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <input
                          type="text"
                          value={sec.navLabel}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              sections: {
                                ...prev.sections,
                                [key]: {
                                  ...prev.sections[key],
                                  navLabel: e.target.value,
                                },
                              },
                            }))
                          }
                          placeholder="Navbar Label"
                          className="rounded-xl border border-white/10 bg-slate-900 px-3 py-1.5 text-xs text-white"
                        />
                        <input
                          type="text"
                          value={sec.eyebrow}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              sections: {
                                ...prev.sections,
                                [key]: {
                                  ...prev.sections[key],
                                  eyebrow: e.target.value,
                                },
                              },
                            }))
                          }
                          placeholder="Eyebrow Badge"
                          className="rounded-xl border border-white/10 bg-slate-900 px-3 py-1.5 text-xs text-white"
                        />
                      </div>

                      <input
                        type="text"
                        value={sec.title}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            sections: {
                              ...prev.sections,
                              [key]: {
                                ...prev.sections[key],
                                title: e.target.value,
                              },
                            },
                          }))
                        }
                        placeholder="Main Heading"
                        className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-sm font-semibold text-white"
                      />

                      <textarea
                        rows={2}
                        value={sec.subtitle}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            sections: {
                              ...prev.sections,
                              [key]: {
                                ...prev.sections[key],
                                subtitle: e.target.value,
                              },
                            },
                          }))
                        }
                        placeholder="Subtitle"
                        className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-1.5 text-xs text-slate-300"
                      />
                    </div>
                  );
                })}
              </div>
            )}

            {tab === "theme" && (
              <div className="space-y-5">
                <div>
                  <p className="mb-2 font-mono text-xs text-slate-300 uppercase">
                    Accent Palette
                  </p>
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    {ACCENT_PRESETS.map((preset) => {
                      const active = draft.theme.accentPreset === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              theme: { ...prev.theme, accentPreset: preset.id },
                            }))
                          }
                          className={`flex items-center gap-2.5 rounded-xl border p-3 text-left text-xs transition-colors ${
                            active
                              ? "border-cyan-400 bg-cyan-400/15 text-white"
                              : "border-white/10 bg-slate-950/60 text-slate-300 hover:border-white/25"
                          }`}
                        >
                          <span
                            className={`h-4 w-4 rounded-full bg-gradient-to-r ${preset.swatch}`}
                          />
                          <span className="font-medium">{preset.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                      Card Glass Blur
                    </label>
                    <select
                      value={draft.theme.glassBlur}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          theme: {
                            ...prev.theme,
                            glassBlur: e.target.value as
                              | "low"
                              | "medium"
                              | "high",
                          },
                        }))
                      }
                      className="w-full rounded-xl border border-white/10 bg-slate-950/90 px-3 py-2 text-xs text-white"
                    >
                      <option value="low">Low (Fastest Scroll)</option>
                      <option value="medium">Medium (Balanced)</option>
                      <option value="high">High (Deep Frost)</option>
                    </select>
                  </div>

                  <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5 text-xs text-slate-200">
                    <input
                      type="checkbox"
                      checked={draft.theme.showGrid}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          theme: { ...prev.theme, showGrid: e.target.checked },
                        }))
                      }
                      className="accent-cyan-400"
                    />
                    <span>Show Grid Overlay</span>
                  </label>

                  <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5 text-xs text-slate-200">
                    <input
                      type="checkbox"
                      checked={draft.theme.show3DBackground}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          theme: {
                            ...prev.theme,
                            show3DBackground: e.target.checked,
                          },
                        }))
                      }
                      className="accent-cyan-400"
                    />
                    <span>3D Background Scene</span>
                  </label>
                </div>

                <div className="grid gap-3 rounded-2xl border border-white/10 bg-slate-950/55 p-4 sm:grid-cols-2">
                  <p className="font-mono text-xs text-cyan-300 sm:col-span-2">
                    Hero Buttons & Visibility
                  </p>
                  <input
                    type="text"
                    value={draft.hero.primaryCtaLabel}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        hero: { ...prev.hero, primaryCtaLabel: e.target.value },
                      }))
                    }
                    placeholder="Primary CTA Label"
                    className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={draft.hero.secondaryCtaLabel}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        hero: {
                          ...prev.hero,
                          secondaryCtaLabel: e.target.value,
                        },
                      }))
                    }
                    placeholder="Secondary CTA Label"
                    className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white"
                  />
                  <div className="sm:col-span-2">
                    <input
                      type="text"
                      value={draft.theme.footerTagline}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          theme: {
                            ...prev.theme,
                            footerTagline: e.target.value,
                          },
                        }))
                      }
                      placeholder="Footer Tagline"
                      className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>
              </div>
            )}

            {error && (
              <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-300">
                {error}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-white/10 bg-slate-950/60 px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/15 px-4 py-2 text-xs text-slate-300 hover:bg-white/5"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 px-5 py-2 text-xs font-semibold text-slate-950 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              <span>Save Site Customizations</span>
            </button>
          </div>
        </form>
      )}
    </motion.div>
  );
}

export function AdminCustomizeModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
        >
          <CustomizeModalForm onClose={onClose} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
