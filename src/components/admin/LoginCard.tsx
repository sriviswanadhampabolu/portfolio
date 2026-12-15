"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  KeyRound,
  Loader2,
  Mail,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { setPortfolioRoleChoice } from "@/components/layout/RoleSelectorOverlay";
import { ChangePasswordCard } from "@/components/admin/ChangePasswordCard";

export function LoginCard({
  currentEmail,
  isAdmin,
  initialError,
}: {
  currentEmail: string | null;
  isAdmin: boolean;
  initialError?: string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"password" | "magic">("password");
  const [email, setEmail] = useState(
    process.env.NEXT_PUBLIC_ADMIN_EMAIL ?? ""
  );
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [notice, setNotice] = useState<string | null>(null);

  const allowedEmail = (process.env.NEXT_PUBLIC_ADMIN_EMAIL ?? "")
    .trim()
    .toLowerCase();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const normalized = email.trim().toLowerCase();
    if (allowedEmail && normalized !== allowedEmail) {
      setError("Only the portfolio owner email is authorized to sign in.");
      return;
    }

    setLoading(true);
    const supabase = createClient();

    try {
      if (mode === "password") {
        const serverLoginRes = await fetch("/api/admin/auth/login", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email.trim(), password }),
        });

        if (serverLoginRes.status !== 501) {
          const serverLoginData = (await serverLoginRes.json()) as {
            ok?: boolean;
            error?: string;
          };
          if (!serverLoginRes.ok || !serverLoginData.ok) {
            setError(serverLoginData.error ?? "Invalid login credentials.");
            return;
          }
          setPortfolioRoleChoice("admin");
          router.push("/");
          router.refresh();
          return;
        }

        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) {
          setError(
            `${signInError.message}. If you haven't set your Supabase password yet, use Magic Link once, then use Change Password (or unlock Admin Mode) to sync it.`
          );
          return;
        }
        setPortfolioRoleChoice("admin");
        router.push("/");
        router.refresh();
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
          "Magic login link sent! Check your inbox and click the link to enter Admin Mode."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.refresh();
  };

  return (
    <div
      className={`glass-panel w-full rounded-3xl p-6 sm:p-8 ${
        isAdmin ? "max-w-xl" : "max-w-md"
      }`}
    >
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-2 font-mono text-xs text-slate-400 transition-colors hover:text-cyan-300"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to Portfolio</span>
      </Link>

      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan-400/30 bg-cyan-400/10 text-cyan-300">
          <KeyRound className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">Owner Admin Access</h1>
          <p className="font-mono text-xs text-slate-400">
            Supabase Auth · Protected by Postgres RLS
          </p>
        </div>
      </div>

      {currentEmail && isAdmin && (
        <div className="space-y-4">
          <div className="space-y-4 rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-4">
            <div className="flex items-center gap-2 text-sm font-medium text-emerald-200">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span>Signed in as {currentEmail}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/admin"
                className="rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 px-4 py-2 text-xs font-semibold text-slate-950"
              >
                Open Admin Studio
              </Link>
              <Link
                href="/"
                className="rounded-xl border border-cyan-400/40 bg-cyan-400/10 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-400/20"
              >
                Open Portfolio
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="rounded-xl border border-white/15 px-4 py-2 text-xs text-slate-200 hover:bg-white/5"
              >
                Sign Out
              </button>
            </div>
          </div>

          <ChangePasswordCard />
        </div>
      )}

      {currentEmail && !isAdmin && (
        <div className="mb-5 space-y-3 rounded-2xl border border-rose-400/30 bg-rose-400/10 p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-rose-200">
            <ShieldAlert className="h-4 w-4 text-rose-400" />
            <span>{currentEmail} does not have admin privileges.</span>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="rounded-lg border border-rose-400/30 px-3 py-1.5 font-mono text-xs text-rose-200 hover:bg-rose-400/20"
          >
            Sign Out & Switch Account
          </button>
        </div>
      )}

      {!isAdmin && (
        <>
          <div className="mb-5 grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-slate-950/60 p-1">
            <button
              type="button"
              onClick={() => {
                setMode("password");
                setError(null);
              }}
              className={`rounded-lg py-2 font-mono text-xs transition-colors ${
                mode === "password"
                  ? "bg-cyan-400/20 text-cyan-200"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Password
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("magic");
                setError(null);
              }}
              className={`rounded-lg py-2 font-mono text-xs transition-colors ${
                mode === "magic"
                  ? "bg-cyan-400/20 text-cyan-200"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Magic Link
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="mb-1.5 block font-mono text-xs text-slate-300 uppercase"
              >
                Admin Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-4 py-2.5 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
              />
            </div>

            {mode === "password" && (
              <div>
                <label
                  htmlFor="admin-password"
                  className="mb-1.5 block font-mono text-xs text-slate-300 uppercase"
                >
                  Password
                </label>
                <input
                  id="admin-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your Supabase user password"
                  className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-4 py-2.5 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
                />
              </div>
            )}

            {error && (
              <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {error}
              </p>
            )}

            {notice && (
              <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                {notice}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 px-5 py-3 text-sm font-semibold text-slate-950 transition-all hover:brightness-110 disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : mode === "password" ? (
                <KeyRound className="h-4 w-4" />
              ) : (
                <Mail className="h-4 w-4" />
              )}
              <span>
                {mode === "password"
                  ? "Sign In to Admin Mode"
                  : "Send Magic Login Link"}
              </span>
            </button>
          </form>
        </>
      )}
    </div>
  );
}
