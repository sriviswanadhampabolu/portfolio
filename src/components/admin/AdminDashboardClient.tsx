"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Copy,
  Database,
  KeyRound,
  LayoutDashboard,
  LayoutGrid,
  Loader2,
  LogOut,
  Mail,
  Palette,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { saveSiteConfigToSupabase } from "@/lib/supabase/siteConfig";
import {
  setPortfolioRoleChoice,
  usePortfolioRoleChoice,
} from "@/components/layout/RoleSelectorOverlay";
import { ChangePasswordCard } from "@/components/admin/ChangePasswordCard";
import type {
  PortfolioBundle,
  PortfolioProfile,
  SiteConfig,
  ThemeAccentPreset,
} from "@/types/portfolio";

type AdminTab = "headings" | "hero" | "theme" | "security";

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

const PHASE7_SQL = `ALTER TABLE public.portfolio_profile
  ADD COLUMN IF NOT EXISTS site_config JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS public.portfolio_admin_settings (
  id TEXT PRIMARY KEY DEFAULT 'primary',
  password_hash TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

GRANT SELECT, INSERT, UPDATE ON public.portfolio_admin_settings TO authenticated;
ALTER TABLE public.portfolio_admin_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin read portfolio_admin_settings" ON public.portfolio_admin_settings;
CREATE POLICY "Admin read portfolio_admin_settings" ON public.portfolio_admin_settings
  FOR SELECT TO authenticated
  USING ((SELECT public.is_portfolio_admin()));

DROP POLICY IF EXISTS "Admin insert portfolio_admin_settings" ON public.portfolio_admin_settings;
CREATE POLICY "Admin insert portfolio_admin_settings" ON public.portfolio_admin_settings
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_portfolio_admin()));

DROP POLICY IF EXISTS "Admin update portfolio_admin_settings" ON public.portfolio_admin_settings;
CREATE POLICY "Admin update portfolio_admin_settings" ON public.portfolio_admin_settings
  FOR UPDATE TO authenticated
  USING ((SELECT public.is_portfolio_admin()))
  WITH CHECK ((SELECT public.is_portfolio_admin()));`;

