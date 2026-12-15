"use client";

import Link from "next/link";
import { Lock, Repeat, ShieldCheck } from "lucide-react";
import { usePortfolioAdmin } from "@/components/admin/AdminContext";
import { setPortfolioRoleChoice } from "@/components/layout/RoleSelectorOverlay";

export function Footer() {
  const { bundle, isAdmin } = usePortfolioAdmin();

  return (
    <footer className="relative z-10 border-t border-white/10 bg-[#030712]/70 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-slate-400 sm:flex-row sm:px-6 lg:px-8">
        <p className="font-mono">
          © 2026 {bundle.profile.fullName} · {bundle.profile.university}
        </p>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="hidden font-mono text-slate-500 md:inline">
            {bundle.profile.siteConfig.theme.footerTagline}
          </span>

          <button
            type="button"
            onClick={() => setPortfolioRoleChoice(null)}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-slate-900/70 px-3 py-1 font-mono text-[11px] text-slate-300 transition-colors hover:border-cyan-400/40 hover:text-cyan-200"
          >
            <Repeat className="h-3 w-3" />
            <span>Switch Role</span>
          </button>

          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-slate-900/70 px-3 py-1 font-mono text-[11px] text-slate-400 transition-colors hover:border-cyan-400/40 hover:text-cyan-200"
          >
            {isAdmin ? (
              <>
                <ShieldCheck className="h-3 w-3 text-emerald-400" />
                <span>Admin Active</span>
              </>
            ) : (
              <>
                <Lock className="h-3 w-3" />
                <span>Admin</span>
              </>
            )}
          </Link>
        </div>
      </div>
    </footer>
  );
}
