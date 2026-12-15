"use client";

import { useState, type FormEvent } from "react";
import {
  Award,
  BadgeCheck,
  Check,
  ExternalLink,
  Loader2,
  Plus,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { reorderRowsInSupabase } from "@/lib/supabase/mutations";
import { usePortfolioAdmin } from "@/components/admin/AdminContext";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { InlineItemControls } from "@/components/admin/InlineItemControls";
import { SectionHeadingEditor } from "@/components/admin/SectionHeadingEditor";
import type { PortfolioCertification } from "@/types/portfolio";
import {
  SectionHeader,
  SectionShell,
  StaggerGrid,
  StaggerItem,
} from "@/components/ui/MotionPrimitives";

export function CertificationsSection() {
  const { bundle, setBundle, editMode, notify } = usePortfolioAdmin();
  const certifications = bundle.certifications;
  const certsCfg = bundle.profile.siteConfig.sections.certifications;

  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    title: "",
    issuer: "",
    year: "2026",
    credentialId: "",
    skillsText: "",
    imageUrl: "",
    verifyUrl: "",
  });

  const openNew = () => {
    setForm({
      title: "",
      issuer: "",
      year: "2026",
      credentialId: "",
      skillsText: "",
      imageUrl: "",
      verifyUrl: "",
    });
    setEditingId("new");
  };

  const openEdit = (cert: PortfolioCertification) => {
    setForm({
      title: cert.title,
      issuer: cert.issuer,
      year: cert.year,
      credentialId: cert.credentialId,
      skillsText: cert.skills.join(", "),
      imageUrl: cert.imageUrl ?? "",
      verifyUrl: cert.verifyUrl,
    });
    setEditingId(cert.id);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);

    const skills = form.skillsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const supabase = createClient();

    if (editingId === "new") {
      const nextSort =
        certifications.length > 0
          ? Math.max(...certifications.map((c) => c.sortOrder)) + 1
          : 0;

      const { data, error } = await supabase
        .from("portfolio_certifications")
        .insert({
          title: form.title.trim(),
          issuer: form.issuer.trim(),
          year: form.year.trim(),
          credential_id: form.credentialId.trim(),
          skills,
          image_url: form.imageUrl.trim() || null,
          verify_url: form.verifyUrl.trim(),
          sort_order: nextSort,
        })
        .select("*")
        .single();

      setBusy(false);
      if (error || !data) {
        notify(`Error: ${error?.message ?? "Failed to create certification"}`);
        return;
      }

      const created: PortfolioCertification = {
        id: String(data.id),
        title: String(data.title),
        issuer: String(data.issuer),
        year: String(data.year),
        credentialId: String(data.credential_id),
        skills: Array.isArray(data.skills) ? data.skills.map(String) : [],
        imageUrl: data.image_url ? String(data.image_url) : null,
        verifyUrl: String(data.verify_url ?? ""),
        sortOrder: Number(data.sort_order ?? nextSort),
      };

      setBundle((prev) => ({
        ...prev,
        certifications: [...prev.certifications, created],
      }));
      setEditingId(null);
      notify("Certification added");
      return;
    }

    if (editingId) {
      const { error } = await supabase
        .from("portfolio_certifications")
        .update({
          title: form.title.trim(),
          issuer: form.issuer.trim(),
          year: form.year.trim(),
          credential_id: form.credentialId.trim(),
          skills,
          image_url: form.imageUrl.trim() || null,
          verify_url: form.verifyUrl.trim(),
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
        certifications: prev.certifications.map((c) =>
          c.id === editingId
            ? {
                ...c,
                title: form.title.trim(),
                issuer: form.issuer.trim(),
                year: form.year.trim(),
                credentialId: form.credentialId.trim(),
                skills,
                imageUrl: form.imageUrl.trim() || null,
                verifyUrl: form.verifyUrl.trim(),
              }
            : c
        ),
      }));
      setEditingId(null);
      notify("Certification updated");
    }
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("portfolio_certifications")
      .delete()
      .eq("id", id);
    setBusy(false);

    if (error) {
      notify(`Error: ${error.message}`);
      return;
    }

    setBundle((prev) => ({
      ...prev,
      certifications: prev.certifications.filter((c) => c.id !== id),
    }));
    if (editingId === id) setEditingId(null);
    notify("Certification deleted");
  };

  const handleReorder = async (index: number, direction: -1 | 1) => {
    setBusy(true);
    try {
      const reordered = await reorderRowsInSupabase(
        "portfolio_certifications",
        certifications,
        index,
        direction
      );
      setBundle((prev) => ({ ...prev, certifications: reordered }));
      notify("Certification order saved");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to reorder");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SectionShell id="certifications">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionHeader
          index="04"
          eyebrow={certsCfg.eyebrow}
          title={certsCfg.title}
          subtitle={certsCfg.subtitle}
        />

        {editMode && (
          <div className="mb-12 flex flex-wrap items-center gap-2">
            {!certsCfg.visible && (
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
              <span>Add Certification</span>
            </button>
          </div>
        )}
      </div>

      <SectionHeadingEditor
        sectionKey="certifications"
        sectionName="Certifications"
        renderExtraFields={(draft, setDraft) => (
          <>
            <div>
              <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                Verified Badge Prefix
              </label>
              <input
                type="text"
                value={draft.verifiedPrefix}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, verifiedPrefix: e.target.value }))
                }
                className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                Verify Link Label
              </label>
              <input
                type="text"
                value={draft.verifyLabel}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, verifyLabel: e.target.value }))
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
              {editingId === "new" ? "New Certification" : "Edit Certification"}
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
              label="Certificate / Badge Image (Optional)"
              value={form.imageUrl}
              folder="certifications"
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
              Issuer
            </label>
            <input
              type="text"
              required
              value={form.issuer}
              onChange={(e) =>
                setForm((f) => ({ ...f, issuer: e.target.value }))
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
              Credential ID
            </label>
            <input
              type="text"
              required
              value={form.credentialId}
              onChange={(e) =>
                setForm((f) => ({ ...f, credentialId: e.target.value }))
              }
              className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
              Skills (comma-separated)
            </label>
            <input
              type="text"
              value={form.skillsText}
              onChange={(e) =>
                setForm((f) => ({ ...f, skillsText: e.target.value }))
              }
              className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
              Verification URL
            </label>
            <input
              type="url"
              value={form.verifyUrl}
              onChange={(e) =>
                setForm((f) => ({ ...f, verifyUrl: e.target.value }))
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
                {editingId === "new" ? "Add Certification" : "Save Changes"}
              </span>
            </button>
          </div>
        </form>
      )}

      <StaggerGrid
        key={`${certifications.length}-${editMode}-${certsCfg.columns}`}
        className={`grid gap-5 ${
          certsCfg.columns === 3 ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-2"
        }`}
      >
        {certifications.map((cert, index) => (
          <StaggerItem key={cert.id}>
            <div className="glass-panel group flex h-full flex-col justify-between rounded-3xl p-6 transition-all hover:border-cyan-400/35">
              <div>
                {editMode && (
                  <div className="mb-3 flex justify-end">
                    <InlineItemControls
                      index={index}
                      total={certifications.length}
                      disabled={busy}
                      onMoveUp={() => handleReorder(index, -1)}
                      onMoveDown={() => handleReorder(index, 1)}
                      onEdit={() => openEdit(cert)}
                      onDelete={() => handleDelete(cert.id)}
                    />
                  </div>
                )}

                {cert.imageUrl && (
                  <div className="mb-4 overflow-hidden rounded-2xl border border-white/10 bg-slate-950/60">
                    <img
                      src={cert.imageUrl}
                      alt={cert.title}
                      className="h-36 w-full object-cover"
                    />
                  </div>
                )}

                <div className="mb-4 flex items-center justify-between gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-400/25 bg-cyan-400/10 text-cyan-300">
                    <Award className="h-5 w-5" />
                  </div>
                  <div className="flex items-center gap-2 font-mono text-xs text-emerald-300">
                    <BadgeCheck className="h-4 w-4" />
                    <span>
                      {certsCfg.verifiedPrefix || "Verified"} · {cert.year}
                    </span>
                  </div>
                </div>

                <h3 className="text-lg font-semibold text-white group-hover:text-cyan-200 sm:text-xl">
                  {cert.title}
                </h3>
                <p className="mt-1 text-sm text-slate-400">{cert.issuer}</p>

                <div className="mt-4 flex flex-wrap gap-2">
                  {cert.skills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-md border border-white/10 bg-slate-950/60 px-2.5 py-1 font-mono text-xs text-slate-300"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4 text-xs">
                <span className="font-mono text-slate-400">
                  ID: {cert.credentialId}
                </span>
                {cert.verifyUrl && (
                  <a
                    href={cert.verifyUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-cyan-300 transition-colors hover:text-cyan-200"
                  >
                    <span>{certsCfg.verifyLabel || "Verify"}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </div>
          </StaggerItem>
        ))}
      </StaggerGrid>
    </SectionShell>
  );
}
