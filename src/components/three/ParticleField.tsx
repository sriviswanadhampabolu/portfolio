"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

export interface SceneMotionState {
  pointerX: number;
  pointerY: number;
  scrollProgress: number;
  scrollVelocity: number;
}

interface ParticleFieldProps {
  count: number;
  motionRef: React.RefObject<SceneMotionState>;
}

function createSoftGlowTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const gradient = ctx.createRadialGradient(
    size / 2,
    size / 2,
    0,
    size / 2,
    size / 2,
    size / 2
  );
  gradient.addColorStop(0, "rgba(255, 255, 255, 1)");
  gradient.addColorStop(0.28, "rgba(224, 242, 254, 0.8)");
  gradient.addColorStop(0.65, "rgba(99, 102, 241, 0.2)");
  gradient.addColorStop(1, "rgba(3, 7, 18, 0)");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

// Deterministic pseudo-random generator for stable SSR/hydration-safe coordinates
function seededRandom(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function ParticleField({ count, motionRef }: ParticleFieldProps) {
  const pointsRef = useRef<THREE.Points>(null);

  const glowTexture = useMemo(() => createSoftGlowTexture(), []);

  useEffect(() => {
    return () => {
      glowTexture?.dispose();
    };
  }, [glowTexture]);

  const { positions, colors } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);

    const palette = [
      new THREE.Color("#22d3ee"), // cyan
      new THREE.Color("#6366f1"), // indigo
      new THREE.Color("#a855f7"), // violet
      new THREE.Color("#e0f2fe"), // ice white
    ];

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const r1 = seededRandom(i + 1);
      const r2 = seededRandom(i + 1001);
      const r3 = seededRandom(i + 2001);
      const r4 = seededRandom(i + 3001);

      // Distribute across a wide cylindrical/spiral field that spans scroll depth
      const radius = 3.2 + Math.pow(r1, 0.65) * 14;
      const theta = r2 * Math.PI * 2;
      const y = (r3 - 0.5) * 26;

      pos[i3] = Math.cos(theta) * radius;
      pos[i3 + 1] = y;
      pos[i3 + 2] = Math.sin(theta) * radius - 3;

      const picked = palette[Math.floor(r4 * palette.length)];
      col[i3] = picked.r;
      col[i3 + 1] = picked.g;
      col[i3 + 2] = picked.b;
    }

    return { positions: pos, colors: col };
  }, [count]);

  useFrame((state, delta) => {
    const points = pointsRef.current;
    if (!points) return;

    const motion = motionRef.current;
    const clampedDelta = Math.min(delta, 0.05);

    // Subtle continuous orbital drift + scroll twist
    points.rotation.y += clampedDelta * (0.045 + motion.scrollVelocity * 0.08);

    const targetRotX =
      motion.pointerY * 0.14 + motion.scrollProgress * Math.PI * 0.35;
    const targetRotZ = -motion.pointerX * 0.1;
    const targetPosY = motion.scrollProgress * 6.5;

    points.rotation.x = THREE.MathUtils.lerp(
      points.rotation.x,
      targetRotX,
      0.045
    );
    points.rotation.z = THREE.MathUtils.lerp(
      points.rotation.z,
      targetRotZ,
      0.045
    );
    points.position.y = THREE.MathUtils.lerp(
      points.position.y,
      targetPosY,
      0.06
    );
    points.position.x = THREE.MathUtils.lerp(
      points.position.x,
      -motion.pointerX * 0.65,
      0.04
    );

    // Subtle breathing pulse
    const scalePulse = 1 + Math.sin(state.clock.elapsedTime * 0.45) * 0.018;
    points.scale.setScalar(scalePulse);
  });

  return (
    <points ref={pointsRef} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[positions, 3]}
        />
        <bufferAttribute
          attach="attributes-color"
          args={[colors, 3]}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.14}
        sizeAttenuation
        vertexColors
        transparent
        opacity={0.85}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        map={glowTexture ?? undefined}
      />
    </points>
  );
}
