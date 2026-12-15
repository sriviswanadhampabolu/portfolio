"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Check, Loader2, SlidersHorizontal, X } from "lucide-react";
import { saveSiteConfigToSupabase } from "@/lib/supabase/siteConfig";
import { usePortfolioAdmin } from "@/components/admin/AdminContext";
import type { SectionHeadingConfig, SiteConfig } from "@/types/portfolio";

type EditableSectionKey = keyof SiteConfig["sections"];

interface SectionHeadingEditorProps<K extends EditableSectionKey> {
  sectionKey: K;
  sectionName: string;
  renderExtraFields?: (
    draft: SiteConfig["sections"][K],
    setDraft: React.Dispatch<React.SetStateAction<SiteConfig["sections"][K]>>
  ) => ReactNode;
}

export function SectionHeadingEditor<K extends EditableSectionKey>({
  sectionKey,
  sectionName,
  renderExtraFields,
}: SectionHeadingEditorProps<K>) {
  const { bundle, setBundle, editMode, notify } = usePortfolioAdmin();
  const { profile } = bundle;
  const currentConfig = profile.siteConfig.sections[sectionKey];

  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<SiteConfig["sections"][K]>(currentConfig);

  if (!editMode) return null;

  const handleOpen = () => {
    setDraft(profile.siteConfig.sections[sectionKey]);
    setError(null);
    setOpen((prev) => !prev);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const nextSiteConfig: SiteConfig = {
      ...profile.siteConfig,
      sections: {
        ...profile.siteConfig.sections,
        [sectionKey]: draft,
      },
    };

    const res = await saveSiteConfigToSupabase(profile.id, nextSiteConfig);
    setSaving(false);

    if (!res.ok) {
      setError(res.error ?? "Failed to save customization.");
      notify(res.error ?? "Failed to save customization.");
      return;
    }

    setBundle((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        siteConfig: nextSiteConfig,
      },
    }));
    setOpen(false);
    notify(`${sectionName} heading & options saved`);
  };

  const updateHeadingField = <F extends keyof SectionHeadingConfig>(
    field: F,
    value: SectionHeadingConfig[F]
  ) => {
    setDraft((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  return (
    <div className="mb-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleOpen}
          className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/40 bg-indigo-400/15 px-3.5 py-1.5 font-mono text-xs font-medium text-indigo-100 transition-colors hover:bg-indigo-400/25"
        >
          {open ? (
            <>
              <X className="h-3.5 w-3.5" />
              <span>Close Heading Editor</span>
            </>
          ) : (
            <>
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Customize Heading & Layout</span>
            </>
          )}
        </button>
      </div>

      {open && (
        <form
          onSubmit={handleSave}
          className="glass-panel mt-4 grid gap-4 rounded-3xl border border-indigo-400/35 p-5 sm:grid-cols-2"
        >
          <div className="flex items-center justify-between sm:col-span-2">
            <p className="font-mono text-xs font-semibold tracking-wider text-indigo-200 uppercase">
              Customize {sectionName} Section
            </p>
            <label className="flex cursor-pointer items-center gap-2 font-mono text-xs text-slate-300">
              <input
                type="checkbox"
                checked={draft.visible}
                onChange={(e) => updateHeadingField("visible", e.target.checked)}
                className="accent-cyan-400"
              />
              <span>Visible to visitors</span>
            </label>
          </div>

          <div>
            <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
              Navbar / Rail Label
            </label>
            <input
              type="text"
              required
              value={draft.navLabel}
              onChange={(e) => updateHeadingField("navLabel", e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
              Section Eyebrow Badge
            </label>
            <input
              type="text"
              required
              value={draft.eyebrow}
              onChange={(e) => updateHeadingField("eyebrow", e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
              Main Heading
            </label>
            <input
              type="text"
              required
              value={draft.title}
              onChange={(e) => updateHeadingField("title", e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm font-semibold text-white focus:border-cyan-400/60 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
              Subtitle / Description
            </label>
            <textarea
              rows={2}
              value={draft.subtitle}
              onChange={(e) => updateHeadingField("subtitle", e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
            />
          </div>

          {renderExtraFields && renderExtraFields(draft, setDraft)}

          {error && (
            <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300 sm:col-span-2">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 sm:col-span-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-xl border border-white/15 px-4 py-2 text-xs text-slate-300 hover:bg-white/5"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 px-4 py-2 text-xs font-semibold text-slate-950 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              <span>Save {sectionName}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
