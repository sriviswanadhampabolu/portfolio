"use client";

import { Component, Suspense, useState, type ReactNode } from "react";
import type { CharacterMode } from "@/types/portfolio";
import { DepthParallaxCharacter } from "./DepthParallaxCharacter";
import { GLBCharacterModel } from "./GLBCharacterModel";
import type { SceneMotionState } from "./ParticleField";

interface ErrorBoundaryProps {
  resetKey: string;
  onError: () => void;
  children: ReactNode;
}

class CharacterErrorBoundary extends Component<
  ErrorBoundaryProps,
  { hasError: boolean }
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  componentDidCatch(error: Error) {
    console.warn("3D character render fallback triggered:", error.message);
    this.props.onError();
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

export interface HeroCharacterConfig {
  mode: CharacterMode;
  photoUrl: string;
  glbUrl: string | null;
  depthStrength: number;
}

interface HeroCharacterLayerProps {
  config: HeroCharacterConfig;
  isMobile: boolean;
  motionRef: React.RefObject<SceneMotionState>;
}

export function HeroCharacterLayer({
  config,
  isMobile,
  motionRef,
}: HeroCharacterLayerProps) {
  const [failedGlbUrl, setFailedGlbUrl] = useState<string | null>(null);
  const [failedPhotoUrl, setFailedPhotoUrl] = useState<string | null>(null);

  if (config.mode === "off") {
    return null;
  }

  const glbFailed = Boolean(config.glbUrl && failedGlbUrl === config.glbUrl);
  const depthFailed = Boolean(
    config.photoUrl && failedPhotoUrl === config.photoUrl
  );

  const featureEnabled =
    process.env.NEXT_PUBLIC_ENABLE_3D_MODEL_GEN === "true";
  const shouldRender3D =
    featureEnabled &&
    config.mode === "3d" &&
    Boolean(config.glbUrl) &&
    !glbFailed;

  if (shouldRender3D && config.glbUrl) {
    const activeGlb = config.glbUrl;
    return (
      <CharacterErrorBoundary
        resetKey={activeGlb}
        onError={() => setFailedGlbUrl(activeGlb)}
      >
        <Suspense
          fallback={
            !depthFailed && config.photoUrl ? (
              <DepthParallaxCharacter
                imageUrl={config.photoUrl}
                depthStrength={config.depthStrength}
                isMobile={isMobile}
                motionRef={motionRef}
                onError={() => setFailedPhotoUrl(config.photoUrl)}
              />
            ) : null
          }
        >
          <GLBCharacterModel
            glbUrl={activeGlb}
            isMobile={isMobile}
            motionRef={motionRef}
          />
        </Suspense>
      </CharacterErrorBoundary>
    );
  }

  if (!depthFailed && config.photoUrl) {
    return (
      <DepthParallaxCharacter
        imageUrl={config.photoUrl}
        depthStrength={config.depthStrength}
        isMobile={isMobile}
        motionRef={motionRef}
        onError={() => setFailedPhotoUrl(config.photoUrl)}
      />
    );
  }

  return null;
}
