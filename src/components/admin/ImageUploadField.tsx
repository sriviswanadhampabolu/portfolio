"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { uploadPortfolioImage } from "@/lib/supabase/storage";

interface ImageUploadFieldProps {
  label: string;
  value: string;
  folder:
    | "profile"
    | "id-card"
    | "character"
    | "projects"
    | "certifications"
    | "achievements";
  onChange: (url: string) => void;
  allowClear?: boolean;
}

export function ImageUploadField({
  label,
  value,
  folder,
  onChange,
  allowClear = true,
}: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const publicUrl = await uploadPortfolioImage(file, folder);
      onChange(publicUrl);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to upload image."
      );
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-2">
      <label className="block font-mono text-[11px] tracking-wider text-slate-300 uppercase">
        {label}
      </label>
      <div className="flex flex-wrap items-center gap-3">
        {value ? (
          <img
            src={value}
            alt={label}
            className="h-14 w-14 rounded-xl border border-white/15 object-cover"
          />
        ) : (
          <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-950/60 text-slate-500">
            <ImagePlus className="h-5 w-5" />
          </div>
        )}

        <div className="flex flex-1 flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-400/10 px-3 py-1.5 font-mono text-xs text-cyan-200 transition-colors hover:bg-cyan-400/20 disabled:opacity-50"
          >
            {uploading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Uploading...</span>
              </>
            ) : (
              <>
                <ImagePlus className="h-3.5 w-3.5" />
                <span>Upload Image</span>
              </>
            )}
          </button>

          {allowClear && value && (
            <button
              type="button"
              onClick={() => onChange("")}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 font-mono text-xs text-rose-300 hover:bg-rose-500/20"
            >
              <Trash2 className="h-3 w-3" />
              <span>Remove</span>
            </button>
          )}
        </div>
      </div>

      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Or paste image URL..."
        className="w-full rounded-lg border border-white/10 bg-slate-950/70 px-3 py-1.5 font-mono text-xs text-slate-200 placeholder-slate-500 focus:border-cyan-400/60 focus:outline-none"
      />

      {error && <p className="text-xs text-rose-400">{error}</p>}
    </div>
  );
}
