"use client";

import QRCode from "qrcode";
import * as THREE from "three";
import type { StudentIdCardData } from "@/types/student";

const CARD_WIDTH = 1024;
const CARD_HEIGHT = 1600;
const CARD_RADIUS = 64;

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawOuterCardChrome(ctx: CanvasRenderingContext2D) {
  // Lanyard slot cutout graphic at top center
  ctx.save();
  ctx.fillStyle = "rgba(3, 7, 18, 0.9)";
  traceRoundedRect(ctx, CARD_WIDTH / 2 - 78, 36, 156, 28, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(103, 232, 249, 0.45)";
  ctx.lineWidth = 3;
  ctx.stroke();

  // Outer futuristic border
  traceRoundedRect(
    ctx,
    14,
    14,
    CARD_WIDTH - 28,
    CARD_HEIGHT - 28,
    CARD_RADIUS - 10
  );
  const borderGrad = ctx.createLinearGradient(0, 0, CARD_WIDTH, CARD_HEIGHT);
  borderGrad.addColorStop(0, "rgba(34, 211, 238, 0.65)");
  borderGrad.addColorStop(0.5, "rgba(99, 102, 241, 0.35)");
  borderGrad.addColorStop(1, "rgba(168, 85, 247, 0.65)");
  ctx.strokeStyle = borderGrad;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();
}

function drawCardBackdrop(ctx: CanvasRenderingContext2D) {
  ctx.clearRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  ctx.save();
  traceRoundedRect(ctx, 0, 0, CARD_WIDTH, CARD_HEIGHT, CARD_RADIUS);
  ctx.clip();

  const bg = ctx.createLinearGradient(0, 0, CARD_WIDTH, CARD_HEIGHT);
  bg.addColorStop(0, "#071024");
  bg.addColorStop(0.5, "#0b132b");
  bg.addColorStop(1, "#050914");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  const topGlow = ctx.createRadialGradient(220, 180, 20, 220, 180, 540);
  topGlow.addColorStop(0, "rgba(34, 211, 238, 0.24)");
  topGlow.addColorStop(1, "rgba(34, 211, 238, 0)");
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  const bottomGlow = ctx.createRadialGradient(840, 1340, 20, 840, 1340, 560);
  bottomGlow.addColorStop(0, "rgba(139, 92, 246, 0.25)");
  bottomGlow.addColorStop(1, "rgba(139, 92, 246, 0)");
  ctx.fillStyle = bottomGlow;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  ctx.strokeStyle = "rgba(148, 163, 184, 0.06)";
  ctx.lineWidth = 2;
  for (let gx = 0; gx <= CARD_WIDTH; gx += 64) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, CARD_HEIGHT);
    ctx.stroke();
  }
  for (let gy = 0; gy <= CARD_HEIGHT; gy += 64) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(CARD_WIDTH, gy);
    ctx.stroke();
  }

  ctx.restore();
  drawOuterCardChrome(ctx);
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const imgAspect = img.width / img.height;
  const boxAspect = w / h;
  let drawW = w;
  let drawH = h;
  let offsetX = x;
  let offsetY = y;

  if (imgAspect > boxAspect) {
    drawW = h * imgAspect;
    offsetX = x - (drawW - w) / 2;
  } else {
    drawH = w / imgAspect;
    offsetY = y - (drawH - h) / 2;
  }
  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2
): number {
  const words = text.split(/\s+/);
  let line = "";
  let lineCount = 0;
  let currentY = y;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      lineCount += 1;
      currentY += lineHeight;
      line = words[i];
      if (lineCount >= maxLines - 1) {
        const remaining = [line, ...words.slice(i + 1)].join(" ");
        ctx.fillText(remaining, x, currentY, maxWidth);
        return currentY + lineHeight;
      }
    } else {
      line = testLine;
    }
  }

  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

