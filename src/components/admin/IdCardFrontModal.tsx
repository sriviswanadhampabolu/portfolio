"use client";

import { useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  CreditCard,
  Image as ImageIcon,
  Loader2,
  Wand2,
  X,
} from "lucide-react";
import {
  AI_CARD_THEMES,
  generateAiCardArtworkFile,
  type AiCardThemeId,
} from "@/lib/aiCardGenerator";
import { createClient } from "@/lib/supabase/client";
import { uploadPortfolioImage } from "@/lib/supabase/storage";
import { usePortfolioAdmin } from "@/components/admin/AdminContext";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import type { IdCardFrontMode } from "@/types/student";

function IdCardFrontForm({ onClose }: { onClose: () => void }) {
  const { bundle, setBundle, notify } = usePortfolioAdmin();
  const { profile } = bundle;

  const [frontMode, setFrontMode] = useState<IdCardFrontMode>(
    profile.idCardFrontMode
  );
  const [frontImageUrl, setFrontImageUrl] = useState(
    profile.idCardFrontImageUrl ?? ""
  );
  const [frontOverlay, setFrontOverlay] = useState(
    profile.idCardFrontOverlay
  );
  const [generatingAiCard, setGeneratingAiCard] =
    useState<AiCardThemeId | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerateAiFront = async (themeId: AiCardThemeId) => {
    setError(null);
    setGeneratingAiCard(themeId);
    try {
      const file = await generateAiCardArtworkFile(themeId, profile.fullName);
      const publicUrl = await uploadPortfolioImage(file, "id-card");
      setFrontMode("custom_image");
      setFrontImageUrl(publicUrl);
      notify("AI card artwork generated! Click Apply to Card Front to save.");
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
    if (frontMode === "custom_image" && !frontImageUrl.trim()) {
      setError(
        "Please upload a custom / AI-made ID card image (or switch back to Data Card)."
      );
      return;
    }

    setSaving(true);
    setError(null);

    const supabase = createClient();
    const { data, error: updateError } = await supabase
      .from("portfolio_profile")
      .update({
        id_card_front_mode: frontMode,
        id_card_front_image_url: frontImageUrl.trim() || null,
        id_card_front_overlay: frontOverlay,
        updated_at: new Date().toISOString(),
      })
      .eq("id", profile.id)
      .select("updated_at")
      .single();

    setSaving(false);

    if (updateError) {
      const msg = updateError.message ?? "Failed to update card front.";
      if (msg.includes("id_card_front_")) {
        setError(
          "Please run supabase/phase6_id_card_front.sql in your Supabase SQL Editor first to add the ID card front columns."
        );
      } else {
        setError(msg);
      }
      return;
    }

    setBundle((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        idCardFrontMode: frontMode,
        idCardFrontImageUrl: frontImageUrl.trim() || null,
        idCardFrontOverlay: frontOverlay,
        updatedAt: String(data?.updated_at ?? new Date().toISOString()),
      },
    }));

    notify("3D ID Card front updated");
    onClose();
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 18, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 18, scale: 0.98 }}
      transition={{ duration: 0.22 }}
      className="glass-panel flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-cyan-400/35"
    >
      <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
        <div className="flex items-center gap-2.5">
          <CreditCard className="h-4 w-4 text-cyan-400" />
          <h2 className="text-lg font-bold text-white">
            Customize Full Front of 3D ID Card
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
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setFrontMode("custom_image")}
            className={`rounded-2xl border p-3.5 text-left transition-colors ${
              frontMode === "custom_image"
                ? "border-cyan-400/60 bg-cyan-400/15"
                : "border-white/10 bg-slate-950/60 hover:border-white/25"
            }`}
          >
            <ImageIcon className="h-4 w-4 text-cyan-300" />
            <p className="mt-2 text-xs font-semibold text-white">
              Custom / AI-Made Full Front
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Replace entire front face with your image
            </p>
          </button>

          <button
            type="button"
            onClick={() => setFrontMode("default")}
            className={`rounded-2xl border p-3.5 text-left transition-colors ${
              frontMode === "default"
                ? "border-cyan-400/60 bg-cyan-400/15"
                : "border-white/10 bg-slate-950/60 hover:border-white/25"
            }`}
          >
            <CreditCard className="h-4 w-4 text-indigo-300" />
            <p className="mt-2 text-xs font-semibold text-white">
              Standard Data Card
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Auto-generated layout from DB fields
            </p>
          </button>
        </div>

        {frontMode === "custom_image" && (
          <div className="space-y-4 rounded-2xl border border-white/10 bg-slate-950/55 p-4">
            <ImageUploadField
              label="Upload Full Front ID Card Image (Wish Image or AI-Made Card)"
              value={frontImageUrl}
              folder="id-card"
              onChange={(url) => {
                setFrontImageUrl(url);
                if (url) setFrontMode("custom_image");
              }}
            />

            <div>
              <p className="mb-2 flex items-center gap-1.5 font-mono text-[11px] text-indigo-300 uppercase">
                <Wand2 className="h-3.5 w-3.5" />
                <span>Or Generate AI-Styled Card Front (1-Click)</span>
              </p>
              <div className="grid grid-cols-2 gap-2">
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

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-white/10 bg-slate-900/60 px-3.5 py-2.5 text-xs text-slate-200">
              <input
                type="checkbox"
                checked={frontOverlay}
                onChange={(e) => setFrontOverlay(e.target.checked)}
                className="mt-0.5 accent-cyan-400"
              />
              <span>
                Overlay student details on top of image (leave unchecked to show
                your uploaded/AI-made card image purely edge-to-edge)
              </span>
            </label>
          </div>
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
            <span>Apply to Card Front</span>
          </button>
        </div>
      </form>
    </motion.div>
  );
}

export function IdCardFrontModal({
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
          <IdCardFrontForm onClose={onClose} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
