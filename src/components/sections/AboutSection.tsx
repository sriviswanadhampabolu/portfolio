"use client";

import { useState, type FormEvent } from "react";
import {
  Check,
  Cpu,
  Layers,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { usePortfolioAdmin } from "@/components/admin/AdminContext";
import { SectionHeadingEditor } from "@/components/admin/SectionHeadingEditor";
import {
  SectionHeader,
  SectionShell,
  StaggerGrid,
  StaggerItem,
} from "@/components/ui/MotionPrimitives";

const PILLAR_ICONS = [Cpu, Layers, Zap];

export function AboutSection() {
  const { bundle, setBundle, editMode, notify } = usePortfolioAdmin();
  const { profile } = bundle;
  const aboutCfg = profile.siteConfig.sections.about;

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [location, setLocation] = useState(profile.location);
  const [paragraphsText, setParagraphsText] = useState(
    profile.aboutParagraphs.join("\n\n")
  );
  const [highlights, setHighlights] = useState(profile.highlights);
  const [pillars, setPillars] = useState(profile.pillars);

  const openEditor = () => {
    setLocation(profile.location);
    setParagraphsText(profile.aboutParagraphs.join("\n\n"));
    setHighlights(profile.highlights);
    setPillars(profile.pillars);
    setEditing(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);

    const aboutParagraphs = paragraphsText
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);

    const supabase = createClient();
    const { error } = await supabase
      .from("portfolio_profile")
      .update({
        location: location.trim(),
        about_paragraphs: aboutParagraphs,
        highlights,
        pillars,
        updated_at: new Date().toISOString(),
      })
      .eq("id", profile.id);

    setSaving(false);
    if (error) {
      notify(`Error: ${error.message}`);
      return;
    }

    setBundle((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        location: location.trim(),
        aboutParagraphs,
        highlights,
        pillars,
      },
    }));
    setEditing(false);
    notify("About section updated in Supabase");
  };

  return (
    <SectionShell id="about">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionHeader
          index="02"
          eyebrow={aboutCfg.eyebrow}
          title={aboutCfg.title}
          subtitle={aboutCfg.subtitle}
        />

        {editMode && (
          <div className="mb-12 flex flex-wrap items-center gap-2">
            {!aboutCfg.visible && (
              <span className="rounded-full border border-amber-400/35 bg-amber-400/10 px-3 py-1 font-mono text-[11px] text-amber-200">
                Hidden from visitors
              </span>
            )}
            <button
              type="button"
              onClick={() => (editing ? setEditing(false) : openEditor())}
              className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/40 bg-cyan-400/15 px-4 py-2 font-mono text-xs font-medium text-cyan-200 hover:bg-cyan-400/25"
            >
              {editing ? (
                <>
                  <X className="h-3.5 w-3.5" />
                  <span>Cancel</span>
                </>
              ) : (
                <>
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Edit About & Stats</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>

      <SectionHeadingEditor
        sectionKey="about"
        sectionName="About"
        renderExtraFields={(draft, setDraft) => (
          <>
            <div>
              <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                Profile Card Prefix
              </label>
              <input
                type="text"
                value={draft.panelTitle}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, panelTitle: e.target.value }))
                }
                className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white"
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2.5 self-end rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5 text-xs text-slate-200">
              <input
                type="checkbox"
                checked={draft.showSkillTags}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, showSkillTags: e.target.checked }))
                }
                className="accent-cyan-400"
              />
              <span>Show skill tags under bio</span>
            </label>
          </>
        )}
      />

      {editMode && editing && (
        <form
          onSubmit={handleSave}
          className="glass-panel mb-8 space-y-5 rounded-3xl border border-cyan-400/35 p-6"
        >
          <div>
            <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
              Location Badge
            </label>
            <input
              type="text"
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
              Bio Paragraphs (separate paragraphs with a blank line)
            </label>
            <textarea
              rows={5}
              required
              value={paragraphsText}
              onChange={(e) => setParagraphsText(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
            />
          </div>

          <div>
            <p className="mb-2 font-mono text-[11px] text-slate-300 uppercase">
              Hero Telemetry Stats
            </p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {highlights.map((item, idx) => (
                <div
                  key={idx}
                  className="space-y-2 rounded-xl border border-white/10 bg-slate-950/50 p-3"
                >
                  <input
                    type="text"
                    value={item.value}
                    onChange={(e) =>
                      setHighlights((prev) =>
                        prev.map((h, i) =>
                          i === idx ? { ...h, value: e.target.value } : h
                        )
                      )
                    }
                    placeholder="Value"
                    className="w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-cyan-300"
                  />
                  <input
                    type="text"
                    value={item.label}
                    onChange={(e) =>
                      setHighlights((prev) =>
                        prev.map((h, i) =>
                          i === idx ? { ...h, label: e.target.value } : h
                        )
                      )
                    }
                    placeholder="Label"
                    className="w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="font-mono text-[11px] text-slate-300 uppercase">
                Engineering Pillars
              </p>
              <button
                type="button"
                onClick={() =>
                  setPillars((prev) => [
                    ...prev,
                    { title: "New Pillar", description: "Describe focus area." },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/30 bg-cyan-400/10 px-2.5 py-1 font-mono text-[11px] text-cyan-200"
              >
                <Plus className="h-3 w-3" />
                <span>Add Pillar</span>
              </button>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              {pillars.map((pillar, idx) => (
                <div
                  key={idx}
                  className="space-y-2 rounded-xl border border-white/10 bg-slate-950/50 p-3"
                >
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        setPillars((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="text-rose-400 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={pillar.title}
                    onChange={(e) =>
                      setPillars((prev) =>
                        prev.map((p, i) =>
                          i === idx ? { ...p, title: e.target.value } : p
                        )
                      )
                    }
                    className="w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white"
                  />
                  <textarea
                    rows={3}
                    value={pillar.description}
                    onChange={(e) =>
                      setPillars((prev) =>
                        prev.map((p, i) =>
                          i === idx ? { ...p, description: e.target.value } : p
                        )
                      )
                    }
                    className="w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-300"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 px-5 py-2.5 text-xs font-semibold text-slate-950"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              <span>Save About Section</span>
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        <div className="glass-panel rounded-3xl p-6 sm:p-8 lg:col-span-7">
          <div className="mb-5 flex items-center justify-between border-b border-white/10 pb-4 font-mono text-xs text-slate-400">
            <span>
              {aboutCfg.panelTitle || "SYS.PROFILE"} {"//"}{" "}
              {profile.fullName.toUpperCase()}
            </span>
            <span className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-0.5 text-emerald-300">
              {profile.location}
            </span>
          </div>

          <div className="space-y-4 text-base leading-relaxed text-slate-300 sm:text-lg">
            {profile.aboutParagraphs.map((paragraph, idx) => (
              <p key={idx}>{paragraph}</p>
            ))}
          </div>

          {aboutCfg.showSkillTags && (
            <div className="mt-6 flex flex-wrap gap-2">
              {profile.idCardSkills.map((tag) => (
                <span
                  key={tag}
                  className="rounded-lg border border-slate-700/80 bg-slate-900/70 px-3 py-1 font-mono text-xs text-cyan-200/90"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>

        <StaggerGrid className="grid gap-4 lg:col-span-5">
          {profile.pillars.map((pillar, idx) => {
            const Icon = PILLAR_ICONS[idx % PILLAR_ICONS.length];
            return (
              <StaggerItem key={`${pillar.title}-${idx}`}>
                <div className="glass-panel group rounded-2xl p-5 transition-colors hover:border-cyan-400/35">
                  <div className="flex items-start gap-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-400/25 bg-cyan-400/10 text-cyan-300 transition-transform group-hover:scale-105">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-white">
                        {pillar.title}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
                        {pillar.description}
                      </p>
                    </div>
                  </div>
                </div>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      </div>
    </SectionShell>
  );
}
