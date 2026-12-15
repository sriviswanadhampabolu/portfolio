"use client";

import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import {
  ArrowDown,
  ArrowUpRight,
  Check,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Terminal,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import {
  AI_CARD_THEMES,
  generateAiCardArtworkFile,
  type AiCardThemeId,
} from "@/lib/aiCardGenerator";
import { createClient } from "@/lib/supabase/client";
import { saveSiteConfigToSupabase } from "@/lib/supabase/siteConfig";
import { uploadPortfolioImage } from "@/lib/supabase/storage";
import {
  profileToStudentIdCard,
  type ProfileHighlight,
  type SiteConfig,
} from "@/types/portfolio";
import type { IdCardFrontMode } from "@/types/student";
import { usePortfolioAdmin } from "@/components/admin/AdminContext";
import { IdCardFrontModal } from "@/components/admin/IdCardFrontModal";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { StudentIdCardClient } from "@/components/three/StudentIdCardClient";

export function HeroSection() {
  const { bundle, setBundle, editMode, notify } = usePortfolioAdmin();
  const { profile } = bundle;
  const heroCfg = profile.siteConfig.hero;

  const [editingHero, setEditingHero] = useState(false);
  const [frontModalOpen, setFrontModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [generatingAiCard, setGeneratingAiCard] =
    useState<AiCardThemeId | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    fullName: profile.fullName,
    monogram: profile.monogram,
    role: profile.role,
    availability: profile.availability,
    headline: profile.headline,
    subheadline: profile.subheadline,
    photoUrl: profile.photoUrl,
    university: profile.university,
    branch: profile.branch,
    cgpa: profile.cgpa,
    semester: profile.semester,
    rollNumber: profile.rollNumber,
    academicYear: profile.academicYear,
    siteUrl: profile.siteUrl,
    idCardSkillsText: profile.idCardSkills.join(", "),
    idCardFrontMode: profile.idCardFrontMode as IdCardFrontMode,
    idCardFrontImageUrl: profile.idCardFrontImageUrl ?? "",
    idCardFrontOverlay: profile.idCardFrontOverlay,
    highlights: profile.highlights as ProfileHighlight[],
    heroCfg: { ...heroCfg },
  });

  const openEditor = () => {
    setForm({
      fullName: profile.fullName,
      monogram: profile.monogram,
      role: profile.role,
      availability: profile.availability,
      headline: profile.headline,
      subheadline: profile.subheadline,
      photoUrl: profile.photoUrl,
      university: profile.university,
      branch: profile.branch,
      cgpa: profile.cgpa,
      semester: profile.semester,
      rollNumber: profile.rollNumber,
      academicYear: profile.academicYear,
      siteUrl: profile.siteUrl,
      idCardSkillsText: profile.idCardSkills.join(", "),
      idCardFrontMode: profile.idCardFrontMode,
      idCardFrontImageUrl: profile.idCardFrontImageUrl ?? "",
      idCardFrontOverlay: profile.idCardFrontOverlay,
      highlights: profile.highlights,
      heroCfg: { ...profile.siteConfig.hero },
    });
    setError(null);
    setEditingHero(true);
  };

  const handleGenerateAiFront = async (themeId: AiCardThemeId) => {
    setError(null);
    setGeneratingAiCard(themeId);
    try {
      const file = await generateAiCardArtworkFile(themeId, form.fullName);
      const publicUrl = await uploadPortfolioImage(file, "id-card");
      setForm((f) => ({
        ...f,
        idCardFrontMode: "custom_image",
        idCardFrontImageUrl: publicUrl,
      }));
      notify("AI-styled card artwork generated! Click Save to apply.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to generate AI card artwork."
      );
    } finally {
      setGeneratingAiCard(null);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const parsedCgpa = Number(form.cgpa);
    if (Number.isNaN(parsedCgpa) || parsedCgpa < 0 || parsedCgpa > 10) {
      setError("CGPA must be a number between 0 and 10.");
      setSaving(false);
      return;
    }

    const idCardSkills = form.idCardSkillsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const formattedCgpa = parsedCgpa.toFixed(2);
    const updatedHighlights = form.highlights
      .filter((h) => h.label.trim() || h.value.trim())
      .map((h) =>
        h.label.toLowerCase().includes("cgpa")
          ? { ...h, value: formattedCgpa }
          : h
      );

    const nextSiteConfig: SiteConfig = {
      ...profile.siteConfig,
      hero: form.heroCfg,
    };

    const supabase = createClient();
    const { data, error: updateError } = await supabase
      .from("portfolio_profile")
      .update({
        full_name: form.fullName.trim(),
        monogram: form.monogram.trim().slice(0, 3),
        role: form.role.trim(),
        availability: form.availability.trim(),
        headline: form.headline.trim(),
        subheadline: form.subheadline.trim(),
        photo_url: form.photoUrl.trim(),
        university: form.university.trim(),
        branch: form.branch.trim(),
        cgpa: parsedCgpa,
        semester: form.semester.trim(),
        roll_number: form.rollNumber.trim(),
        academic_year: form.academicYear.trim(),
        site_url: form.siteUrl.trim(),
        id_card_skills: idCardSkills,
        id_card_front_mode: form.idCardFrontMode,
        id_card_front_image_url: form.idCardFrontImageUrl.trim() || null,
        id_card_front_overlay: form.idCardFrontOverlay,
        highlights: updatedHighlights,
        updated_at: new Date().toISOString(),
      })
      .eq("id", profile.id)
      .select("*")
      .single();

    if (updateError || !data) {
      setSaving(false);
      const msg = updateError?.message ?? "Unable to save profile.";
      if (msg.includes("id_card_front_")) {
        setError(
          "Please run supabase/phase6_id_card_front.sql in your Supabase SQL Editor first to add the custom ID card front columns."
        );
      } else {
        setError(msg);
      }
      return;
    }

    const cfgRes = await saveSiteConfigToSupabase(profile.id, nextSiteConfig);
    setSaving(false);

    setBundle((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        fullName: form.fullName.trim(),
        monogram: form.monogram.trim().slice(0, 3),
        role: form.role.trim(),
        availability: form.availability.trim(),
        headline: form.headline.trim(),
        subheadline: form.subheadline.trim(),
        photoUrl: form.photoUrl.trim(),
        university: form.university.trim(),
        branch: form.branch.trim(),
        cgpa: formattedCgpa,
        semester: form.semester.trim(),
        rollNumber: form.rollNumber.trim(),
        academicYear: form.academicYear.trim(),
        siteUrl: form.siteUrl.trim(),
        idCardSkills,
        idCardFrontMode: form.idCardFrontMode,
        idCardFrontImageUrl: form.idCardFrontImageUrl.trim() || null,
        idCardFrontOverlay: form.idCardFrontOverlay,
        highlights: updatedHighlights,
        siteConfig: cfgRes.ok ? nextSiteConfig : prev.profile.siteConfig,
        updatedAt: String(data.updated_at ?? new Date().toISOString()),
      },
    }));

    if (!cfgRes.ok) {
      setError(cfgRes.error ?? "Profile saved, but Hero customization failed.");
      notify(cfgRes.error ?? "Run phase7 SQL for Hero layout customization");
      return;
    }

    setEditingHero(false);
    notify("Profile, Hero & 3D ID Card updated in Supabase");
  };

  return (
    <section
      id="hero"
      className="relative flex min-h-screen items-center px-4 pt-24 pb-20 sm:px-6 lg:px-8"
    >
      <div className="mx-auto w-full max-w-6xl">
        {editMode && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-400/35 bg-cyan-950/35 px-4 py-3 backdrop-blur-md">
            <span className="font-mono text-xs text-cyan-200">
              ADMIN EDIT MODE · Profile, CGPA & 3D ID Card
            </span>
            {!editingHero ? (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setFrontModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/50 bg-indigo-400/20 px-3.5 py-1.5 font-mono text-xs font-semibold text-indigo-100 transition-colors hover:bg-indigo-400/30"
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>Change Full Front of ID Card</span>
                </button>
                <button
                  type="button"
                  onClick={openEditor}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-3.5 py-1.5 font-mono text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-300"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Edit Profile / CGPA / ID Card</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setEditingHero(false)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-3 py-1.5 font-mono text-xs text-slate-300 hover:bg-white/10"
              >
                <X className="h-3.5 w-3.5" />
                <span>Cancel</span>
              </button>
            )}
          </div>
        )}

        {editMode && editingHero && (
          <form
            onSubmit={handleSave}
            className="glass-panel mb-10 grid gap-4 rounded-3xl border border-cyan-400/35 p-6 sm:grid-cols-2"
          >
            <div className="sm:col-span-2">
              <ImageUploadField
                label="Student ID Portrait Photo"
                value={form.photoUrl}
                folder="profile"
                allowClear={false}
                onChange={(url) => setForm((f) => ({ ...f, photoUrl: url }))}
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                Full Name
              </label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) =>
                  setForm((f) => ({ ...f, fullName: e.target.value }))
                }
                className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                  Monogram
                </label>
                <input
                  type="text"
                  required
                  maxLength={3}
                  value={form.monogram}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, monogram: e.target.value }))
                  }
                  className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
                />
              </div>
              <div className="col-span-2">
                <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                  Current CGPA
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="10"
                  required
                  value={form.cgpa}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, cgpa: e.target.value }))
                  }
                  className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-cyan-300 focus:border-cyan-400/60 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                Role
              </label>
              <input
                type="text"
                required
                value={form.role}
                onChange={(e) =>
                  setForm((f) => ({ ...f, role: e.target.value }))
                }
                className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                Availability Banner
              </label>
              <input
                type="text"
                required
                value={form.availability}
                onChange={(e) =>
                  setForm((f) => ({ ...f, availability: e.target.value }))
                }
                className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                Hero Headline
              </label>
              <input
                type="text"
                required
                value={form.headline}
                onChange={(e) =>
                  setForm((f) => ({ ...f, headline: e.target.value }))
                }
                className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                Hero Subheadline
              </label>
              <textarea
                rows={2}
                required
                value={form.subheadline}
                onChange={(e) =>
                  setForm((f) => ({ ...f, subheadline: e.target.value }))
                }
                className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                University
              </label>
              <input
                type="text"
                required
                value={form.university}
                onChange={(e) =>
                  setForm((f) => ({ ...f, university: e.target.value }))
                }
                className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                Branch
              </label>
              <input
                type="text"
                required
                value={form.branch}
                onChange={(e) =>
                  setForm((f) => ({ ...f, branch: e.target.value }))
                }
                className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-3 sm:col-span-2">
              <div>
                <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                  Semester
                </label>
                <input
                  type="text"
                  required
                  value={form.semester}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, semester: e.target.value }))
                  }
                  className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                  Roll Number
                </label>
                <input
                  type="text"
                  required
                  value={form.rollNumber}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, rollNumber: e.target.value }))
                  }
                  className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                  Batch
                </label>
                <input
                  type="text"
                  required
                  value={form.academicYear}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, academicYear: e.target.value }))
                  }
                  className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                QR Code Site URL
              </label>
              <input
                type="url"
                required
                value={form.siteUrl}
                onChange={(e) =>
                  setForm((f) => ({ ...f, siteUrl: e.target.value }))
                }
                className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                3D Card Skill Badges (comma-separated)
              </label>
              <input
                type="text"
                required
                value={form.idCardSkillsText}
                onChange={(e) =>
                  setForm((f) => ({ ...f, idCardSkillsText: e.target.value }))
                }
                className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
              />
            </div>

            {/* Hero Layout, Buttons & Metrics Customization */}
            <div className="space-y-4 rounded-2xl border border-cyan-400/25 bg-slate-950/55 p-4 sm:col-span-2">
              <p className="font-mono text-xs font-semibold text-cyan-300 uppercase">
                Hero Buttons, Layout & Telemetry Stats
              </p>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-mono text-[10px] text-slate-400 uppercase">
                    Navbar Label
                  </label>
                  <input
                    type="text"
                    value={form.heroCfg.navLabel}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        heroCfg: { ...f.heroCfg, navLabel: e.target.value },
                      }))
                    }
                    className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-1.5 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] text-slate-400 uppercase">
                    Headline Style
                  </label>
                  <select
                    value={form.heroCfg.headlineStyle}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        heroCfg: {
                          ...f.heroCfg,
                          headlineStyle: e.target.value as "gradient" | "solid",
                        },
                      }))
                    }
                    className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-1.5 text-xs text-white"
                  >
                    <option value="gradient">Gradient Glow</option>
                    <option value="solid">Crisp White</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] text-slate-400 uppercase">
                    Scroll Indicator Text
                  </label>
                  <input
                    type="text"
                    value={form.heroCfg.scrollLabel}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        heroCfg: { ...f.heroCfg, scrollLabel: e.target.value },
                      }))
                    }
                    className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-1.5 text-xs text-white"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={form.heroCfg.primaryCtaLabel}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        heroCfg: {
                          ...f.heroCfg,
                          primaryCtaLabel: e.target.value,
                        },
                      }))
                    }
                    placeholder="Primary CTA Label"
                    className="rounded-xl border border-white/10 bg-slate-900 px-3 py-1.5 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={form.heroCfg.primaryCtaHref}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        heroCfg: {
                          ...f.heroCfg,
                          primaryCtaHref: e.target.value,
                        },
                      }))
                    }
                    placeholder="#projects"
                    className="rounded-xl border border-white/10 bg-slate-900 px-3 py-1.5 font-mono text-xs text-cyan-200"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={form.heroCfg.secondaryCtaLabel}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        heroCfg: {
                          ...f.heroCfg,
                          secondaryCtaLabel: e.target.value,
                        },
                      }))
                    }
                    placeholder="Secondary CTA Label"
                    className="rounded-xl border border-white/10 bg-slate-900 px-3 py-1.5 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={form.heroCfg.secondaryCtaHref}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        heroCfg: {
                          ...f.heroCfg,
                          secondaryCtaHref: e.target.value,
                        },
                      }))
                    }
                    placeholder="#contact"
                    className="rounded-xl border border-white/10 bg-slate-900 px-3 py-1.5 font-mono text-xs text-cyan-200"
                  />
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-3">
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-xs text-slate-200">
                  <input
                    type="checkbox"
                    checked={form.heroCfg.showTelemetryStrip}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        heroCfg: {
                          ...f.heroCfg,
                          showTelemetryStrip: e.target.checked,
                        },
                      }))
                    }
                    className="accent-cyan-400"
                  />
                  <span>Show Metrics Strip</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-xs text-slate-200">
                  <input
                    type="checkbox"
                    checked={form.heroCfg.showIdCard}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        heroCfg: {
                          ...f.heroCfg,
                          showIdCard: e.target.checked,
                        },
                      }))
                    }
                    className="accent-cyan-400"
                  />
                  <span>Show 3D ID Card</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-xs text-slate-200">
                  <input
                    type="checkbox"
                    checked={form.heroCfg.showScrollIndicator}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        heroCfg: {
                          ...f.heroCfg,
                          showScrollIndicator: e.target.checked,
                        },
                      }))
                    }
                    className="accent-cyan-400"
                  />
                  <span>Show Scroll Hint</span>
                </label>
              </div>

              <div className="space-y-2 border-t border-white/10 pt-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-slate-300 uppercase">
                    Telemetry Cards
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((f) => ({
                        ...f,
                        highlights: [
                          ...f.highlights,
                          { label: "New Stat", value: "100%" },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-400/10 px-2.5 py-1 font-mono text-[11px] text-cyan-200"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Add Stat</span>
                  </button>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {form.highlights.map((item, idx) => (
                    <div
                      key={idx}
                      className="space-y-1.5 rounded-xl border border-white/10 bg-slate-900/70 p-2.5"
                    >
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() =>
                            setForm((f) => ({
                              ...f,
                              highlights: f.highlights.filter(
                                (_, i) => i !== idx
                              ),
                            }))
                          }
                          className="text-rose-400 hover:text-rose-300"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                      <input
                        type="text"
                        value={item.value}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            highlights: f.highlights.map((h, i) =>
                              i === idx ? { ...h, value: e.target.value } : h
                            ),
                          }))
                        }
                        placeholder="Value"
                        className="w-full rounded-lg border border-white/10 bg-slate-950 px-2 py-1 font-mono text-xs text-cyan-300"
                      />
                      <input
                        type="text"
                        value={item.label}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            highlights: f.highlights.map((h, i) =>
                              i === idx ? { ...h, label: e.target.value } : h
                            ),
                          }))
                        }
                        placeholder="Label"
                        className="w-full rounded-lg border border-white/10 bg-slate-950 px-2 py-1 text-xs text-white"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 3D ID Card Front Customization */}
            <div className="space-y-4 rounded-2xl border border-indigo-400/30 bg-slate-950/60 p-4 sm:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-xs font-semibold text-cyan-300 uppercase">
                    3D ID Card Front Appearance
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Use the standard database card or replace the front with any
                    custom wish image or AI-made ID card artwork.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setForm((f) => ({ ...f, idCardFrontMode: "default" }))
                    }
                    className={`rounded-xl px-3 py-1.5 font-mono text-xs transition-colors ${
                      form.idCardFrontMode === "default"
                        ? "bg-cyan-400 font-semibold text-slate-950"
                        : "border border-white/15 text-slate-300 hover:bg-white/5"
                    }`}
                  >
                    Data Card
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((f) => ({
                        ...f,
                        idCardFrontMode: "custom_image",
                      }))
                    }
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-mono text-xs transition-colors ${
                      form.idCardFrontMode === "custom_image"
                        ? "bg-gradient-to-r from-cyan-400 to-indigo-400 font-semibold text-slate-950"
                        : "border border-white/15 text-slate-300 hover:bg-white/5"
                    }`}
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    <span>Custom / AI Card</span>
                  </button>
                </div>
              </div>

              {form.idCardFrontMode === "custom_image" && (
                <div className="space-y-4 border-t border-white/10 pt-4">
                  <ImageUploadField
                    label="Upload Wish Image or AI-Made ID Card Front"
                    value={form.idCardFrontImageUrl}
                    folder="id-card"
                    onChange={(url) =>
                      setForm((f) => ({ ...f, idCardFrontImageUrl: url }))
                    }
                  />

                  <div>
                    <p className="mb-2 flex items-center gap-1.5 font-mono text-[11px] text-indigo-300 uppercase">
                      <Wand2 className="h-3.5 w-3.5" />
                      <span>Or Generate AI-Styled Card Artwork (1-Click)</span>
                    </p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {AI_CARD_THEMES.map((theme) => {
                        const busy = generatingAiCard === theme.id;
                        return (
                          <button
                            key={theme.id}
                            type="button"
                            disabled={generatingAiCard !== null}
                            onClick={() => handleGenerateAiFront(theme.id)}
                            className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-slate-900/80 px-3 py-2 font-mono text-[11px] text-slate-200 transition-colors hover:border-cyan-400/50 hover:text-cyan-200 disabled:opacity-50"
                          >
                            {busy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />
                            ) : (
                              <span
                                className="h-2.5 w-2.5 rounded-full"
                                style={{
                                  background: `linear-gradient(135deg, ${theme.colors[1]}, ${theme.colors[2]})`,
                                }}
                              />
                            )}
                            <span>{theme.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-white/10 bg-slate-900/60 px-3.5 py-2.5 text-xs text-slate-200">
                    <input
                      type="checkbox"
                      checked={form.idCardFrontOverlay}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          idCardFrontOverlay: e.target.checked,
                        }))
                      }
                      className="accent-cyan-400"
                    />
                    <span>
                      Overlay student details (University, Name, CGPA, Roll No,
                      Skills) on top of this image
                    </span>
                  </label>
                </div>
              )}
            </div>

            {error && (
              <p className="text-xs text-rose-400 sm:col-span-2">{error}</p>
            )}

            <div className="flex justify-end gap-2 sm:col-span-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 px-5 py-2.5 text-xs font-semibold text-slate-950 disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Check className="h-4 w-4" />
                )}
                <span>Save Profile & Sync 3D Card</span>
              </button>
            </div>
          </form>
        )}

        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-8">
          <div className={heroCfg.showIdCard ? "lg:col-span-7" : "lg:col-span-12"}>
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="mb-6 inline-flex items-center gap-2.5 rounded-full border border-cyan-400/25 bg-slate-900/70 px-4 py-1.5 text-xs font-medium text-cyan-200 backdrop-blur-md"
            >
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-cyan-400" />
              </span>
              <span>{profile.availability}</span>
            </motion.div>

            <motion.p
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.55,
                delay: 0.06,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="mb-3 flex items-center gap-2 font-mono text-xs tracking-[0.22em] text-indigo-300 uppercase sm:text-sm"
            >
              <Terminal className="h-3.5 w-3.5 text-cyan-400" />
              <span>
                {profile.fullName} — {profile.role}
              </span>
            </motion.p>

            <motion.h1
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.65,
                delay: 0.12,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="text-4xl leading-[1.08] font-bold tracking-tight text-white sm:text-5xl xl:text-6xl"
            >
              <span
                className={
                  heroCfg.headlineStyle === "gradient"
                    ? "text-gradient"
                    : "text-white"
                }
              >
                {profile.headline}
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.65,
                delay: 0.2,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="mt-6 max-w-2xl text-base leading-relaxed text-slate-300/90 sm:text-lg"
            >
              {profile.subheadline}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.65,
                delay: 0.28,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="mt-8 flex flex-wrap items-center gap-4"
            >
              {heroCfg.primaryCtaLabel && (
                <a
                  href={heroCfg.primaryCtaHref || "#projects"}
                  className="group inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-cyan-400 to-indigo-500 px-6 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-cyan-500/20 transition-all hover:scale-[1.02] hover:shadow-cyan-400/35"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>{heroCfg.primaryCtaLabel}</span>
                  <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </a>
              )}

              {heroCfg.secondaryCtaLabel && (
                <a
                  href={heroCfg.secondaryCtaHref || "#contact"}
                  className="inline-flex items-center gap-2 rounded-full border border-slate-700/80 bg-slate-900/60 px-6 py-3 text-sm font-semibold text-slate-100 backdrop-blur-md transition-all hover:border-cyan-400/50 hover:bg-slate-800/70"
                >
                  <span>{heroCfg.secondaryCtaLabel}</span>
                </a>
              )}
            </motion.div>

            {/* Compact telemetry metrics strip */}
            {heroCfg.showTelemetryStrip && (
              <motion.div
                initial={{ opacity: 0, y: 22 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.65,
                  delay: 0.36,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4"
              >
                {profile.highlights.map((item, idx) => (
                  <div
                    key={`${item.label}-${idx}`}
                    className="glass-panel rounded-2xl px-4 py-3"
                  >
                    <div className="font-mono text-2xl font-bold text-cyan-300">
                      {item.value}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-400">
                      {item.label}
                    </div>
                  </div>
                ))}
              </motion.div>
            )}
          </div>

          {/* Interactive 3D Student ID Card (Live from Supabase) */}
          {heroCfg.showIdCard && (
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{
                duration: 0.7,
                delay: 0.22,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="lg:col-span-5"
            >
              <StudentIdCardClient student={profileToStudentIdCard(profile)} />
              {editMode && (
                <div className="mt-3 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setFrontModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/45 bg-indigo-400/15 px-4 py-1.5 font-mono text-[11px] font-semibold text-indigo-100 transition-colors hover:bg-indigo-400/25"
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    <span>Change Full Front of ID Card</span>
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </div>
      </div>

      <IdCardFrontModal
        open={frontModalOpen}
        onClose={() => setFrontModalOpen(false)}
      />

      {/* Scroll indicator */}
      {heroCfg.showScrollIndicator && (
        <motion.a
          href="#about"
          aria-label="Scroll to About section"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8, duration: 0.6 }}
          className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-1.5 font-mono text-xs tracking-widest text-slate-400 uppercase transition-colors hover:text-cyan-300 sm:flex"
        >
          <span>{heroCfg.scrollLabel || "Scroll"}</span>
          <motion.span
            animate={{ y: [0, 5, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
          >
            <ArrowDown className="h-4 w-4 text-cyan-400" />
          </motion.span>
        </motion.a>
      )}
    </section>
  );
}
