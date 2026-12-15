"use client";

export type AiCardThemeId =
  | "cyber-neural"
  | "quantum-prism"
  | "aurora-circuit"
  | "obsidian-gold";

export interface AiCardThemeOption {
  id: AiCardThemeId;
  label: string;
  colors: [string, string, string];
}

export const AI_CARD_THEMES: AiCardThemeOption[] = [
  {
    id: "cyber-neural",
    label: "Cyber Neural",
    colors: ["#030712", "#06b6d4", "#6366f1"],
  },
  {
    id: "quantum-prism",
    label: "Quantum Prism",
    colors: ["#090514", "#ec4899", "#8b5cf6"],
  },
  {
    id: "aurora-circuit",
    label: "Aurora Circuit",
    colors: ["#021318", "#10b981", "#22d3ee"],
  },
  {
    id: "obsidian-gold",
    label: "Obsidian Gold",
    colors: ["#0c0a09", "#f59e0b", "#fb7185"],
  },
];

function seeded(seed: number): number {
  const x = Math.sin(seed * 91.345 + 17.13) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Procedurally synthesizes a crisp 1024x1600 futuristic AI-styled ID card
 * artwork PNG File ready for Supabase Storage upload.
 */
export async function generateAiCardArtworkFile(
  themeId: AiCardThemeId,
  labelText: string
): Promise<File> {
  const width = 1024;
  const height = 1600;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  const theme =
    AI_CARD_THEMES.find((t) => t.id === themeId) ?? AI_CARD_THEMES[0];
  const [bgHex, primaryHex, secondaryHex] = theme.colors;

  // Base gradient
  const baseGrad = ctx.createLinearGradient(0, 0, width, height);
  baseGrad.addColorStop(0, bgHex);
  baseGrad.addColorStop(0.55, "#0f172a");
  baseGrad.addColorStop(1, bgHex);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  // Volumetric aura orbs
  const orb1 = ctx.createRadialGradient(240, 320, 20, 240, 320, 580);
  orb1.addColorStop(0, `${primaryHex}66`);
  orb1.addColorStop(1, `${primaryHex}00`);
  ctx.fillStyle = orb1;
  ctx.fillRect(0, 0, width, height);

  const orb2 = ctx.createRadialGradient(820, 1220, 20, 820, 1220, 620);
  orb2.addColorStop(0, `${secondaryHex}66`);
  orb2.addColorStop(1, `${secondaryHex}00`);
  ctx.fillStyle = orb2;
  ctx.fillRect(0, 0, width, height);

  // Futuristic perspective rings
  ctx.save();
  ctx.translate(width / 2, height * 0.42);
  for (let r = 140; r <= 520; r += 75) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = r % 150 === 0 ? `${primaryHex}44` : `${secondaryHex}30`;
    ctx.lineWidth = r % 150 === 0 ? 3 : 1.5;
    ctx.stroke();
  }
  ctx.restore();

  // Neural constellation nodes & edges
  const nodes: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < 36; i++) {
    nodes.push({
      x: 80 + seeded(i + 1 + themeId.length * 10) * (width - 160),
      y: 120 + seeded(i + 101 + themeId.length * 20) * (height - 240),
    });
  }

  ctx.lineWidth = 1.8;
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const dist = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
      if (dist < 260) {
        ctx.strokeStyle = `${primaryHex}33`;
        ctx.beginPath();
        ctx.moveTo(nodes[i].x, nodes[i].y);
        ctx.lineTo(nodes[j].x, nodes[j].y);
        ctx.stroke();
      }
    }
  }

  for (let i = 0; i < nodes.length; i++) {
    ctx.beginPath();
    ctx.arc(nodes[i].x, nodes[i].y, i % 3 === 0 ? 6 : 3.5, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? primaryHex : secondaryHex;
    ctx.fill();
  }

  // Geometric hologram waves
  ctx.save();
  for (let band = 0; band < 7; band++) {
    ctx.beginPath();
    const baseY = 920 + band * 44;
    for (let x = 0; x <= width; x += 24) {
      const y =
        baseY +
        Math.sin((x / width) * Math.PI * 3 + band * 0.65) * 34 +
        Math.cos((x / width) * Math.PI * 2) * 14;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = band % 2 === 0 ? `${primaryHex}55` : `${secondaryHex}44`;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  ctx.restore();

  // Subtle corner telemetry watermark
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  ctx.font = "600 20px monospace";
  ctx.textAlign = "left";
  ctx.fillText(`AI.SYNTH // ${theme.label.toUpperCase()}`, 64, 1524);
  if (labelText.trim()) {
    ctx.textAlign = "right";
    ctx.fillText(labelText.trim().toUpperCase(), width - 64, 1524, 420);
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Canvas export failed."))),
      "image/png",
      0.95
    );
  });

  return new File([blob], `ai-card-${themeId}-${Date.now()}.png`, {
    type: "image/png",
  });
}
