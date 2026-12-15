"use client";

import { useState, type FormEvent } from "react";
import {
  Check,
  Copy,
  Loader2,
  Mail,
  MapPin,
  Plus,
  Send,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { reorderRowsInSupabase } from "@/lib/supabase/mutations";
import { usePortfolioAdmin } from "@/components/admin/AdminContext";
import { InlineItemControls } from "@/components/admin/InlineItemControls";
import { SectionHeadingEditor } from "@/components/admin/SectionHeadingEditor";
import type { PortfolioSocialLink } from "@/types/portfolio";
import { SectionHeader, SectionShell } from "@/components/ui/MotionPrimitives";

export function ContactSection() {
  const { bundle, setBundle, editMode, notify } = usePortfolioAdmin();
  const { profile, socialLinks } = bundle;
  const contactCfg = profile.siteConfig.sections.contact;

  const [copied, setCopied] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  // Social link inline CRUD state
  const [editingSocialId, setEditingSocialId] = useState<string | "new" | null>(
    null
  );
  const [socialBusy, setSocialBusy] = useState(false);
  const [socialForm, setSocialForm] = useState({
    label: "",
    handle: "",
    href: "",
  });

  // Contact email/timezone/location inline edit
  const [editingContactInfo, setEditingContactInfo] = useState(false);
  const [contactEmail, setContactEmail] = useState(profile.email);
  const [contactLocation, setContactLocation] = useState(profile.location);
  const [contactTimezone, setContactTimezone] = useState(profile.timezone);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSubmitted(true);
    setName("");
    setEmail("");
    setMessage("");
  };

  const handleSaveContactInfo = async (e: FormEvent) => {
    e.preventDefault();
    setSocialBusy(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("portfolio_profile")
      .update({
        email: contactEmail.trim(),
        location: contactLocation.trim(),
        timezone: contactTimezone.trim(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", profile.id);
    setSocialBusy(false);

    if (error) {
      notify(`Error: ${error.message}`);
      return;
    }

    setBundle((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        email: contactEmail.trim(),
        location: contactLocation.trim(),
        timezone: contactTimezone.trim(),
      },
    }));
    setEditingContactInfo(false);
    notify("Contact info updated");
  };

  const openNewSocial = () => {
    setSocialForm({ label: "", handle: "", href: "https://" });
    setEditingSocialId("new");
  };

  const openEditSocial = (social: PortfolioSocialLink) => {
    setSocialForm({
      label: social.label,
      handle: social.handle,
      href: social.href,
    });
    setEditingSocialId(social.id);
  };

  const handleSaveSocial = async (e: FormEvent) => {
    e.preventDefault();
    setSocialBusy(true);
    const supabase = createClient();

    if (editingSocialId === "new") {
      const nextSort =
        socialLinks.length > 0
          ? Math.max(...socialLinks.map((s) => s.sortOrder)) + 1
          : 0;
      const { data, error } = await supabase
        .from("portfolio_social_links")
        .insert({
          label: socialForm.label.trim(),
          handle: socialForm.handle.trim(),
          href: socialForm.href.trim(),
          sort_order: nextSort,
        })
        .select("*")
        .single();

      setSocialBusy(false);
      if (error || !data) {
        notify(`Error: ${error?.message ?? "Failed to add social link"}`);
        return;
      }

      const created: PortfolioSocialLink = {
        id: String(data.id),
        label: String(data.label),
        handle: String(data.handle),
        href: String(data.href),
        sortOrder: Number(data.sort_order ?? nextSort),
      };

      setBundle((prev) => ({
        ...prev,
        socialLinks: [...prev.socialLinks, created],
      }));
      setEditingSocialId(null);
      notify("Social link added");
      return;
    }

    if (editingSocialId) {
      const { error } = await supabase
        .from("portfolio_social_links")
        .update({
          label: socialForm.label.trim(),
          handle: socialForm.handle.trim(),
          href: socialForm.href.trim(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", editingSocialId);

      setSocialBusy(false);
      if (error) {
        notify(`Error: ${error.message}`);
        return;
      }

      setBundle((prev) => ({
        ...prev,
        socialLinks: prev.socialLinks.map((s) =>
          s.id === editingSocialId
            ? {
                ...s,
                label: socialForm.label.trim(),
                handle: socialForm.handle.trim(),
                href: socialForm.href.trim(),
              }
            : s
        ),
      }));
      setEditingSocialId(null);
      notify("Social link updated");
    }
  };

  const handleDeleteSocial = async (id: string) => {
    setSocialBusy(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("portfolio_social_links")
      .delete()
      .eq("id", id);
    setSocialBusy(false);

    if (error) {
      notify(`Error: ${error.message}`);
      return;
    }

    setBundle((prev) => ({
      ...prev,
      socialLinks: prev.socialLinks.filter((s) => s.id !== id),
    }));
    if (editingSocialId === id) setEditingSocialId(null);
    notify("Social link deleted");
  };

  const handleReorderSocial = async (index: number, direction: -1 | 1) => {
    setSocialBusy(true);
    try {
      const reordered = await reorderRowsInSupabase(
        "portfolio_social_links",
        socialLinks,
        index,
        direction
      );
      setBundle((prev) => ({ ...prev, socialLinks: reordered }));
      notify("Social links order saved");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to reorder");
    } finally {
      setSocialBusy(false);
    }
  };

  return (
    <SectionShell id="contact" className="pb-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionHeader
          index="07"
          eyebrow={contactCfg.eyebrow}
          title={contactCfg.title}
          subtitle={contactCfg.subtitle}
        />
        {editMode && !contactCfg.visible && (
          <span className="mb-12 rounded-full border border-amber-400/35 bg-amber-400/10 px-3 py-1 font-mono text-[11px] text-amber-200">
            Hidden from visitors
          </span>
        )}
      </div>

      <SectionHeadingEditor
        sectionKey="contact"
        sectionName="Contact"
        renderExtraFields={(draft, setDraft) => (
          <>
            <div>
              <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                Direct Channel Heading
              </label>
              <input
                type="text"
                value={draft.directChannelLabel}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, directChannelLabel: e.target.value }))
                }
                className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                Network Links Heading
              </label>
              <input
                type="text"
                value={draft.networkLinksLabel}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, networkLinksLabel: e.target.value }))
                }
                className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                Submit Button Label
              </label>
              <input
                type="text"
                value={draft.submitLabel}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, submitLabel: e.target.value }))
                }
                className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white"
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2.5 self-end rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5 text-xs text-slate-200">
              <input
                type="checkbox"
                checked={draft.showContactForm}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, showContactForm: e.target.checked }))
                }
                className="accent-cyan-400"
              />
              <span>Show Interactive Message Form</span>
            </label>
            <div className="sm:col-span-2">
              <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                Success Title
              </label>
              <input
                type="text"
                value={draft.successTitle}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, successTitle: e.target.value }))
                }
                className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white"
              />
            </div>
          </>
        )}
      />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Direct channels & Social Links */}
        <div
          className={`glass-panel flex flex-col justify-between rounded-3xl p-6 sm:p-8 ${
            contactCfg.showContactForm ? "lg:col-span-5" : "lg:col-span-12"
          }`}
        >
          <div className="space-y-6">
            <div>
              <div className="flex items-center justify-between">
                <p className="font-mono text-xs tracking-widest text-cyan-300 uppercase">
                  {contactCfg.directChannelLabel || "Direct Channel"}
                </p>
                {editMode && (
                  <button
                    type="button"
                    onClick={() => {
                      setContactEmail(profile.email);
                      setContactLocation(profile.location);
                      setContactTimezone(profile.timezone);
                      setEditingContactInfo((p) => !p);
                    }}
                    className="font-mono text-[11px] text-cyan-300 hover:underline"
                  >
                    {editingContactInfo ? "Cancel" : "Edit Contact Info"}
                  </button>
                )}
              </div>

              {editMode && editingContactInfo ? (
                <form
                  onSubmit={handleSaveContactInfo}
                  className="mt-3 space-y-2.5 rounded-2xl border border-cyan-400/30 bg-slate-950/70 p-4"
                >
                  <input
                    type="email"
                    required
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="Email"
                    className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-sm text-white"
                  />
                  <input
                    type="text"
                    required
                    value={contactLocation}
                    onChange={(e) => setContactLocation(e.target.value)}
                    placeholder="Location"
                    className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-sm text-white"
                  />
                  <input
                    type="text"
                    required
                    value={contactTimezone}
                    onChange={(e) => setContactTimezone(e.target.value)}
                    placeholder="Timezone"
                    className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-sm text-white"
                  />
                  <button
                    type="submit"
                    disabled={socialBusy}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 px-3 py-1.5 font-mono text-xs font-semibold text-slate-950"
                  >
                    {socialBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Check className="h-3.5 w-3.5" />
                    )}
                    <span>Save</span>
                  </button>
                </form>
              ) : (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-slate-950/60 p-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <Mail className="h-5 w-5 shrink-0 text-cyan-400" />
                    <a
                      href={`mailto:${profile.email}`}
                      className="truncate text-sm font-medium text-white hover:text-cyan-300 sm:text-base"
                    >
                      {profile.email}
                    </a>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono text-xs text-slate-200 transition-colors hover:border-cyan-400/50 hover:text-cyan-300"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-3 text-sm text-slate-300">
              <MapPin className="h-4 w-4 text-indigo-400" />
              <span>
                {profile.location} · {profile.timezone}
              </span>
            </div>

            <div className="border-t border-white/10 pt-5">
              <div className="mb-3 flex items-center justify-between">
                <p className="font-mono text-xs tracking-widest text-slate-400 uppercase">
                  {contactCfg.networkLinksLabel || "Network Links"}
                </p>
                {editMode && (
                  <button
                    type="button"
                    onClick={openNewSocial}
                    className="inline-flex items-center gap-1 rounded-full bg-cyan-400/15 px-3 py-1 font-mono text-[11px] text-cyan-200 hover:bg-cyan-400/25"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Add Link</span>
                  </button>
                )}
              </div>

              {editMode && editingSocialId !== null && (
                <form
                  onSubmit={handleSaveSocial}
                  className="mb-3 space-y-2.5 rounded-2xl border border-cyan-400/30 bg-slate-950/75 p-3.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] text-cyan-300 uppercase">
                      {editingSocialId === "new"
                        ? "New Social Link"
                        : "Edit Social Link"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditingSocialId(null)}
                      className="text-slate-400 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={socialForm.label}
                    onChange={(e) =>
                      setSocialForm((f) => ({ ...f, label: e.target.value }))
                    }
                    placeholder="Label (e.g. GitHub)"
                    className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-xs text-white"
                  />
                  <input
                    type="text"
                    required
                    value={socialForm.handle}
                    onChange={(e) =>
                      setSocialForm((f) => ({ ...f, handle: e.target.value }))
                    }
                    placeholder="Handle (e.g. @username)"
                    className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-xs text-white"
                  />
                  <input
                    type="url"
                    required
                    value={socialForm.href}
                    onChange={(e) =>
                      setSocialForm((f) => ({ ...f, href: e.target.value }))
                    }
                    placeholder="https://..."
                    className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-xs text-white"
                  />
                  <button
                    type="submit"
                    disabled={socialBusy}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 px-3 py-1.5 font-mono text-xs font-semibold text-slate-950"
                  >
                    {socialBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Check className="h-3.5 w-3.5" />
                    )}
                    <span>Save Link</span>
                  </button>
                </form>
              )}

              <div className="grid gap-2.5">
                {socialLinks.map((social, index) => (
                  <div key={social.id} className="space-y-1.5">
                    {editMode && (
                      <div className="flex justify-end">
                        <InlineItemControls
                          index={index}
                          total={socialLinks.length}
                          disabled={socialBusy}
                          onMoveUp={() => handleReorderSocial(index, -1)}
                          onMoveDown={() => handleReorderSocial(index, 1)}
                          onEdit={() => openEditSocial(social)}
                          onDelete={() => handleDeleteSocial(social.id)}
                        />
                      </div>
                    )}
                    <a
                      href={social.href}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/50 px-4 py-3 text-sm transition-colors hover:border-cyan-400/40 hover:bg-slate-900/80"
                    >
                      <span className="font-medium text-white">
                        {social.label}
                      </span>
                      <span className="font-mono text-xs text-slate-400">
                        {social.handle}
                      </span>
                    </a>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Interactive message form */}
        {contactCfg.showContactForm && (
          <div className="glass-panel rounded-3xl p-6 sm:p-8 lg:col-span-7">
            {submitted ? (
              <div className="flex h-full min-h-[280px] flex-col items-center justify-center text-center">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-emerald-400/30 bg-emerald-400/15 text-emerald-300">
                  <Check className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold text-white">
                  {contactCfg.successTitle || "Transmission Received"}
                </h3>
                <p className="mt-2 max-w-md text-sm text-slate-400">
                  {contactCfg.successMessage} ({profile.email})
                </p>
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="mt-6 rounded-full border border-cyan-400/40 bg-cyan-400/10 px-5 py-2 text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-400/20"
                >
                  Send Another Message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="contact-name"
                      className="mb-1.5 block font-mono text-xs text-slate-300 uppercase"
                    >
                      Name
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ada Lovelace"
                      className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white placeholder-slate-500 transition-colors focus:border-cyan-400/60 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="contact-email"
                      className="mb-1.5 block font-mono text-xs text-slate-300 uppercase"
                    >
                      Email
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="ada@analytical.org"
                      className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white placeholder-slate-500 transition-colors focus:border-cyan-400/60 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="contact-message"
                    className="mb-1.5 block font-mono text-xs text-slate-300 uppercase"
                  >
                    Project Brief / Message
                  </label>
                  <textarea
                    id="contact-message"
                    rows={5}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell me about what you are building..."
                    className="w-full resize-none rounded-xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white placeholder-slate-500 transition-colors focus:border-cyan-400/60 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 px-6 py-3.5 text-sm font-semibold text-slate-950 shadow-lg shadow-cyan-500/20 transition-all hover:brightness-110 sm:w-auto"
                >
                  <Send className="h-4 w-4" />
                  <span>{contactCfg.submitLabel || "Send Message"}</span>
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </SectionShell>
  );
}
