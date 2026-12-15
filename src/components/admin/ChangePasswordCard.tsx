"use client";

import { useState, type FormEvent } from "react";
import { Check, Eye, EyeOff, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function ChangePasswordCard({
  onSuccess,
}: {
  onSuccess?: (message: string) => void;
}) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (newPassword.trim().length < 6) {
      setError("New password must be at least 6 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("New password and confirm password do not match.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/auth/change-password", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword: newPassword.trim(),
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        message?: string;
      };

      if (!res.ok) {
        setError(data.error ?? "Unable to update admin password.");
        return;
      }

      // Keep Supabase Auth password in sync as well (best-effort)
      try {
        const supabase = createClient();
        await supabase.auth.updateUser({ password: newPassword.trim() });
      } catch {
        // Non-fatal: portfolio_admin_settings already persisted the updated password
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      const msg = data.message ?? "Admin password updated successfully.";
      setNotice(msg);
      onSuccess?.(msg);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update password."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-indigo-400/25 bg-slate-950/60 p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-400/10 text-cyan-300">
            <KeyRound className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">
              Change Admin Password
            </h3>
            <p className="text-xs text-slate-400">
              Verify your current password and set a new password (min 6 chars).
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowPasswords((v) => !v)}
          className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] text-slate-300 hover:text-white"
        >
          {showPasswords ? (
            <>
              <EyeOff className="h-3.5 w-3.5" />
              <span>Hide</span>
            </>
          ) : (
            <>
              <Eye className="h-3.5 w-3.5" />
              <span>Show</span>
            </>
          )}
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
            Current Password
          </label>
          <input
            type={showPasswords ? "text" : "password"}
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Current password"
            className="w-full rounded-xl border border-white/10 bg-slate-900/90 px-3.5 py-2 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
            New Password
          </label>
          <input
            type={showPasswords ? "text" : "password"}
            required
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="At least 6 characters"
            className="w-full rounded-xl border border-white/10 bg-slate-900/90 px-3.5 py-2 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
            Confirm New Password
          </label>
          <input
            type={showPasswords ? "text" : "password"}
            required
            minLength={6}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Repeat new password"
            className="w-full rounded-xl border border-white/10 bg-slate-900/90 px-3.5 py-2 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
          />
        </div>
      </div>

      {error && (
        <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-300">
          {error}
        </p>
      )}

      {notice && (
        <p className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-200">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          <span>{notice}</span>
        </p>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-all hover:brightness-110 disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Check className="h-3.5 w-3.5" />
          )}
          <span>Update Password</span>
        </button>
      </div>
    </form>
  );
}
