"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Box,
  Check,
  Layers,
  Loader2,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { usePortfolioAdmin } from "@/components/admin/AdminContext";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import type { CharacterMode } from "@/types/portfolio";

function CharacterStudioForm({ onClose }: { onClose: () => void }) {
  const { bundle, setBundle, notify } = usePortfolioAdmin();
  const { profile } = bundle;

  const feature3DEnabled =
    process.env.NEXT_PUBLIC_ENABLE_3D_MODEL_GEN === "true";

  const [photoUrl, setPhotoUrl] = useState(profile.characterPhotoUrl);
  const [glbUrl, setGlbUrl] = useState(profile.characterGlbUrl ?? "");
  const [mode, setMode] = useState<CharacterMode>(profile.characterMode);
  const [depthStrength, setDepthStrength] = useState(
    profile.characterDepthStrength
  );

  const [saving, setSaving] = useState(false);
  const [generating3D, setGenerating3D] = useState(false);
  const [genProgress, setGenProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (pollTimerRef.current !== null) {
        window.clearTimeout(pollTimerRef.current);
      }
    };
  }, []);

  const pollGenerationStatus = async (taskId: string, attempts = 0) => {
    if (attempts > 40) {
      setGenerating3D(false);
      setError(
        "3D model generation timed out. Keeping 2.5D depth-map fallback active."
      );
      setMode("2.5d");
      return;
    }

    try {
      const res = await fetch(
        `/api/admin/character/generate-3d?taskId=${encodeURIComponent(taskId)}`
      );
      const data = await res.json();

      if (!res.ok || data.status === "failed") {
        setGenerating3D(false);
        setGenProgress(null);
        setError(
          data.error ??
            "3D generation failed. Falling back to 2.5D depth-map mode."
        );
        setMode("2.5d");
        return;
      }

      if (data.status === "succeeded" && data.glbUrl) {
        setGenerating3D(false);
        setGenProgress(100);
        setGlbUrl(String(data.glbUrl));
        setMode("3d");
        setStatusMsg(
          "3D .glb character generated! Click Save Character Config to persist."
        );
        return;
      }

      setGenProgress(typeof data.progress === "number" ? data.progress : null);
      pollTimerRef.current = window.setTimeout(
        () => pollGenerationStatus(taskId, attempts + 1),
        3000
      );
    } catch (err) {
      setGenerating3D(false);
      setError(
        err instanceof Error
          ? `${err.message} — keeping 2.5D depth-map fallback.`
          : "Polling failed — keeping 2.5D depth-map fallback."
      );
      setMode("2.5d");
    }
  };

  const handleGenerate3D = async () => {
    setError(null);
    setStatusMsg(null);
    setGenProgress(null);
    setGenerating3D(true);

    try {
      const res = await fetch("/api/admin/character/generate-3d", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl: photoUrl.trim() }),
      });
      const data = await res.json();

      if (!res.ok) {
        setGenerating3D(false);
        setError(
          data.error ??
            "Could not start 3D generation. Keeping 2.5D depth-map fallback."
        );
        setMode("2.5d");
        return;
      }

      if (data.status === "succeeded" && data.glbUrl) {
        setGenerating3D(false);
        setGlbUrl(String(data.glbUrl));
        setMode("3d");
        setStatusMsg(
          "3D .glb character generated! Click Save Character Config to persist."
        );
        return;
      }

      if (data.taskId) {
        setStatusMsg("Generating 3D .glb mesh on server...");
        pollGenerationStatus(String(data.taskId));
      } else {
        setGenerating3D(false);
        setError("Unexpected response from 3D generator. Using 2.5D fallback.");
        setMode("2.5d");
      }
    } catch (err) {
      setGenerating3D(false);
      setError(
        err instanceof Error
          ? `${err.message} — keeping 2.5D depth-map fallback.`
          : "Failed to start 3D generation."
      );
      setMode("2.5d");
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const supabase = createClient();
    const { error: updateErr } = await supabase
      .from("portfolio_profile")
      .update({
        character_photo_url: photoUrl.trim(),
        character_glb_url: glbUrl.trim() || null,
        character_mode: mode,
        character_depth_strength: depthStrength,
        updated_at: new Date().toISOString(),
      })
      .eq("id", profile.id);

    setSaving(false);
    if (updateErr) {
      setError(updateErr.message);
      return;
    }

    setBundle((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        characterPhotoUrl: photoUrl.trim(),
        characterGlbUrl: glbUrl.trim() || null,
        characterMode: mode,
        characterDepthStrength: depthStrength,
      },
    }));

    notify("3D Hero Character background updated");
    onClose();
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 18, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 18, scale: 0.98 }}
      transition={{ duration: 0.22 }}
      className="glass-panel flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-cyan-400/35"
    >
      <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
        <div className="flex items-center gap-2.5">
          <UserRound className="h-4 w-4 text-cyan-400" />
          <h2 className="text-lg font-bold text-white">
            3D Hero Character Background
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-white/10 bg-slate-900/70 p-2 text-slate-300 hover:border-cyan-400/40 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form
        onSubmit={handleSave}
        className="flex-1 space-y-5 overflow-y-auto p-6"
      >
        <ImageUploadField
          label="Upload Portrait Photo (drives 2.5D Depth-Map & optional 3D GLB)"
          value={photoUrl}
          folder="character"
          allowClear={false}
          onChange={setPhotoUrl}
        />

        <div>
          <label className="mb-2 block font-mono text-[11px] text-slate-300 uppercase">
            Background Character Mode
          </label>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {[
              {
                id: "2.5d" as const,
                title: "Step A · 2.5D Depth",
                desc: "Instant depth-map shader parallax",
                icon: Layers,
                disabled: false,
              },
              {
                id: "3d" as const,
                title: "Step B · 3D .GLB",
                desc: feature3DEnabled
                  ? "Rigged/mesh GLTF model"
                  : "Flag disabled in env",
                icon: Box,
                disabled: !feature3DEnabled,
              },
              {
                id: "off" as const,
                title: "Particles Only",
                desc: "Disable character backdrop",
                icon: Sparkles,
                disabled: false,
              },
            ].map((opt) => {
              const Icon = opt.icon;
              const active = mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={opt.disabled}
                  onClick={() => setMode(opt.id)}
                  className={`rounded-2xl border p-3.5 text-left transition-colors ${
                    active
                      ? "border-cyan-400/60 bg-cyan-400/15"
                      : "border-white/10 bg-slate-950/60 hover:border-white/25"
                  } disabled:cursor-not-allowed disabled:opacity-45`}
                >
                  <Icon className="h-4 w-4 text-cyan-300" />
                  <p className="mt-2 text-xs font-semibold text-white">
                    {opt.title}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {opt.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {mode === "2.5d" && (
          <div className="rounded-2xl border border-white/10 bg-slate-950/55 p-4">
            <div className="mb-2 flex items-center justify-between font-mono text-xs">
              <span className="text-slate-300">2.5D Depth Relief Intensity</span>
              <span className="text-cyan-300">{depthStrength.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.15}
              max={0.75}
              step={0.02}
              value={depthStrength}
              onChange={(e) => setDepthStrength(Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>
        )}

        <div className="rounded-2xl border border-indigo-400/25 bg-indigo-950/20 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-mono text-xs font-semibold text-indigo-200">
                Step B · Image-to-3D (.glb) Generator
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                {feature3DEnabled
                  ? "Feature flag enabled. Server route uses IMAGE_TO_3D_API_KEY."
                  : "Behind feature flag (set NEXT_PUBLIC_ENABLE_3D_MODEL_GEN=true + IMAGE_TO_3D_API_KEY in .env.local)."}
              </p>
            </div>

            {feature3DEnabled && (
              <button
                type="button"
                disabled={generating3D || !photoUrl}
                onClick={handleGenerate3D}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-400 px-3.5 py-2 font-mono text-xs font-semibold text-slate-950 disabled:opacity-50"
              >
                {generating3D ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>
                      Generating
                      {genProgress !== null ? ` (${genProgress}%)` : "..."}
                    </span>
                  </>
                ) : (
                  <>
                    <Box className="h-3.5 w-3.5" />
                    <span>Generate 3D .glb</span>
                  </>
                )}
              </button>
            )}
          </div>

          {feature3DEnabled && (
            <div className="mt-3">
              <label className="mb-1 block font-mono text-[11px] text-slate-400 uppercase">
                Generated or Custom .GLB Model URL
              </label>
              <input
                type="url"
                value={glbUrl}
                onChange={(e) => setGlbUrl(e.target.value)}
                placeholder="https://.../character.glb"
                className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3 py-2 font-mono text-xs text-white"
              />
            </div>
          )}
        </div>

        {statusMsg && (
          <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
            {statusMsg}
          </p>
        )}

        {error && (
          <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-3 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/15 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-white/5"
          >
            Cancel
          </button>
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
            <span>Save Character Config</span>
          </button>
        </div>
      </form>
    </motion.div>
  );
}

export function CharacterStudioModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-md sm:p-6"
        >
          <CharacterStudioForm onClose={onClose} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