function drawSkillPills(
  ctx: CanvasRenderingContext2D,
  skills: string[],
  startX: number,
  startY: number,
  maxWidth: number,
  maxRows = 2
) {
  ctx.font = "600 26px 'Space Grotesk', system-ui, sans-serif";
  let cursorX = startX;
  let cursorY = startY;
  let row = 0;
  const pillHeight = 48;
  const gapX = 14;
  const gapY = 14;

  for (const skill of skills) {
    const textWidth = ctx.measureText(skill).width;
    const pillWidth = textWidth + 36;

    if (cursorX + pillWidth > startX + maxWidth) {
      row += 1;
      if (row >= maxRows) break;
      cursorX = startX;
      cursorY += pillHeight + gapY;
    }

    ctx.save();
    traceRoundedRect(ctx, cursorX, cursorY, pillWidth, pillHeight, 24);
    ctx.fillStyle = "rgba(34, 211, 238, 0.14)";
    ctx.fill();
    ctx.strokeStyle = "rgba(34, 211, 238, 0.5)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#cffafe";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(skill, cursorX + 18, cursorY + pillHeight / 2 + 1);
    ctx.restore();

    cursorX += pillWidth + gapX;
  }
}

function drawStandardFrontContent(
  ctx: CanvasRenderingContext2D,
  student: StudentIdCardData,
  photo: HTMLImageElement | null,
  includePhoto: boolean
) {
  // University Header Banner
  ctx.save();
  ctx.fillStyle = "rgba(15, 23, 42, 0.76)";
  traceRoundedRect(ctx, 56, 98, CARD_WIDTH - 112, 134, 28);
  ctx.fill();
  ctx.strokeStyle = "rgba(56, 189, 248, 0.32)";
  ctx.lineWidth = 2;
  ctx.stroke();

  const emblemGrad = ctx.createLinearGradient(84, 126, 162, 204);
  emblemGrad.addColorStop(0, "#22d3ee");
  emblemGrad.addColorStop(1, "#6366f1");
  ctx.fillStyle = emblemGrad;
  traceRoundedRect(ctx, 84, 126, 78, 78, 20);
  ctx.fill();

  ctx.fillStyle = "#030712";
  ctx.font = "800 34px 'Space Grotesk', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("AU", 123, 167);

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#67e8f9";
  ctx.font = "600 22px monospace";
  ctx.fillText("STUDENT IDENTITY PASS", 188, 152);

  ctx.fillStyle = "#ffffff";
  ctx.font = "700 38px 'Space Grotesk', system-ui, sans-serif";
  ctx.fillText(student.university.toUpperCase(), 188, 198, CARD_WIDTH - 270);
  ctx.restore();

  if (includePhoto) {
    const photoSize = 370;
    const photoX = (CARD_WIDTH - photoSize) / 2;
    const photoY = 278;

    ctx.save();
    const ringGrad = ctx.createLinearGradient(
      photoX,
      photoY,
      photoX + photoSize,
      photoY + photoSize
    );
    ringGrad.addColorStop(0, "#22d3ee");
    ringGrad.addColorStop(0.5, "#6366f1");
    ringGrad.addColorStop(1, "#a855f7");

    traceRoundedRect(
      ctx,
      photoX - 8,
      photoY - 8,
      photoSize + 16,
      photoSize + 16,
      44
    );
    ctx.strokeStyle = ringGrad;
    ctx.lineWidth = 6;
    ctx.stroke();

    traceRoundedRect(ctx, photoX, photoY, photoSize, photoSize, 38);
    ctx.clip();

    if (photo) {
      drawCoverImage(ctx, photo, photoX, photoY, photoSize, photoSize);
    } else {
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(photoX, photoY, photoSize, photoSize);
      ctx.fillStyle = "#67e8f9";
      ctx.font = "700 96px 'Space Grotesk', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const initials = student.fullName
        .split(" ")
        .map((part) => part[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();
      ctx.fillText(initials, CARD_WIDTH / 2, photoY + photoSize / 2);
    }
    ctx.restore();
  }

  // Student Name & Branch
  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 56px 'Space Grotesk', system-ui, sans-serif";
  ctx.fillText(student.fullName, CARD_WIDTH / 2, 728, CARD_WIDTH - 120);

  ctx.fillStyle = "#a5b4fc";
  ctx.font = "500 28px 'Space Grotesk', system-ui, sans-serif";
  drawWrappedText(
    ctx,
    student.branch,
    CARD_WIDTH / 2,
    780,
    CARD_WIDTH - 140,
    38,
    2
  );
  ctx.restore();

  // Telemetry Grid: Roll Number, Semester, CGPA
  const gridY = 878;
  const boxGap = 20;
  const totalW = CARD_WIDTH - 112;
  const colW = (totalW - boxGap * 2) / 3;
  const metrics = [
    { label: "ROLL NO", value: student.rollNumber, accent: "#f8fafc" },
    { label: "SEMESTER", value: student.semester, accent: "#c4b5fd" },
    { label: "CURRENT CGPA", value: student.cgpa, accent: "#22d3ee" },
  ];

  metrics.forEach((metric, idx) => {
    const bx = 56 + idx * (colW + boxGap);
    ctx.save();
    traceRoundedRect(ctx, bx, gridY, colW, 146, 24);
    ctx.fillStyle = "rgba(15, 23, 42, 0.8)";
    ctx.fill();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.24)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 21px monospace";
    ctx.textAlign = "center";
    ctx.fillText(metric.label, bx + colW / 2, gridY + 46);

    ctx.fillStyle = metric.accent;
    ctx.font = "700 34px 'Space Grotesk', system-ui, sans-serif";
    ctx.fillText(metric.value, bx + colW / 2, gridY + 104, colW - 24);
    ctx.restore();
  });

  // Skills Badges Section
  ctx.save();
  ctx.fillStyle = "#cbd5e1";
  ctx.font = "600 22px monospace";
  ctx.textAlign = "left";
  ctx.fillText("VERIFIED SKILLS", 64, 1086);
  drawSkillPills(ctx, student.skills, 60, 1114, CARD_WIDTH - 120, 3);
  ctx.restore();

  // Bottom Status Bar
  ctx.save();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(56, 1468);
  ctx.lineTo(CARD_WIDTH - 56, 1468);
  ctx.stroke();

  ctx.fillStyle = "#94a3b8";
  ctx.font = "500 22px monospace";
  ctx.textAlign = "left";
  ctx.fillText(`BATCH ${student.academicYear}`, 64, 1524);

  ctx.fillStyle = "#22d3ee";
  ctx.textAlign = "right";
  ctx.fillText("CLICK CARD FOR QR & SPECS ↻", CARD_WIDTH - 64, 1524);
  ctx.restore();
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function createFrontTexture(
  student: StudentIdCardData,
  photo: HTMLImageElement | null,
  customFront: HTMLImageElement | null
): Promise<THREE.CanvasTexture> {
  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d")!;

  if (student.frontMode === "custom_image" && customFront) {
    ctx.clearRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
    ctx.save();
    traceRoundedRect(ctx, 0, 0, CARD_WIDTH, CARD_HEIGHT, CARD_RADIUS);
    ctx.clip();

    drawCoverImage(ctx, customFront, 0, 0, CARD_WIDTH, CARD_HEIGHT);

    if (student.frontOverlay) {
      // Subtle dark glass scrim so overlaid DB details remain ultra crisp
      const scrim = ctx.createLinearGradient(0, 0, 0, CARD_HEIGHT);
      scrim.addColorStop(0, "rgba(3, 7, 18, 0.55)");
      scrim.addColorStop(0.45, "rgba(3, 7, 18, 0.35)");
      scrim.addColorStop(1, "rgba(3, 7, 18, 0.85)");
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

      ctx.restore();
      drawOuterCardChrome(ctx);
      drawStandardFrontContent(ctx, student, photo, true);
    } else {
      // Pure full-face custom / AI-made card image without overlaid chrome
      ctx.restore();
    }
  } else {
    drawCardBackdrop(ctx);
    drawStandardFrontContent(ctx, student, photo, true);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

async function createBackTexture(
  student: StudentIdCardData
): Promise<THREE.CanvasTexture> {
  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d")!;

  drawCardBackdrop(ctx);

  // Magnetic / Holographic security strip
  const stripGrad = ctx.createLinearGradient(0, 118, CARD_WIDTH, 188);
  stripGrad.addColorStop(0, "#020617");
  stripGrad.addColorStop(0.3, "#0891b2");
  stripGrad.addColorStop(0.55, "#4f46e5");
  stripGrad.addColorStop(0.8, "#7e22ce");
  stripGrad.addColorStop(1, "#020617");
  ctx.fillStyle = stripGrad;
  ctx.fillRect(16, 118, CARD_WIDTH - 32, 74);

  ctx.save();
  ctx.fillStyle = "#67e8f9";
  ctx.font = "600 24px monospace";
  ctx.textAlign = "center";
  ctx.fillText(
    `${student.university.toUpperCase()} · VERIFIED PASS`,
    CARD_WIDTH / 2,
    260
  );
  ctx.restore();

  const qrRenderSize = 460;
  const qrCanvas = document.createElement("canvas");
  await QRCode.toCanvas(qrCanvas, student.siteUrl, {
    width: qrRenderSize,
    margin: 2,
    color: {
      dark: "#030712",
      light: "#ffffff",
    },
    errorCorrectionLevel: "H",
  });

  const qrCardSize = 520;
  const qrX = (CARD_WIDTH - qrCardSize) / 2;
  const qrY = 304;

  ctx.save();
  traceRoundedRect(ctx, qrX, qrY, qrCardSize, qrCardSize, 36);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = "#22d3ee";
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.drawImage(
    qrCanvas,
    qrX + (qrCardSize - qrRenderSize) / 2,
    qrY + (qrCardSize - qrRenderSize) / 2,
    qrRenderSize,
    qrRenderSize
  );
  ctx.restore();

  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = "#e2e8f0";
  ctx.font = "700 28px 'Space Grotesk', system-ui, sans-serif";
  ctx.fillText("SCAN TO VISIT PORTFOLIO", CARD_WIDTH / 2, 882);

  ctx.fillStyle = "#67e8f9";
  ctx.font = "500 24px monospace";
  ctx.fillText(student.siteUrl, CARD_WIDTH / 2, 924, CARD_WIDTH - 120);
  ctx.restore();

  ctx.save();
  traceRoundedRect(ctx, 56, 976, CARD_WIDTH - 112, 250, 28);
  ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
  ctx.fill();
  ctx.strokeStyle = "rgba(148, 163, 184, 0.2)";
  ctx.lineWidth = 2;
  ctx.stroke();

  const details = [
    ["NAME", student.fullName],
    ["ROLL NO", student.rollNumber],
    ["CGPA / SEM", `${student.cgpa} · ${student.semester}`],
    ["BRANCH", student.branch],
  ];

  details.forEach(([label, val], index) => {
    const rowY = 1030 + index * 52;
    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 21px monospace";
    ctx.textAlign = "left";
    ctx.fillText(label, 88, rowY);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "600 24px 'Space Grotesk', system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(val, CARD_WIDTH - 88, rowY, CARD_WIDTH - 320);
  });
  ctx.restore();

  ctx.save();
  ctx.fillStyle = "#94a3b8";
  ctx.font = "600 22px monospace";
  ctx.textAlign = "left";
  ctx.fillText("CORE STACK", 64, 1280);
  drawSkillPills(ctx, student.skills, 60, 1306, CARD_WIDTH - 120, 2);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = "#22d3ee";
  ctx.font = "500 22px monospace";
  ctx.textAlign = "center";
  ctx.fillText("CLICK CARD TO FLIP FRONT ↻", CARD_WIDTH / 2, 1524);
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

export async function createStudentIdCardTextures(
  student: StudentIdCardData
): Promise<{
  frontTexture: THREE.CanvasTexture;
  backTexture: THREE.CanvasTexture;
}> {
  const [photo, customFront] = await Promise.all([
    loadImage(student.photoUrl),
    student.frontMode === "custom_image" && student.frontImageUrl
      ? loadImage(student.frontImageUrl)
      : Promise.resolve(null),
  ]);

  const [frontTexture, backTexture] = await Promise.all([
    createFrontTexture(student, photo, customFront),
    createBackTexture(student),
  ]);

  return { frontTexture, backTexture };
}
