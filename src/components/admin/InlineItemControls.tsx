"use client";

import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";

interface InlineItemControlsProps {
  index: number;
  total: number;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onEdit: () => void;
  onDelete: () => void;
  disabled?: boolean;
}

export function InlineItemControls({
  index,
  total,
  onMoveUp,
  onMoveDown,
  onEdit,
  onDelete,
  disabled = false,
}: InlineItemControlsProps) {
  return (
    <div className="flex items-center gap-1 rounded-xl border border-cyan-400/25 bg-slate-950/85 p-1 backdrop-blur-md">
      <button
        type="button"
        disabled={disabled || index === 0}
        onClick={onMoveUp}
        title="Move up"
        className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-cyan-300 disabled:opacity-30"
      >
        <ArrowUp className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        disabled={disabled || index >= total - 1}
        onClick={onMoveDown}
        title="Move down"
        className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-cyan-300 disabled:opacity-30"
      >
        <ArrowDown className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={onEdit}
        title="Edit inline"
        className="rounded-lg p-1.5 text-cyan-300 transition-colors hover:bg-cyan-400/15"
      >
        <Pencil className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={onDelete}
        title="Delete"
        className="rounded-lg p-1.5 text-rose-400 transition-colors hover:bg-rose-500/15"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
