"use client";

import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { Check, Loader2, Plus, Trash2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { reorderRowsInSupabase } from "@/lib/supabase/mutations";
import { usePortfolioAdmin } from "@/components/admin/AdminContext";
import { InlineItemControls } from "@/components/admin/InlineItemControls";
import { SectionHeadingEditor } from "@/components/admin/SectionHeadingEditor";
import type { PortfolioSkillGroup, SkillItem } from "@/types/portfolio";
import {
  SectionHeader,
  SectionShell,
  StaggerGrid,
  StaggerItem,
} from "@/components/ui/MotionPrimitives";

export function SkillsSection() {
  const { bundle, setBundle, editMode, notify } = usePortfolioAdmin();
  const skillGroups = bundle.skillGroups;
  const skillsCfg = bundle.profile.siteConfig.sections.skills;

  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [busy, setBusy] = useState(false);

  const [category, setCategory] = useState("");
  const [tagline, setTagline] = useState("");
  const [items, setItems] = useState<SkillItem[]>([]);

  const openNew = () => {
    setCategory("");
    setTagline("");
    setItems([{ name: "", level: 85 }]);
    setEditingId("new");
  };

  const openEdit = (group: PortfolioSkillGroup) => {
    setCategory(group.category);
    setTagline(group.tagline);
    setItems(
      group.items.length > 0 ? group.items : [{ name: "", level: 85 }]
    );
    setEditingId(group.id);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const cleanedItems = items
      .map((item) => ({
        name: item.name.trim(),
        level: Math.min(100, Math.max(0, Number(item.level) || 0)),
      }))
      .filter((item) => item.name.length > 0);

    setBusy(true);
    const supabase = createClient();

    if (editingId === "new") {
      const nextSort =
        skillGroups.length > 0
          ? Math.max(...skillGroups.map((g) => g.sortOrder)) + 1
          : 0;

      const { data, error } = await supabase
        .from("portfolio_skill_groups")
        .insert({
          category: category.trim(),
          tagline: tagline.trim(),
          items: cleanedItems,
          sort_order: nextSort,
        })
        .select("*")
        .single();

      setBusy(false);
      if (error || !data) {
        notify(`Error: ${error?.message ?? "Failed to create skill group"}`);
        return;
      }

      const created: PortfolioSkillGroup = {
        id: String(data.id),
        category: String(data.category),
        tagline: String(data.tagline),
        items: Array.isArray(data.items) ? (data.items as SkillItem[]) : [],
        sortOrder: Number(data.sort_order ?? nextSort),
      };

      setBundle((prev) => ({
        ...prev,
        skillGroups: [...prev.skillGroups, created],
      }));
      setEditingId(null);
      notify("Skill group added");
      return;
    }

    if (editingId) {
      const { error } = await supabase
        .from("portfolio_skill_groups")
        .update({
          category: category.trim(),
          tagline: tagline.trim(),
          items: cleanedItems,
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
        skillGroups: prev.skillGroups.map((g) =>
          g.id === editingId
            ? {
                ...g,
                category: category.trim(),
                tagline: tagline.trim(),
                items: cleanedItems,
              }
            : g
        ),
      }));
      setEditingId(null);
      notify("Skill group updated");
    }
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("portfolio_skill_groups")
      .delete()
      .eq("id", id);
    setBusy(false);

    if (error) {
      notify(`Error: ${error.message}`);
      return;
    }

    setBundle((prev) => ({
      ...prev,
      skillGroups: prev.skillGroups.filter((g) => g.id !== id),
    }));
    if (editingId === id) setEditingId(null);
    notify("Skill group deleted");
  };

  const handleReorder = async (index: number, direction: -1 | 1) => {
    setBusy(true);
    try {
      const reordered = await reorderRowsInSupabase(
        "portfolio_skill_groups",
        skillGroups,
        index,
        direction
      );
      setBundle((prev) => ({ ...prev, skillGroups: reordered }));
      notify("Skill group order saved");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to reorder");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SectionShell id="skills">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionHeader
          index="06"
          eyebrow={skillsCfg.eyebrow}
          title={skillsCfg.title}
          subtitle={skillsCfg.subtitle}
        />

        {editMode && (
          <div className="mb-12 flex flex-wrap items-center gap-2">
            {!skillsCfg.visible && (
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
              <span>Add Skill Group</span>
            </button>
          </div>
        )}
      </div>

      <SectionHeadingEditor
        sectionKey="skills"
        sectionName="Skills"
        renderExtraFields={(draft, setDraft) => (
          <>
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
            <div className="grid grid-cols-2 gap-2 self-end">
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={draft.showPercentages}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      showPercentages: e.target.checked,
                    }))
                  }
                  className="accent-cyan-400"
                />
                <span>Show %</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={draft.showProgressBars}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      showProgressBars: e.target.checked,
                    }))
                  }
                  className="accent-cyan-400"
                />
                <span>Show Bars</span>
              </label>
            </div>
          </>
        )}
      />

      {editMode && editingId !== null && (
        <form
          onSubmit={handleSave}
          className="glass-panel mb-8 space-y-4 rounded-3xl border border-cyan-400/35 p-6"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-mono text-xs tracking-wider text-cyan-300 uppercase">
              {editingId === "new" ? "New Skill Group" : "Edit Skill Group"}
            </h3>
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="rounded-lg p-1 text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                Category Name
              </label>
              <input
                type="text"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                Tagline
              </label>
              <input
                type="text"
                required
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] text-slate-300 uppercase">
                Skills & Proficiency
              </span>
              <button
                type="button"
                onClick={() =>
                  setItems((prev) => [...prev, { name: "", level: 85 }])
                }
                className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/30 bg-cyan-400/10 px-2.5 py-1 font-mono text-xs text-cyan-200"
              >
                <Plus className="h-3 w-3" />
                <span>Add Skill</span>
              </button>
            </div>

            {items.map((item, idx) => (
              <div
                key={idx}
                className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-slate-950/50 p-2.5"
              >
                <input
                  type="text"
                  required
                  value={item.name}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((it, i) =>
                        i === idx ? { ...it, name: e.target.value } : it
                      )
                    )
                  }
                  placeholder="Skill name"
                  className="min-w-[160px] flex-1 rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-sm text-white"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={item.level}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((it, i) =>
                          i === idx
                            ? { ...it, level: Number(e.target.value) }
                            : it
                        )
                      )
                    }
                    className="accent-cyan-400"
                  />
                  <span className="w-10 font-mono text-xs text-cyan-300">
                    {item.level}%
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setItems((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/15"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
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
                {editingId === "new" ? "Add Skill Group" : "Save Changes"}
              </span>
            </button>
          </div>
        </form>
      )}

      <StaggerGrid
        key={`${skillGroups.length}-${editMode}-${skillsCfg.columns}`}
        className={`grid gap-6 ${
          skillsCfg.columns === 2 || skillGroups.length === 2
            ? "md:grid-cols-2"
            : "lg:grid-cols-3"
        }`}
      >
        {skillGroups.map((group, index) => (
          <StaggerItem key={group.id}>
            <div className="glass-panel flex h-full flex-col rounded-3xl p-6 sm:p-7">
              {editMode && (
                <div className="mb-3 flex justify-end">
                  <InlineItemControls
                    index={index}
                    total={skillGroups.length}
                    disabled={busy}
                    onMoveUp={() => handleReorder(index, -1)}
                    onMoveDown={() => handleReorder(index, 1)}
                    onEdit={() => openEdit(group)}
                    onDelete={() => handleDelete(group.id)}
                  />
                </div>
              )}

              <div className="mb-6 border-b border-white/10 pb-4">
                <h3 className="text-lg font-bold text-white">
                  {group.category}
                </h3>
                <p className="mt-1 font-mono text-xs text-cyan-300/85">
                  {group.tagline}
                </p>
              </div>

              <div className="space-y-5">
                {group.items.map((skill, idx) => (
                  <div key={`${skill.name}-${idx}`}>
                    <div className="mb-2 flex items-center justify-between text-sm">
                      <span className="font-medium text-slate-200">
                        {skill.name}
                      </span>
                      {skillsCfg.showPercentages && (
                        <span className="font-mono text-xs text-slate-400">
                          {skill.level}%
                        </span>
                      )}
                    </div>
                    {skillsCfg.showProgressBars && (
                      <div className="h-2 overflow-hidden rounded-full bg-slate-800/90">
                        <motion.div
                          initial={{ width: 0 }}
                          whileInView={{ width: `${skill.level}%` }}
                          viewport={{ once: true, amount: 0.4 }}
                          transition={{
                            duration: 0.8,
                            delay: idx * 0.08,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-indigo-400 to-purple-400"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </StaggerItem>
        ))}
      </StaggerGrid>
    </SectionShell>
  );
}
