"use client";

import { useEffect, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { FloatingShapes } from "./FloatingShapes";
import {
  HeroCharacterLayer,
  type HeroCharacterConfig,
} from "./HeroCharacterLayer";
import { ParticleField, type SceneMotionState } from "./ParticleField";

interface SceneCanvasProps {
  isMobile: boolean;
  characterConfig?: HeroCharacterConfig;
}

function CameraRig({
  motionRef,
}: {
  motionRef: React.RefObject<SceneMotionState>;
}) {
  useFrame((state, delta) => {
    const motion = motionRef.current;
    const dt = Math.min(delta, 0.05);
    motion.scrollVelocity = THREE.MathUtils.damp(motion.scrollVelocity, 0, 9, dt);

    const targetX = motion.pointerX * 0.45;
    const targetY =
      -motion.pointerY * 0.3 - (motion.scrollProgress - 0.5) * 1.4;
    const targetZ = 7.5 - motion.scrollProgress * 1.2;

    state.camera.position.x = THREE.MathUtils.lerp(
      state.camera.position.x,
      targetX,
      0.04
    );
    state.camera.position.y = THREE.MathUtils.lerp(
      state.camera.position.y,
      targetY,
      0.04
    );
    state.camera.position.z = THREE.MathUtils.lerp(
      state.camera.position.z,
      targetZ,
      0.04
    );
    state.camera.lookAt(0, -(motion.scrollProgress - 0.5) * 0.8, -1.5);
  });

  return null;
}

export default function SceneCanvas({
  isMobile,
  characterConfig,
}: SceneCanvasProps) {
  const motionRef = useRef<SceneMotionState>({
    pointerX: 0,
    pointerY: 0,
    scrollProgress: 0,
    scrollVelocity: 0,
  });

  useEffect(() => {
    let lastScrollY = window.scrollY;
    let maxScroll = Math.max(
      1,
      document.documentElement.scrollHeight - window.innerHeight
    );

    const updateBounds = () => {
      maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
    };

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(updateBounds)
        : null;
    resizeObserver?.observe(document.documentElement);

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      motionRef.current.pointerX = (e.clientX / window.innerWidth) * 2 - 1;
      motionRef.current.pointerY = (e.clientY / window.innerHeight) * 2 - 1;
    };

    const handleScroll = () => {
      const y = window.scrollY;
      const progress = Math.min(1, Math.max(0, y / maxScroll));
      const delta = y - lastScrollY;
      lastScrollY = y;

      motionRef.current.scrollProgress = progress;
      motionRef.current.scrollVelocity = Math.min(
        1.5,
        Math.max(-1.5, delta / 120)
      );
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", updateBounds, { passive: true });
    handleScroll();

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", updateBounds);
      resizeObserver?.disconnect();
    };
  }, []);

  const particleCount = isMobile ? 350 : 850;

  return (
    <Canvas
      dpr={[1, isMobile ? 1.25 : 1.5]}
      camera={{ position: [0, 0, 7.5], fov: isMobile ? 56 : 48, near: 0.1, far: 60 }}
      gl={{
        antialias: false,
        alpha: true,
        powerPreference: "high-performance",
      }}
      style={{ pointerEvents: "none" }}
    >
      <fog attach="fog" args={["#030712", 7, 26]} />
      <ambientLight intensity={0.65} />
      <pointLight position={[6, 6, 4]} intensity={2.2} color="#22d3ee" />
      <pointLight position={[-6, -4, 3]} intensity={1.8} color="#818cf8" />
      <pointLight position={[0, -6, -4]} intensity={1.4} color="#a855f7" />

      <CameraRig motionRef={motionRef} />
      <ParticleField count={particleCount} motionRef={motionRef} />
      <FloatingShapes isMobile={isMobile} motionRef={motionRef} />
      {characterConfig && (
        <HeroCharacterLayer
          config={characterConfig}
          isMobile={isMobile}
          motionRef={motionRef}
        />
      )}
    </Canvas>
  );
}
