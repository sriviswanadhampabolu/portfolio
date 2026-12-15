"use client";

import * as THREE from "three";

export interface DepthPortraitTextures {
  colorTexture: THREE.Texture;
  depthTexture: THREE.Texture;
  aspect: number;
  dispose: () => void;
}

function loadCorsImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load character image: ${src}`));
    img.src = src;
  });
}

function blurGrayscaleBuffer(
  src: Float32Array,
  width: number,
  height: number,
  radius: number
): Float32Array {
  const tmp = new Float32Array(width * height);
  const dst = new Float32Array(width * height);

  // Horizontal pass
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      let count = 0;
      for (let dx = -radius; dx <= radius; dx++) {
        const nx = x + dx;
        if (nx >= 0 && nx < width) {
          sum += src[y * width + nx];
          count += 1;
        }
      }
      tmp[y * width + x] = sum / count;
    }
  }

  // Vertical pass
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      let count = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        const ny = y + dy;
        if (ny >= 0 && ny < height) {
          sum += tmp[ny * width + x];
          count += 1;
        }
      }
      dst[y * width + x] = sum / count;
    }
  }

  return dst;
}

/**
 * Generates a stylized color texture and smooth 2.5D depth-map texture from
 * any portrait image so the character floats and responds to mouse & scroll.
 */
export async function createDepthPortraitTextures(
  imageUrl: string
): Promise<DepthPortraitTextures> {
  const img = await loadCorsImage(imageUrl);
  const aspect = img.width && img.height ? img.width / img.height : 0.8;

  // Color texture (capped at 768px for mobile GPU efficiency)
  const maxDim = 768;
  const colorCanvas = document.createElement("canvas");
  if (aspect >= 1) {
    colorCanvas.width = maxDim;
    colorCanvas.height = Math.round(maxDim / aspect);
  } else {
    colorCanvas.height = maxDim;
    colorCanvas.width = Math.round(maxDim * aspect);
  }
  const colorCtx = colorCanvas.getContext("2d")!;
  colorCtx.drawImage(img, 0, 0, colorCanvas.width, colorCanvas.height);

  const colorTexture = new THREE.CanvasTexture(colorCanvas);
  colorTexture.colorSpace = THREE.SRGBColorSpace;
  colorTexture.minFilter = THREE.LinearFilter;
  colorTexture.magFilter = THREE.LinearFilter;
  colorTexture.needsUpdate = true;

  // Depth map computation at 160x160 grid for fast, smooth relief
  const dw = 160;
  const dh = 160;
  const depthWorkCanvas = document.createElement("canvas");
  depthWorkCanvas.width = dw;
  depthWorkCanvas.height = dh;
  const depthCtx = depthWorkCanvas.getContext("2d")!;
  depthCtx.drawImage(img, 0, 0, dw, dh);
  const pixels = depthCtx.getImageData(0, 0, dw, dh).data;

  const rawDepth = new Float32Array(dw * dh);
  for (let y = 0; y < dh; y++) {
    const ny = y / (dh - 1); // 0 = top, 1 = bottom
    for (let x = 0; x < dw; x++) {
      const nx = x / (dw - 1);
      const idx = (y * dw + x) * 4;

      const lum =
        (0.299 * pixels[idx] +
          0.587 * pixels[idx + 1] +
          0.114 * pixels[idx + 2]) /
        255;

      // Head-and-shoulders silhouette prior (centered X, slightly upper Y + torso)
      const headDist = Math.hypot((nx - 0.5) * 1.45, (ny - 0.34) * 1.25);
      const torsoDist = Math.hypot((nx - 0.5) * 1.05, (ny - 0.78) * 1.15);
      const headWeight = Math.exp(-headDist * headDist * 2.6);
      const torsoWeight = Math.exp(-torsoDist * torsoDist * 2.2) * 0.88;
      const subjectPrior = Math.max(headWeight, torsoWeight);

      // Blend subject silhouette with subtle luminance relief
      const depthVal = Math.min(
        1,
        Math.max(0, subjectPrior * 0.72 + lum * subjectPrior * 0.34)
      );
      rawDepth[y * dw + x] = depthVal;
    }
  }

  // Two smoothing passes prevent spiky geometry artifacts
  const smooth1 = blurGrayscaleBuffer(rawDepth, dw, dh, 3);
  const smooth2 = blurGrayscaleBuffer(smooth1, dw, dh, 2);

  const depthBytes = new Uint8Array(dw * dh * 4);
  for (let i = 0; i < dw * dh; i++) {
    const v = Math.round(Math.min(1, Math.max(0, smooth2[i])) * 255);
    depthBytes[i * 4] = v;
    depthBytes[i * 4 + 1] = v;
    depthBytes[i * 4 + 2] = v;
    depthBytes[i * 4 + 3] = 255;
  }

  const depthTexture = new THREE.DataTexture(
    depthBytes,
    dw,
    dh,
    THREE.RGBAFormat
  );
  depthTexture.minFilter = THREE.LinearFilter;
  depthTexture.magFilter = THREE.LinearFilter;
  depthTexture.needsUpdate = true;

  return {
    colorTexture,
    depthTexture,
    aspect,
    dispose: () => {
      colorTexture.dispose();
      depthTexture.dispose();
    },
  };
}
