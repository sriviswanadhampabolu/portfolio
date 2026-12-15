"use client";

import dynamic from "next/dynamic";
import { useMemo, useSyncExternalStore } from "react";
import type { HeroCharacterConfig } from "./HeroCharacterLayer";

const SceneCanvas = dynamic(() => import("./SceneCanvas"), {
  ssr: false,
});

const emptySubscribe = () => () => {};

function useIsClient(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onStoreChange) => {
      if (typeof window === "undefined") return () => {};
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onStoreChange);
      return () => mql.removeEventListener("change", onStoreChange);
    },
    () => window.matchMedia(query).matches,
    () => false
  );
}

function detectWebGLSupport(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") || canvas.getContext("webgl"))
    );
  } catch {
    return false;
  }
}

export function Background3D({
  characterConfig,
  showGrid = true,
  show3DBackground = true,
}: {
  characterConfig?: HeroCharacterConfig;
  showGrid?: boolean;
  show3DBackground?: boolean;
}) {
  const isClient = useIsClient();
  const isMobile = useMediaQuery("(max-width: 767px)");
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

  const webglSupported = useMemo(() => {
    if (!isClient) return false;
    return detectWebGLSupport();
  }, [isClient]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#030712]"
    >
      {/* Atmospheric radial nebula gradients (pure radial-gradient avoids costly CSS filter blur passes during scroll) */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: [
            "radial-gradient(36rem 36rem at 50% 6%, rgba(6, 182, 212, 0.14), transparent 72%)",
            "radial-gradient(32rem 32rem at 8% 42%, rgba(79, 70, 229, 0.15), transparent 72%)",
            "radial-gradient(34rem 34rem at 92% 88%, rgba(147, 51, 234, 0.13), transparent 72%)",
          ].join(", "),
        }}
      />

      {/* Subtle perspective grid overlay */}
      {showGrid && (
        <div className="futuristic-grid absolute inset-0 opacity-45 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_80%)]" />
      )}

      {/* Interactive 3D WebGL scene */}
      {show3DBackground && isClient && webglSupported && !reducedMotion && (
        <div className="absolute inset-0">
          <SceneCanvas isMobile={isMobile} characterConfig={characterConfig} />
        </div>
      )}

      {/* Vignette to keep foreground typography crisp */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#030712]/35 via-transparent to-[#030712]/80" />
    </div>
  );
}
