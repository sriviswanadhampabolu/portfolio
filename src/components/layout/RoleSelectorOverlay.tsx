"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  KeyRound,
  Loader2,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { usePortfolioAdmin } from "@/components/admin/AdminContext";

const STORAGE_KEY = "portfolio_role_choice";
const ROLE_EVENT = "portfolio-role-change";

export type RoleChoice = "loading" | "pending" | "reader" | "admin";

function subscribeRole(callback: () => void) {
  window.addEventListener(ROLE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(ROLE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getRoleSnapshot(): RoleChoice {
  const saved = window.sessionStorage.getItem(STORAGE_KEY);
  if (saved === "reader" || saved === "admin") {
    return saved;
  }
  return "pending";
}

function getRoleServerSnapshot(): RoleChoice {
  return "loading";
}

export function setPortfolioRoleChoice(choice: "reader" | "admin" | null) {
  if (typeof window === "undefined") return;
  if (choice === null) {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } else {
    window.sessionStorage.setItem(STORAGE_KEY, choice);
  }
  window.dispatchEvent(new Event(ROLE_EVENT));
}

export function usePortfolioRoleChoice(): RoleChoice {
  return useSyncExternalStore(
    subscribeRole,
    getRoleSnapshot,
    getRoleServerSnapshot
  );
}

export function RoleSelectorOverlay() {
  const router = useRouter();
  const roleChoice = usePortfolioRoleChoice();
  const { bundle, isAdmin, userEmail, setEditMode } = usePortfolioAdmin();
  const { profile } = bundle;

  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [authMode, setAuthMode] = useState<"password" | "magic">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const allowedEmail = (process.env.NEXT_PUBLIC_ADMIN_EMAIL ?? "")
    .trim()
    .toLowerCase();

  const handleEnterAsReader = () => {
    setShowAdminLogin(false);
    setPassword("");
    setEditMode(false);
    setPortfolioRoleChoice("reader");
  };

  const handleEnterAsAdmin = () => {
    setError(null);
    setNotice(null);
    setPassword("");
    setShowAdminLogin(true);
  };

  const handleAdminSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const normalized = email.trim().toLowerCase();
    if (allowedEmail && normalized !== allowedEmail) {
      setError("Only the portfolio owner email is authorized for Admin role.");
      return;
    }

    setLoading(true);
    const supabase = createClient();

    try {
      if (authMode === "password") {
        if (isAdmin) {
          // Verify admin email & password against server credential store
          const verifyRes = await fetch("/api/admin/auth/verify", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: email.trim(),
              password,
            }),
          });
          const verifyData = (await verifyRes.json()) as {
            ok?: boolean;
            error?: string;
          };
          if (!verifyRes.ok || !verifyData.ok) {
            setError(verifyData.error ?? "Invalid admin email or password.");
            return;
          }
          setPassword("");
          setShowAdminLogin(false);
          setPortfolioRoleChoice("admin");
          setEditMode(true);
          return;
        }

        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) {
          setError(
            `${signInError.message}. If you previously signed in with Magic Link, use Magic Link once and then update your password in Admin Security.`
          );
          return;
        }
        setPassword("");
        setShowAdminLogin(false);
        setPortfolioRoleChoice("admin");
        setEditMode(true);
        router.refresh();
        window.location.reload();
      } else {
        const { error: otpError } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: {
            shouldCreateUser: false,
            emailRedirectTo: `${window.location.origin}/auth/callback?next=/`,
          },
        });
        if (otpError) {
          setError(otpError.message);
          return;
        }
        setNotice(
          "Magic login link sent! Open the link in your email to enter Admin mode."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const showOverlay = roleChoice === "pending";

  return (
    <AnimatePresence>
      {showOverlay && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-[#030712]/80 px-4 py-10 backdrop-blur-xl"
        >
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.97 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-3xl"
          >
            {/* Header */}
            <div className="mb-8 text-center">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-cyan-400/25 bg-slate-900/75 px-4 py-1.5 font-mono text-xs text-cyan-200">
                <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
                <span>
                  {profile.fullName} · {profile.university}
                </span>
              </div>
              <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Choose how you want to enter
              </h1>
              <p className="mt-2.5 text-sm text-slate-400 sm:text-base">
                Select <strong className="text-slate-200">Read Portfolio</strong>{" "}
                for the interactive visitor experience, or{" "}
                <strong className="text-cyan-300">Admin Mode</strong> to edit
                and sync content.
              </p>
            </div>

            {/* 2 Role Cards */}
            <div className="grid gap-5 md:grid-cols-2">
              {/* Role 1: Reader */}
              <button
                type="button"
                onClick={handleEnterAsReader}
                className="glass-panel group flex flex-col justify-between rounded-3xl border border-white/15 p-6 text-left transition-all duration-300 hover:-translate-y-1 hover:border-cyan-400/50 sm:p-7"
              >
                <div>
                  <div className="mb-5 flex items-center justify-between">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-400/30 bg-cyan-400/10 text-cyan-300">
                      <BookOpen className="h-6 w-6" />
                    </div>
                    <span className="rounded-full border border-white/10 bg-slate-900/80 px-3 py-1 font-mono text-[11px] text-slate-300 uppercase">
                      Read-Only
                    </span>
                  </div>

                  <h2 className="text-xl font-bold text-white group-hover:text-cyan-200">
                    Read My Portfolio
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">
                    Explore the 3D Student ID Card, interactive background,
                    projects, certifications, achievements, skills, and contact
                    channels.
                  </p>
                </div>

                <div className="mt-7 inline-flex items-center gap-2 font-mono text-xs font-semibold text-cyan-300">
                  <span>Enter as Visitor</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </button>

              {/* Role 2: Admin */}
              <div className="glass-panel flex flex-col justify-between rounded-3xl border border-indigo-400/30 p-6 sm:p-7">
                <div>
                  <div className="mb-5 flex items-center justify-between">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-400/35 bg-indigo-400/15 text-indigo-300">
                      {isAdmin ? (
                        <ShieldCheck className="h-6 w-6 text-emerald-300" />
                      ) : (
                        <KeyRound className="h-6 w-6" />
                      )}
                    </div>
                    <span
                      className={`rounded-full border px-3 py-1 font-mono text-[11px] uppercase ${
                        isAdmin
                          ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                          : "border-indigo-400/30 bg-indigo-400/10 text-indigo-200"
                      }`}
                    >
                      {isAdmin ? "Signed In" : "Owner Only"}
                    </span>
                  </div>

                  <h2 className="text-xl font-bold text-white">
                    Admin Mode (Me)
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">
                    {isAdmin
                      ? `Signed in as ${userEmail}. Unlock inline editing, image uploads, 3D Character studio, and profile sync.`
                      : "Sign in with your owner credentials to add, edit, reorder content, upload photos, and sync profiles."}
                  </p>
                </div>

                {!showAdminLogin ? (
                  <button
                    type="button"
                    onClick={handleEnterAsAdmin}
                    className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-indigo-500 px-5 py-3 text-xs font-semibold text-slate-950 transition-all hover:brightness-110"
                  >
                    {isAdmin ? (
                      <>
                        <ShieldCheck className="h-4 w-4" />
                        <span>Enter Admin Mode</span>
                      </>
                    ) : (
                      <>
                        <KeyRound className="h-4 w-4" />
                        <span>Enter Admin Mode</span>
                      </>
                    )}
                  </button>
                ) : (
                  <form onSubmit={handleAdminSignIn} className="mt-5 space-y-3">
                    <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-slate-950/60 p-1">
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode("password");
                          setError(null);
                        }}
                        className={`rounded-lg py-1.5 font-mono text-[11px] ${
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
                          setError(null);
                        }}
                        className={`rounded-lg py-1.5 font-mono text-[11px] ${
                          authMode === "magic"
                            ? "bg-cyan-400/20 text-cyan-200"
                            : "text-slate-400"
                        }`}
                      >
                        Magic Link
                      </button>
                    </div>

                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Admin email"
                      className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-xs text-white focus:border-cyan-400/60 focus:outline-none"
                    />

                    {authMode === "password" && (
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Password"
                        className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2 text-xs text-white focus:border-cyan-400/60 focus:outline-none"
                      />
                    )}

                    {error && (
                      <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-[11px] text-rose-300">
                        {error}
                      </p>
                    )}

                    {notice && (
                      <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-[11px] text-emerald-200">
                        {notice}
                      </p>
                    )}

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAdminLogin(false)}
                        className="rounded-xl border border-white/15 px-3 py-2 text-xs text-slate-300 hover:bg-white/5"
                      >
                        Back
                      </button>
                      <button
                        type="submit"
                        disabled={loading}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 px-4 py-2 text-xs font-semibold text-slate-950 disabled:opacity-60"
                      >
                        {loading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : authMode === "password" ? (
                          <KeyRound className="h-3.5 w-3.5" />
                        ) : (
                          <Mail className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {authMode === "password"
                            ? "Unlock Admin"
                            : "Send Link"}
                        </span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
