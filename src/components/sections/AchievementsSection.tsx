"use client";

import { useState, type FormEvent } from "react";
import { Check, Loader2, Plus, Trophy, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { reorderRowsInSupabase } from "@/lib/supabase/mutations";
import { usePortfolioAdmin } from "@/components/admin/AdminContext";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { InlineItemControls } from "@/components/admin/InlineItemControls";
import { SectionHeadingEditor } from "@/components/admin/SectionHeadingEditor";
import type { PortfolioAchievement } from "@/types/portfolio";
import {
  SectionHeader,
  SectionShell,
  StaggerGrid,
  StaggerItem,
} from "@/components/ui/MotionPrimitives";

export function AchievementsSection() {
  const { bundle, setBundle, editMode, notify } = usePortfolioAdmin();
  const achievements = bundle.achievements;
  const achCfg = bundle.profile.siteConfig.sections.achievements;

  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    title: "",
    context: "",
    year: "2026",
    metric: "",
    description: "",
    imageUrl: "",
  });

  const openNew = () => {
    setForm({
      title: "",
      context: "",
      year: "2026",
      metric: "",
      description: "",
      imageUrl: "",
    });
    setEditingId("new");
  };

  const openEdit = (item: PortfolioAchievement) => {
    setForm({
      title: item.title,
      context: item.context,
      year: item.year,
      metric: item.metric,
      description: item.description,
      imageUrl: item.imageUrl ?? "",
    });
    setEditingId(item.id);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const supabase = createClient();

    if (editingId === "new") {
      const nextSort =
        achievements.length > 0
          ? Math.max(...achievements.map((a) => a.sortOrder)) + 1
          : 0;

      const { data, error } = await supabase
        .from("portfolio_achievements")
        .insert({
          title: form.title.trim(),
          context: form.context.trim(),
          year: form.year.trim(),
          metric: form.metric.trim(),
          description: form.description.trim(),
          image_url: form.imageUrl.trim() || null,
          sort_order: nextSort,
        })
        .select("*")
        .single();

      setBusy(false);
      if (error || !data) {
        notify(`Error: ${error?.message ?? "Failed to create achievement"}`);
        return;
      }

      const created: PortfolioAchievement = {
        id: String(data.id),
        title: String(data.title),
        context: String(data.context),
        year: String(data.year),
        metric: String(data.metric),
        description: String(data.description),
        imageUrl: data.image_url ? String(data.image_url) : null,
        sortOrder: Number(data.sort_order ?? nextSort),
      };

      setBundle((prev) => ({
        ...prev,
        achievements: [...prev.achievements, created],
      }));
      setEditingId(null);
      notify("Achievement added");
      return;
    }

    if (editingId) {
      const { error } = await supabase
        .from("portfolio_achievements")
        .update({
          title: form.title.trim(),
          context: form.context.trim(),
          year: form.year.trim(),
          metric: form.metric.trim(),
          description: form.description.trim(),
          image_url: form.imageUrl.trim() || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", editingId);

      setBusy(false);
      if (error) {
        notify(`Error: ${error.message}`);
        return;
      }

      setBundle((prev) => ({
        ...prev,
        achievements: prev.achievements.map((a) =>
          a.id === editingId
            ? {
                ...a,
                title: form.title.trim(),
                context: form.context.trim(),
                year: form.year.trim(),
                metric: form.metric.trim(),
                description: form.description.trim(),
                imageUrl: form.imageUrl.trim() || null,
              }
            : a
        ),
      }));
      setEditingId(null);
      notify("Achievement updated");
    }
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("portfolio_achievements")
      .delete()
      .eq("id", id);
    setBusy(false);

    if (error) {
      notify(`Error: ${error.message}`);
      return;
    }

    setBundle((prev) => ({
      ...prev,
      achievements: prev.achievements.filter((a) => a.id !== id),
    }));
    if (editingId === id) setEditingId(null);
    notify("Achievement deleted");
  };

  const handleReorder = async (index: number, direction: -1 | 1) => {
    setBusy(true);
    try {
      const reordered = await reorderRowsInSupabase(
        "portfolio_achievements",
        achievements,
        index,
        direction
      );
      setBundle((prev) => ({ ...prev, achievements: reordered }));
      notify("Achievement order saved");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to reorder");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SectionShell id="achievements">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionHeader
          index="05"
          eyebrow={achCfg.eyebrow}
          title={achCfg.title}
          subtitle={achCfg.subtitle}
        />

        {editMode && (
          <div className="mb-12 flex flex-wrap items-center gap-2">
            {!achCfg.visible && (
              <span className="rounded-full border border-amber-400/35 bg-amber-400/10 px-3 py-1 font-mono text-[11px] text-amber-200">
                Hidden from visitors
              </span>
            )}
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-cyan-400 to-indigo-500 px-4 py-2 font-mono text-xs font-semibold text-slate-950"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Achievement</span>
            </button>
          </div>
        )}
      </div>

      <SectionHeadingEditor
        sectionKey="achievements"
        sectionName="Achievements"
        renderExtraFields={(draft, setDraft) => (
          <div>
            <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
              Grid Columns
            </label>
            <select
              value={draft.columns}
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  columns: Number(e.target.value) as 2 | 3,
                }))
              }
              className="w-full rounded-xl border border-white/10 bg-slate-950/90 px-3.5 py-2 text-sm text-white"
            >
              <option value={2}>2 Columns</option>
              <option value={3}>3 Columns</option>
            </select>
          </div>
        )}
      />

      {editMode && editingId !== null && (
        <form
          onSubmit={handleSave}
          className="glass-panel mb-8 grid gap-4 rounded-3xl border border-cyan-400/35 p-6 sm:grid-cols-2"
        >
          <div className="flex items-center justify-between sm:col-span-2">
            <h3 className="font-mono text-xs tracking-wider text-cyan-300 uppercase">
              {editingId === "new" ? "New Achievement" : "Edit Achievement"}
            </h3>
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="rounded-lg p-1 text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="sm:col-span-2">
            <ImageUploadField
              label="Achievement Photo / Award Image (Optional)"
              value={form.imageUrl}
              folder="achievements"
              onChange={(url) => setForm((f) => ({ ...f, imageUrl: url }))}
            />
          </div>

          <div>
            <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
              Title
            </label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
              Context / Event
            </label>
            <input
              type="text"
              required
              value={form.context}
              onChange={(e) =>
                setForm((f) => ({ ...f, context: e.target.value }))
              }
              className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
              Year
            </label>
            <input
              type="text"
              required
              value={form.year}
              onChange={(e) => setForm((f) => ({ ...f, year: e.target.value }))}
              className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
              Highlight Metric
            </label>
            <input
              type="text"
              required
              value={form.metric}
              onChange={(e) =>
                setForm((f) => ({ ...f, metric: e.target.value }))
              }
              className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
              Description
            </label>
            <textarea
              rows={3}
              required
              value={form.description}
              onChange={(e) =>
                setForm((f) => ({ ...f, description: e.target.value }))
              }
              className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white"
            />
          </div>

          <div className="flex justify-end sm:col-span-2">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 px-5 py-2.5 text-xs font-semibold text-slate-950"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              <span>
                {editingId === "new" ? "Add Achievement" : "Save Changes"}
              </span>
            </button>
          </div>
        </form>
      )}

      <StaggerGrid
        key={`${achievements.length}-${editMode}-${achCfg.columns}`}
        className={`grid gap-5 ${
          achCfg.columns === 3 ? "md:grid-cols-2 lg:grid-cols-3" : "md:grid-cols-2"
        }`}
      >
        {achievements.map((item, index) => (
          <StaggerItem key={item.id}>
            <div className="glass-panel group relative h-full overflow-hidden rounded-3xl p-6 transition-all hover:border-indigo-400/40 sm:p-7">
              {editMode && (
                <div className="mb-3 flex justify-end">
                  <InlineItemControls
                    index={index}
                    total={achievements.length}
                    disabled={busy}
                    onMoveUp={() => handleReorder(index, -1)}
                    onMoveDown={() => handleReorder(index, 1)}
                    onEdit={() => openEdit(item)}
                    onDelete={() => handleDelete(item.id)}
                  />
                </div>
              )}

              {item.imageUrl && (
                <div className="mb-4 overflow-hidden rounded-2xl border border-white/10 bg-slate-950/60">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="h-36 w-full object-cover"
                  />
                </div>
              )}

              <div className="mb-4 flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-indigo-400/30 bg-indigo-400/10 text-indigo-300">
                    <Trophy className="h-5 w-5" />
                  </div>
                  <div>
                    <span className="font-mono text-xs text-slate-400">
                      {item.year} · {item.context}
                    </span>
                    <h3 className="text-lg font-semibold text-white group-hover:text-indigo-200">
                      {item.title}
                    </h3>
                  </div>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-slate-300/90 sm:text-base">
                {item.description}
              </p>

              <div className="mt-5 inline-flex items-center rounded-full border border-cyan-400/25 bg-cyan-400/10 px-3 py-1 font-mono text-xs font-medium text-cyan-200">
                {item.metric}
              </div>
            </div>
          </StaggerItem>
        ))}
      </StaggerGrid>
    </SectionShell>
  );
}