export function AdminDashboardClient({
  initialBundle,
  isAdmin,
  userEmail,
}: {
  initialBundle: PortfolioBundle;
  isAdmin: boolean;
  userEmail: string | null;
}) {
  const router = useRouter();
  const roleChoice = usePortfolioRoleChoice();

  // Credential Gate state
  const [authMode, setAuthMode] = useState<"password" | "magic">("password");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginNotice, setLoginNotice] = useState<string | null>(null);

  // Dashboard state
  const [tab, setTab] = useState<AdminTab>("headings");
  const [profile, setProfile] = useState<PortfolioProfile>(initialBundle.profile);
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(
    initialBundle.profile.siteConfig
  );
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [needsMigration, setNeedsMigration] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const unlocked = isAdmin && roleChoice === "admin";
  const allowedEmail = (process.env.NEXT_PUBLIC_ADMIN_EMAIL ?? "")
    .trim()
    .toLowerCase();

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3600);
  };

  const handleUnlockSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginNotice(null);

    if (allowedEmail && loginEmail.trim().toLowerCase() !== allowedEmail) {
      setLoginError("Only the portfolio owner email is authorized for Admin.");
      return;
    }

    setLoginBusy(true);
    const supabase = createClient();

    try {
      if (authMode === "password") {
        if (isAdmin) {
          const res = await fetch("/api/admin/auth/verify", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: loginEmail.trim(),
              password: loginPassword,
            }),
          });
          const data = (await res.json()) as { ok?: boolean; error?: string };
          if (!res.ok || !data.ok) {
            setLoginError(data.error ?? "Invalid admin email or password.");
            return;
          }
          try {
            await supabase.auth.updateUser({ password: loginPassword });
          } catch {
            // Non-fatal
          }
          setLoginPassword("");
          setPortfolioRoleChoice("admin");
          return;
        }

        const serverLoginRes = await fetch("/api/admin/auth/login", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: loginEmail.trim(),
            password: loginPassword,
          }),
        });

        if (serverLoginRes.status !== 501) {
          const serverLoginData = (await serverLoginRes.json()) as {
            ok?: boolean;
            error?: string;
          };
          if (!serverLoginRes.ok || !serverLoginData.ok) {
            setLoginError(
              serverLoginData.error ?? "Invalid login credentials."
            );
            return;
          }
          setLoginPassword("");
          setPortfolioRoleChoice("admin");
          router.refresh();
          window.location.reload();
          return;
        }

        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: loginEmail.trim(),
          password: loginPassword,
        });
        if (signInError) {
          setLoginError(
            `${signInError.message}. If you previously signed in with Magic Link, use Magic Link once and then enter your password to sync it.`
          );
          return;
        }
        setLoginPassword("");
        setPortfolioRoleChoice("admin");
        router.refresh();
        window.location.reload();
      } else {
        const { error: otpError } = await supabase.auth.signInWithOtp({
          email: loginEmail.trim(),
          options: {
            shouldCreateUser: false,
            emailRedirectTo: `${window.location.origin}/auth/callback?next=/admin`,
          },
        });
        if (otpError) {
          setLoginError(otpError.message);
          return;
        }
        setLoginNotice("Magic login link sent! Open it from your inbox.");
      }
    } finally {
      setLoginBusy(false);
    }
  };

  const handleSaveAll = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNeedsMigration(false);

    const supabase = createClient();
    const parsedCgpa = Number(profile.cgpa);
    const safeCgpa = Number.isNaN(parsedCgpa)
      ? 9.24
      : Math.min(10, Math.max(0, parsedCgpa));

    const { error: profileErr } = await supabase
      .from("portfolio_profile")
      .update({
        full_name: profile.fullName.trim(),
        monogram: profile.monogram.trim().slice(0, 3),
        role: profile.role.trim(),
        availability: profile.availability.trim(),
        location: profile.location.trim(),
        timezone: profile.timezone.trim(),
        email: profile.email.trim(),
        headline: profile.headline.trim(),
        subheadline: profile.subheadline.trim(),
        university: profile.university.trim(),
        branch: profile.branch.trim(),
        cgpa: safeCgpa,
        semester: profile.semester.trim(),
        roll_number: profile.rollNumber.trim(),
        academic_year: profile.academicYear.trim(),
        site_url: profile.siteUrl.trim(),
        highlights: profile.highlights,
        updated_at: new Date().toISOString(),
      })
      .eq("id", profile.id);

    if (profileErr) {
      setSaving(false);
      notify(`Profile save error: ${profileErr.message}`);
      return;
    }

    const configRes = await saveSiteConfigToSupabase(profile.id, siteConfig);
    setSaving(false);

    if (!configRes.ok) {
      if (configRes.needsMigration) setNeedsMigration(true);
      notify(configRes.error ?? "Failed to save site configuration.");
      return;
    }

    notify("All admin customizations saved to Supabase!");
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    setPortfolioRoleChoice(null);
    router.push("/");
    router.refresh();
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(PHASE7_SQL);
      setCopiedSql(true);
      window.setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  if (!unlocked) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md items-center justify-center px-4 py-12">
        <div className="glass-panel w-full rounded-3xl border border-cyan-400/30 p-6 sm:p-8">
          <Link
            href="/"
            className="mb-6 inline-flex items-center gap-2 font-mono text-xs text-slate-400 hover:text-cyan-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Portfolio</span>
          </Link>

          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan-400/30 bg-cyan-400/10 text-cyan-300">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">
                Admin Studio Login
              </h1>
              <p className="font-mono text-xs text-slate-400">
                Enter owner email and password to continue
              </p>
            </div>
          </div>

          <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-slate-950/60 p-1">
            <button
              type="button"
              onClick={() => {
                setAuthMode("password");
                setLoginError(null);
              }}
              className={`rounded-lg py-1.5 font-mono text-xs ${
                authMode === "password"
                  ? "bg-cyan-400/20 text-cyan-200"
                  : "text-slate-400"
              }`}
            >
              Password
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode("magic");
                setLoginError(null);
              }}
              className={`rounded-lg py-1.5 font-mono text-xs ${
                authMode === "magic"
                  ? "bg-cyan-400/20 text-cyan-200"
                  : "text-slate-400"
              }`}
            >
              Magic Link
            </button>
          </div>

          <form onSubmit={handleUnlockSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block font-mono text-xs text-slate-300 uppercase">
                Admin Email
              </label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="Enter admin email"
                className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
              />
            </div>

            {authMode === "password" && (
              <div>
                <label className="mb-1 block font-mono text-xs text-slate-300 uppercase">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
                />
              </div>
            )}

            {loginError && (
              <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {loginError}
              </p>
            )}

            {loginNotice && (
              <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                {loginNotice}
              </p>
            )}

            <button
              type="submit"
              disabled={loginBusy}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 px-5 py-3 text-sm font-semibold text-slate-950 disabled:opacity-60"
            >
              {loginBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : authMode === "password" ? (
                <KeyRound className="h-4 w-4" />
              ) : (
                <Mail className="h-4 w-4" />
              )}
              <span>
                {authMode === "password"
                  ? "Enter Admin Studio"
                  : "Send Magic Link"}
              </span>
            </button>
          </form>
        </div>
      </div>
    );
  }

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
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="glass-panel mb-8 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-cyan-400/25 p-6">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-400/35 bg-cyan-400/15 text-cyan-300">
            <LayoutDashboard className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-white">
                Admin Customization Studio
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-0.5 font-mono text-[11px] text-emerald-300">
                <ShieldCheck className="h-3 w-3" />
                <span>{userEmail}</span>
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-400">
              Customize main headings, layout options, theme palette, hero
              content, and admin security credentials.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-400/15 px-4 py-2 font-mono text-xs font-semibold text-cyan-200 hover:bg-cyan-400/25"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Portfolio</span>
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-4 py-2 font-mono text-xs text-slate-300 hover:border-rose-400/40 hover:text-rose-300"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        {[
          {
            id: "headings" as const,
            label: "Section Headings & Options",
            icon: LayoutGrid,
          },
          {
            id: "hero" as const,
            label: "Hero, Identity & Stats",
            icon: Sparkles,
          },
          {
            id: "theme" as const,
            label: "Theme, 3D & Footer",
            icon: Palette,
          },
          {
            id: "security" as const,
            label: "Password & Security",
            icon: KeyRound,
          },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 font-mono text-xs font-semibold transition-all ${
                active
                  ? "border-cyan-400/50 bg-gradient-to-r from-cyan-400/20 to-indigo-500/20 text-white"
                  : "border-white/10 bg-slate-900/60 text-slate-400 hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4 text-cyan-400" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {needsMigration && (
        <div className="glass-panel mb-6 space-y-3 rounded-3xl border border-amber-400/40 bg-amber-950/20 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-200">
              <Database className="h-4 w-4" />
              <span>
                Run Phase 7 SQL once in Supabase Dashboard → SQL Editor to
                persist customizations & password changes
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopySql}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/15 px-3 py-1.5 font-mono text-xs text-amber-100"
            >
              {copiedSql ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Copied SQL</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy SQL</span>
                </>
              )}
            </button>
          </div>
          <pre className="max-h-40 overflow-auto rounded-xl border border-white/10 bg-slate-950/80 p-3 font-mono text-[11px] text-slate-300">
            {PHASE7_SQL}
          </pre>
        </div>
      )}

      {tab === "security" ? (
        <div className="space-y-6">
          <ChangePasswordCard onSuccess={notify} />
          <div className="glass-panel rounded-2xl border border-white/10 p-5 text-xs text-slate-400">
            <p className="font-mono text-slate-200 uppercase">
              SQL Setup Note (Phase 7)
            </p>
            <p className="mt-1.5">
              Password changes and section heading/theme customizations use{" "}
              <code className="text-cyan-300">
                supabase/phase7_customizations_and_auth.sql
              </code>
              . You can copy the SQL below anytime if you haven&apos;t run it
              yet.
            </p>
            <button
              type="button"
              onClick={handleCopySql}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900 px-3 py-1.5 font-mono text-xs text-slate-200 hover:border-cyan-400/40"
            >
              {copiedSql ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>
                {copiedSql ? "Copied Migration SQL" : "Copy Phase 7 SQL"}
              </span>
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSaveAll} className="space-y-6">
          {tab === "headings" && (
            <div className="grid gap-5 md:grid-cols-2">
              {sectionOrder.map(({ key, label }) => {
                const sec = siteConfig.sections[key];
                return (
                  <div
                    key={key}
                    className="glass-panel space-y-3 rounded-3xl p-5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-cyan-300">
                        {label}
                      </span>
                      <label className="flex cursor-pointer items-center gap-2 font-mono text-xs text-slate-300">
                        <input
                          type="checkbox"
                          checked={sec.visible}
                          onChange={(e) =>
                            setSiteConfig((prev) => ({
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

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="mb-1 block font-mono text-[10px] text-slate-400 uppercase">
                          Nav Label
                        </label>
                        <input
                          type="text"
                          value={sec.navLabel}
                          onChange={(e) =>
                            setSiteConfig((prev) => ({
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
                          className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3 py-1.5 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-mono text-[10px] text-slate-400 uppercase">
                          Eyebrow
                        </label>
                        <input
                          type="text"
                          value={sec.eyebrow}
                          onChange={(e) =>
                            setSiteConfig((prev) => ({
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
                          className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3 py-1.5 text-xs text-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block font-mono text-[10px] text-slate-400 uppercase">
                        Main Heading
                      </label>
                      <input
                        type="text"
                        value={sec.title}
                        onChange={(e) =>
                          setSiteConfig((prev) => ({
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
                        className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3 py-2 text-sm font-semibold text-white"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block font-mono text-[10px] text-slate-400 uppercase">
                        Subtitle
                      </label>
                      <textarea
                        rows={2}
                        value={sec.subtitle}
                        onChange={(e) =>
                          setSiteConfig((prev) => ({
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
                        className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3 py-1.5 text-xs text-slate-300"
                      />
                    </div>

                    {"columns" in sec && (
                      <div>
                        <label className="mb-1 block font-mono text-[10px] text-slate-400 uppercase">
                          Grid Columns
                        </label>
                        <select
                          value={sec.columns}
                          onChange={(e) =>
                            setSiteConfig((prev) => ({
                              ...prev,
                              sections: {
                                ...prev.sections,
                                [key]: {
                                  ...prev.sections[key],
                                  columns: Number(e.target.value) as 2 | 3,
                                },
                              },
                            }))
                          }
                          className="w-full rounded-xl border border-white/10 bg-slate-950/90 px-3 py-1.5 text-xs text-white"
                        >
                          <option value={2}>2 Columns</option>
                          <option value={3}>3 Columns</option>
                        </select>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === "hero" && (
            <div className="glass-panel space-y-5 rounded-3xl p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                    Hero Nav Label
                  </label>
                  <input
                    type="text"
                    value={siteConfig.hero.navLabel}
                    onChange={(e) =>
                      setSiteConfig((prev) => ({
                        ...prev,
                        hero: { ...prev.hero, navLabel: e.target.value },
                      }))
                    }
                    className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                    Availability Pill
                  </label>
                  <input
                    type="text"
                    value={profile.availability}
                    onChange={(e) =>
                      setProfile((p) => ({ ...p, availability: e.target.value }))
                    }
                    className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                    Hero Main Heading
                  </label>
                  <input
                    type="text"
                    value={profile.headline}
                    onChange={(e) =>
                      setProfile((p) => ({ ...p, headline: e.target.value }))
                    }
                    className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm font-semibold text-white"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                    Hero Subheadline
                  </label>
                  <textarea
                    rows={2}
                    value={profile.subheadline}
                    onChange={(e) =>
                      setProfile((p) => ({ ...p, subheadline: e.target.value }))
                    }
                    className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                    Primary Button Label
                  </label>
                  <input
                    type="text"
                    value={siteConfig.hero.primaryCtaLabel}
                    onChange={(e) =>
                      setSiteConfig((prev) => ({
                        ...prev,
                        hero: { ...prev.hero, primaryCtaLabel: e.target.value },
                      }))
                    }
                    className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                    Secondary Button Label
                  </label>
                  <input
                    type="text"
                    value={siteConfig.hero.secondaryCtaLabel}
                    onChange={(e) =>
                      setSiteConfig((prev) => ({
                        ...prev,
                        hero: {
                          ...prev.hero,
                          secondaryCtaLabel: e.target.value,
                        },
                      }))
                    }
                    className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white"
                  />
                </div>
              </div>

              {/* Hero Telemetry Highlights (add/remove/edit) */}
              <div className="space-y-3 border-t border-white/10 pt-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-cyan-300 uppercase">
                    Hero Telemetry Metrics
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setProfile((p) => ({
                        ...p,
                        highlights: [
                          ...p.highlights,
                          { label: "New Metric", value: "100%" },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-400/10 px-2.5 py-1 font-mono text-xs text-cyan-200"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Metric</span>
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {profile.highlights.map((item, idx) => (
                    <div
                      key={idx}
                      className="space-y-2 rounded-xl border border-white/10 bg-slate-950/60 p-3"
                    >
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() =>
                            setProfile((p) => ({
                              ...p,
                              highlights: p.highlights.filter(
                                (_, i) => i !== idx
                              ),
                            }))
                          }
                          className="text-rose-400 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <input
                        type="text"
                        value={item.value}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            highlights: p.highlights.map((h, i) =>
                              i === idx ? { ...h, value: e.target.value } : h
                            ),
                          }))
                        }
                        className="w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1 font-mono text-xs text-cyan-300"
                      />
                      <input
                        type="text"
                        value={item.label}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            highlights: p.highlights.map((h, i) =>
                              i === idx ? { ...h, label: e.target.value } : h
                            ),
                          }))
                        }
                        className="w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1 text-xs text-white"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 border-t border-white/10 pt-4 sm:grid-cols-3">
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5 text-xs text-slate-200">
                  <input
                    type="checkbox"
                    checked={siteConfig.hero.showTelemetryStrip}
                    onChange={(e) =>
                      setSiteConfig((prev) => ({
                        ...prev,
                        hero: {
                          ...prev.hero,
                          showTelemetryStrip: e.target.checked,
                        },
                      }))
                    }
                    className="accent-cyan-400"
                  />
                  <span>Show Metrics Strip</span>
                </label>

                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5 text-xs text-slate-200">
                  <input
                    type="checkbox"
                    checked={siteConfig.hero.showIdCard}
                    onChange={(e) =>
                      setSiteConfig((prev) => ({
                        ...prev,
                        hero: { ...prev.hero, showIdCard: e.target.checked },
                      }))
                    }
                    className="accent-cyan-400"
                  />
                  <span>Show 3D ID Card</span>
                </label>

                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5 text-xs text-slate-200">
                  <input
                    type="checkbox"
                    checked={siteConfig.hero.showScrollIndicator}
                    onChange={(e) =>
                      setSiteConfig((prev) => ({
                        ...prev,
                        hero: {
                          ...prev.hero,
                          showScrollIndicator: e.target.checked,
                        },
                      }))
                    }
                    className="accent-cyan-400"
                  />
                  <span>Show Scroll Hint</span>
                </label>
              </div>
            </div>
          )}

          {tab === "theme" && (
            <div className="glass-panel space-y-5 rounded-3xl p-6">
              <div>
                <p className="mb-2.5 font-mono text-xs text-slate-300 uppercase">
                  Accent Gradient Preset
                </p>
                <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
                  {ACCENT_PRESETS.map((preset) => {
                    const active = siteConfig.theme.accentPreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          setSiteConfig((prev) => ({
                            ...prev,
                            theme: { ...prev.theme, accentPreset: preset.id },
                          }))
                        }
                        className={`flex items-center gap-2.5 rounded-2xl border p-3 text-left text-xs transition-colors ${
                          active
                            ? "border-cyan-400 bg-cyan-400/15 text-white"
                            : "border-white/10 bg-slate-950/60 text-slate-300 hover:border-white/25"
                        }`}
                      >
                        <span
                          className={`h-4 w-4 shrink-0 rounded-full bg-gradient-to-r ${preset.swatch}`}
                        />
                        <span>{preset.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                    Glass Blur Level
                  </label>
                  <select
                    value={siteConfig.theme.glassBlur}
                    onChange={(e) =>
                      setSiteConfig((prev) => ({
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
                    checked={siteConfig.theme.showGrid}
                    onChange={(e) =>
                      setSiteConfig((prev) => ({
                        ...prev,
                        theme: { ...prev.theme, showGrid: e.target.checked },
                      }))
                    }
                    className="accent-cyan-400"
                  />
                  <span>Perspective Grid Overlay</span>
                </label>

                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5 text-xs text-slate-200">
                  <input
                    type="checkbox"
                    checked={siteConfig.theme.show3DBackground}
                    onChange={(e) =>
                      setSiteConfig((prev) => ({
                        ...prev,
                        theme: {
                          ...prev.theme,
                          show3DBackground: e.target.checked,
                        },
                      }))
                    }
                    className="accent-cyan-400"
                  />
                  <span>Interactive 3D Canvas</span>
                </label>
              </div>

              <div>
                <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                  Footer Tagline
                </label>
                <input
                  type="text"
                  value={siteConfig.theme.footerTagline}
                  onChange={(e) =>
                    setSiteConfig((prev) => ({
                      ...prev,
                      theme: { ...prev.theme, footerTagline: e.target.value },
                    }))
                  }
                  className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-sm text-white"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-indigo-500 px-6 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-cyan-500/20 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              <span>Save All Customizations</span>
            </button>
          </div>
        </form>
      )}

      {toast && (
        <div className="fixed right-5 bottom-5 z-50 rounded-xl border border-emerald-400/35 bg-slate-900/95 px-4 py-2.5 font-mono text-xs text-emerald-200 shadow-xl backdrop-blur-md">
          {toast}
        </div>
      )}
    </div>
  );
}
