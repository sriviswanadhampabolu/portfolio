"use client";

import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  Check,
  Code2,
  Loader2,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { reorderRowsInSupabase } from "@/lib/supabase/mutations";
import { usePortfolioAdmin } from "@/components/admin/AdminContext";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { InlineItemControls } from "@/components/admin/InlineItemControls";
import { SectionHeadingEditor } from "@/components/admin/SectionHeadingEditor";
import type { PortfolioProject } from "@/types/portfolio";
import {
  SectionHeader,
  SectionShell,
  StaggerGrid,
  StaggerItem,
} from "@/components/ui/MotionPrimitives";

const ACCENT_OPTIONS = [
  { label: "Cyan → Indigo", value: "from-cyan-400/20 to-indigo-500/20" },
  { label: "Indigo → Violet", value: "from-indigo-500/20 to-violet-500/20" },
  { label: "Emerald → Cyan", value: "from-emerald-400/20 to-cyan-500/20" },
  { label: "Violet → Fuchsia", value: "from-violet-500/20 to-fuchsia-500/20" },
];

export function ProjectsSection() {
  const { bundle, setBundle, editMode, notify } = usePortfolioAdmin();
  const projects = bundle.projects;
  const projectsCfg = bundle.profile.siteConfig.sections.projects;

  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    title: "",
    category: "3D & WebGL",
    summary: "",
    impact: "",
    techText: "",
    imageUrl: "",
    liveUrl: "",
    repoUrl: "",
    accent: ACCENT_OPTIONS[0].value,
  });

  const categories = [
    "All",
    ...Array.from(new Set(projects.map((p) => p.category))).filter(Boolean),
  ];

  const activeCategory = categories.includes(selectedCategory)
    ? selectedCategory
    : "All";

  const filteredProjects =
    editMode || activeCategory === "All"
      ? projects
      : projects.filter((project) => project.category === activeCategory);

  const openNew = () => {
    setForm({
      title: "",
      category: "3D & WebGL",
      summary: "",
      impact: "",
      techText: "Next.js, Three.js, TypeScript",
      imageUrl: "",
      liveUrl: "",
      repoUrl: "",
      accent: ACCENT_OPTIONS[0].value,
    });
    setEditingId("new");
  };

  const openEdit = (project: PortfolioProject) => {
    setForm({
      title: project.title,
      category: project.category,
      summary: project.summary,
      impact: project.impact,
      techText: project.tech.join(", "),
      imageUrl: project.imageUrl ?? "",
      liveUrl: project.liveUrl,
      repoUrl: project.repoUrl,
      accent: project.accent || ACCENT_OPTIONS[0].value,
    });
    setEditingId(project.id);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);

    const tech = form.techText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const supabase = createClient();

    if (editingId === "new") {
      const nextSort =
        projects.length > 0
          ? Math.max(...projects.map((p) => p.sortOrder)) + 1
          : 0;

      const { data, error } = await supabase
        .from("portfolio_projects")
        .insert({
          title: form.title.trim(),
          category: form.category.trim(),
          summary: form.summary.trim(),
          impact: form.impact.trim(),
          tech,
          image_url: form.imageUrl.trim() || null,
          live_url: form.liveUrl.trim(),
          repo_url: form.repoUrl.trim(),
          accent: form.accent,
          sort_order: nextSort,
        })
        .select("*")
        .single();

      setBusy(false);
      if (error || !data) {
        notify(`Error: ${error?.message ?? "Failed to create project"}`);
        return;
      }

      const created: PortfolioProject = {
        id: String(data.id),
        title: String(data.title),
        category: String(data.category),
        summary: String(data.summary),
        impact: String(data.impact),
        tech: Array.isArray(data.tech) ? data.tech.map(String) : [],
        imageUrl: data.image_url ? String(data.image_url) : null,
        liveUrl: String(data.live_url ?? ""),
        repoUrl: String(data.repo_url ?? ""),
        accent: String(data.accent ?? ACCENT_OPTIONS[0].value),
        sortOrder: Number(data.sort_order ?? nextSort),
      };

      setBundle((prev) => ({
        ...prev,
        projects: [...prev.projects, created],
      }));
      setEditingId(null);
      notify("Project added");
      return;
    }

    if (editingId) {
      const { error } = await supabase
        .from("portfolio_projects")
        .update({
          title: form.title.trim(),
          category: form.category.trim(),
          summary: form.summary.trim(),
          impact: form.impact.trim(),
          tech,
          image_url: form.imageUrl.trim() || null,
          live_url: form.liveUrl.trim(),
          repo_url: form.repoUrl.trim(),
          accent: form.accent,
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
        projects: prev.projects.map((p) =>
          p.id === editingId
            ? {
                ...p,
                title: form.title.trim(),
                category: form.category.trim(),
                summary: form.summary.trim(),
                impact: form.impact.trim(),
                tech,
                imageUrl: form.imageUrl.trim() || null,
                liveUrl: form.liveUrl.trim(),
                repoUrl: form.repoUrl.trim(),
                accent: form.accent,
              }
            : p
        ),
      }));
      setEditingId(null);
      notify("Project updated");
    }
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("portfolio_projects")
      .delete()
      .eq("id", id);
    setBusy(false);

    if (error) {
      notify(`Error: ${error.message}`);
      return;
    }

    setBundle((prev) => ({
      ...prev,
      projects: prev.projects.filter((p) => p.id !== id),
    }));
    if (editingId === id) setEditingId(null);
    notify("Project deleted");
  };

  const handleReorder = async (index: number, direction: -1 | 1) => {
    setBusy(true);
    try {
      const reordered = await reorderRowsInSupabase(
        "portfolio_projects",
        projects,
        index,
        direction
      );
      setBundle((prev) => ({ ...prev, projects: reordered }));
      notify("Project order saved");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to reorder");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SectionShell id="projects">
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <SectionHeader
          index="03"
          eyebrow={projectsCfg.eyebrow}
          title={projectsCfg.title}
          subtitle={projectsCfg.subtitle}
        />

        <div className="mb-12 flex flex-wrap items-center gap-2">
          {!editMode &&
            projectsCfg.showCategoryFilter &&
            categories.map((category) => {
              const active = activeCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`relative rounded-full px-4 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
                    active
                      ? "text-slate-950"
                      : "border border-slate-700/80 bg-slate-900/55 text-slate-300 hover:border-cyan-400/40 hover:text-white"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="project-filter-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      className="absolute inset-0 rounded-full bg-gradient-to-r from-cyan-400 to-indigo-400"
                    />
                  )}
                  <span className="relative z-10">{category}</span>
                </button>
              );
            })}

          {editMode && (
            <>
              {!projectsCfg.visible && (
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
                <span>Add Project</span>
              </button>
            </>
          )}
        </div>
      </div>

      <SectionHeadingEditor
        sectionKey="projects"
        sectionName="Projects"
        renderExtraFields={(draft, setDraft) => (
          <>
            <div>
              <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                Live Button Label
              </label>
              <input
                type="text"
                value={draft.liveLabel}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, liveLabel: e.target.value }))
                }
                className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                Source Button Label
              </label>
              <input
                type="text"
                value={draft.repoLabel}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, repoLabel: e.target.value }))
                }
                className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white"
              />
            </div>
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
            <label className="flex cursor-pointer items-center gap-2.5 self-end rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5 text-xs text-slate-200">
              <input
                type="checkbox"
                checked={draft.showCategoryFilter}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    showCategoryFilter: e.target.checked,
                  }))
                }
                className="accent-cyan-400"
              />
              <span>Show Category Filter Pills</span>
            </label>
          </>
        )}
      />

      {editMode && editingId !== null && (
        <form
          onSubmit={handleSave}
          className="glass-panel mb-8 grid gap-4 rounded-3xl border border-cyan-400/35 p-6 sm:grid-cols-2"
        >
          <div className="flex items-center justify-between sm:col-span-2">
            <h3 className="font-mono text-xs tracking-wider text-cyan-300 uppercase">
              {editingId === "new" ? "New Project" : "Edit Project"}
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
              label="Project Preview Image (Optional)"
              value={form.imageUrl}
              folder="projects"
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
              Category
            </label>
            <input
              type="text"
              required
              value={form.category}
              onChange={(e) =>
                setForm((f) => ({ ...f, category: e.target.value }))
              }
              className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
              Impact Highlight
            </label>
            <input
              type="text"
              required
              value={form.impact}
              onChange={(e) =>
                setForm((f) => ({ ...f, impact: e.target.value }))
              }
              className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
              Glow Accent
            </label>
            <select
              value={form.accent}
              onChange={(e) =>
                setForm((f) => ({ ...f, accent: e.target.value }))
              }
              className="w-full rounded-xl border border-white/10 bg-slate-950/90 px-3.5 py-2 text-sm text-white"
            >
              {ACCENT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
              Summary
            </label>
            <textarea
              rows={3}
              required
              value={form.summary}
              onChange={(e) =>
                setForm((f) => ({ ...f, summary: e.target.value }))
              }
              className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
              Tech Stack (comma-separated)
            </label>
            <input
              type="text"
              value={form.techText}
              onChange={(e) =>
                setForm((f) => ({ ...f, techText: e.target.value }))
              }
              className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
              Live URL
            </label>
            <input
              type="url"
              value={form.liveUrl}
              onChange={(e) =>
                setForm((f) => ({ ...f, liveUrl: e.target.value }))
              }
              className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
              Repo URL
            </label>
            <input
              type="url"
              value={form.repoUrl}
              onChange={(e) =>
                setForm((f) => ({ ...f, repoUrl: e.target.value }))
              }
              className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white"
            />
          </div>

          <div className="flex justify-end gap-2 sm:col-span-2">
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
                {editingId === "new" ? "Create Project" : "Save Changes"}
              </span>
            </button>
          </div>
        </form>
      )}

      <StaggerGrid
        key={`${activeCategory}-${projects.length}-${editMode}-${projectsCfg.columns}`}
        className={`grid gap-6 ${
          projectsCfg.columns === 3 ? "md:grid-cols-2 lg:grid-cols-3" : "md:grid-cols-2"
        }`}
      >
        {filteredProjects.map((project, index) => (
          <StaggerItem key={project.id}>
            <article className="glass-panel group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl p-6 transition-all duration-300 hover:-translate-y-1 hover:border-cyan-400/40 sm:p-7">
              <div
                className={`pointer-events-none absolute -top-24 -right-24 h-48 w-48 rounded-full bg-gradient-to-br ${project.accent} opacity-60 blur-3xl transition-opacity group-hover:opacity-100`}
              />

              <div>
                {editMode && (
                  <div className="mb-4 flex justify-end">
                    <InlineItemControls
                      index={index}
                      total={filteredProjects.length}
                      disabled={busy}
                      onMoveUp={() => handleReorder(index, -1)}
                      onMoveDown={() => handleReorder(index, 1)}
                      onEdit={() => openEdit(project)}
                      onDelete={() => handleDelete(project.id)}
                    />
                  </div>
                )}

                {project.imageUrl && (
                  <div className="mb-5 overflow-hidden rounded-2xl border border-white/10 bg-slate-950/60">
                    <img
                      src={project.imageUrl}
                      alt={project.title}
                      className="h-44 w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </div>
                )}

                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <span className="rounded-full border border-indigo-400/30 bg-indigo-400/10 px-3 py-1 font-mono text-xs text-indigo-200">
                    {project.category}
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs text-cyan-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    {project.impact}
                  </span>
                </div>

                <h3 className="text-xl font-bold text-white transition-colors group-hover:text-cyan-200 sm:text-2xl">
                  {project.title}
                </h3>

                <p className="mt-3 text-sm leading-relaxed text-slate-300/90 sm:text-base">
                  {project.summary}
                </p>

                <div className="mt-5 flex flex-wrap gap-2">
                  {project.tech.map((item) => (
                    <span
                      key={item}
                      className="rounded-md border border-white/10 bg-slate-950/60 px-2.5 py-1 font-mono text-xs text-slate-300"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-7 flex items-center gap-4 border-t border-white/10 pt-4">
                {project.liveUrl && (
                  <a
                    href={project.liveUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-cyan-300 transition-colors hover:text-cyan-200"
                  >
                    <span>{projectsCfg.liveLabel || "Live Preview"}</span>
                    <ArrowUpRight className="h-4 w-4" />
                  </a>
                )}
                {project.repoUrl && (
                  <a
                    href={project.repoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 transition-colors hover:text-white"
                  >
                    <Code2 className="h-4 w-4" />
                    <span>{projectsCfg.repoLabel || "Source"}</span>
                  </a>
                )}
              </div>
            </article>
          </StaggerItem>
        ))}
      </StaggerGrid>
    </SectionShell>
  );
}
