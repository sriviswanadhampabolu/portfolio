"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  Eye,
  LayoutDashboard,
  LogOut,
  Pencil,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
} from "lucide-react";
import { usePortfolioAdmin } from "./AdminContext";
import { usePortfolioRoleChoice } from "@/components/layout/RoleSelectorOverlay";
import { SyncProfilesModal } from "./SyncProfilesModal";
import { CharacterStudioModal } from "./CharacterStudioModal";
import { AdminCustomizeModal } from "./AdminCustomizeModal";

export function AdminBar() {
  const roleChoice = usePortfolioRoleChoice();
  const {
    bundle,
    isAdmin,
    userEmail,
    editMode,
    setEditMode,
    signOut,
    toast,
  } = usePortfolioAdmin();
  const [syncOpen, setSyncOpen] = useState(false);
  const [charOpen, setCharOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);

  if (!isAdmin || roleChoice !== "admin") return null;

  const lastSynced = bundle.syncLogs[0]?.syncedAt;
  const lastSyncedLabel = lastSynced
    ? new Date(lastSynced).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      })
    : null;

  return (
    <>
      {/* Floating Admin Control Pill */}
      <div className="fixed bottom-5 left-1/2 z-40 w-max max-w-[96vw] -translate-x-1/2 px-2">
        <div className="glass-panel flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-cyan-400/35 px-3 py-2 shadow-2xl shadow-cyan-950/60 sm:flex-nowrap sm:rounded-full sm:px-4">
          <div className="hidden items-center gap-1.5 font-mono text-[11px] text-emerald-300 lg:flex">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span className="max-w-[140px] truncate">{userEmail}</span>
          </div>

          <button
            type="button"
            onClick={() => setEditMode((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-xs font-semibold transition-all ${
              editMode
                ? "bg-gradient-to-r from-cyan-400 to-indigo-400 text-slate-950 shadow-md shadow-cyan-500/25"
                : "border border-cyan-400/40 bg-cyan-400/10 text-cyan-200 hover:bg-cyan-400/20"
            }`}
          >
            {editMode ? (
              <>
                <Eye className="h-3.5 w-3.5" />
                <span>Editing On</span>
              </>
            ) : (
              <>
                <Pencil className="h-3.5 w-3.5" />
                <span>Edit Mode</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setCustomizeOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-400/15 px-3 py-1.5 font-mono text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-400/25"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Customize</span>
          </button>

          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/40 bg-sky-400/15 px-3 py-1.5 font-mono text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-400/25"
          >
            <LayoutDashboard className="h-3.5 w-3.5" />
            <span>Admin Page</span>
          </Link>

          <button
            type="button"
            onClick={() => setCharOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-purple-400/40 bg-purple-400/15 px-3 py-1.5 font-mono text-xs font-semibold text-purple-200 transition-colors hover:bg-purple-400/25"
          >
            <UserRound className="h-3.5 w-3.5" />
            <span>3D Character</span>
          </button>

          <button
            type="button"
            onClick={() => setSyncOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/40 bg-indigo-400/15 px-3 py-1.5 font-mono text-xs font-semibold text-indigo-200 transition-colors hover:bg-indigo-400/25"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Sync</span>
            {lastSyncedLabel && (
              <span className="hidden text-[10px] text-indigo-300/80 md:inline">
                · {lastSyncedLabel}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={signOut}
            title="Sign out of Admin mode"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-slate-900/80 px-3 py-1.5 font-mono text-xs text-slate-300 transition-colors hover:border-rose-400/40 hover:text-rose-300"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </div>

      <AdminCustomizeModal
        open={customizeOpen}
        onClose={() => setCustomizeOpen(false)}
      />
      <CharacterStudioModal
        open={charOpen}
        onClose={() => setCharOpen(false)}
      />
      <SyncProfilesModal open={syncOpen} onClose={() => setSyncOpen(false)} />

      {/* Save Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="fixed right-5 bottom-20 z-50 flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-slate-900/95 px-4 py-2.5 font-mono text-xs text-emerald-200 shadow-xl backdrop-blur-md"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
