"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  createDepthPortraitTextures,
  type DepthPortraitTextures,
} from "@/lib/depthMap";
import type { SceneMotionState } from "./ParticleField";

interface DepthParallaxCharacterProps {
  imageUrl: string;
  depthStrength: number;
  isMobile: boolean;
  motionRef: React.RefObject<SceneMotionState>;
  onError?: (err: Error) => void;
}

const VERTEX_SHADER = `
  uniform sampler2D uDepthMap;
  uniform float uDepthStrength;
  uniform float uTime;
  uniform vec2 uMouse;
  varying vec2 vUv;
  varying float vDepth;

  void main() {
    vUv = uv;
    float depth = texture2D(uDepthMap, uv).r;
    vDepth = depth;

    vec3 displaced = position;
    float breathe = sin(uTime * 1.35 + uv.y * 2.4) * 0.025 * depth;
    displaced.z += (depth - 0.35) * uDepthStrength + breathe;
    displaced.x += uMouse.x * depth * 0.08;
    displaced.y += -uMouse.y * depth * 0.06;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  uniform sampler2D uColorMap;
  uniform sampler2D uDepthMap;
  uniform vec2 uMouse;
  uniform float uOpacity;
  uniform float uTime;
  varying vec2 vUv;
  varying float vDepth;

  void main() {
    vec2 parallaxUv = clamp(
      vUv - uMouse * (vDepth - 0.42) * 0.028,
      vec2(0.002),
      vec2(0.998)
    );

    vec4 texel = texture2D(uColorMap, parallaxUv);

    vec3 stylized = mix(texel.rgb, texel.rgb * vec3(0.84, 0.94, 1.12), 0.32);
    float rimMask = smoothstep(0.18, 0.65, vDepth) * (1.0 - smoothstep(0.65, 0.95, vDepth));
    vec3 rimColor = mix(vec3(0.13, 0.83, 0.93), vec3(0.51, 0.36, 0.96), 0.5 + 0.5 * sin(uTime * 0.7));
    stylized += rimColor * rimMask * 0.24;

    vec2 centered = (vUv - vec2(0.5, 0.48)) * vec2(2.05, 1.85);
    float dist = length(centered);
    float vignette = 1.0 - smoothstep(0.52, 0.98, dist);

    float alpha = texel.a * vignette * uOpacity;
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(stylized, alpha);
  }
`;

export function DepthParallaxCharacter({
  imageUrl,
  depthStrength,
  isMobile,
  motionRef,
  onError,
}: DepthParallaxCharacterProps) {
  const groupRef = useRef<THREE.Group>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const [bundle, setBundle] = useState<DepthPortraitTextures | null>(null);

  useEffect(() => {
    let active = true;
    let loaded: DepthPortraitTextures | null = null;

    createDepthPortraitTextures(imageUrl)
      .then((res) => {
        if (!active) {
          res.dispose();
          return;
        }
        loaded = res;
        setBundle(res);
      })
      .catch((err) => {
        if (!active) return;
        onError?.(
          err instanceof Error
            ? err
            : new Error("Could not generate 2.5D depth map.")
        );
      });

    return () => {
      active = false;
      loaded?.dispose();
    };
  }, [imageUrl, onError]);

  const shaderMaterial = useMemo(() => {
    if (!bundle) return null;
    return new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uColorMap: { value: bundle.colorTexture },
        uDepthMap: { value: bundle.depthTexture },
        uDepthStrength: { value: 0.38 },
        uTime: { value: 0 },
        uMouse: { value: new THREE.Vector2(0, 0) },
        uOpacity: { value: 0.42 },
      },
    });
  }, [bundle]);

  useEffect(() => {
    return () => {
      shaderMaterial?.dispose();
    };
  }, [shaderMaterial]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const motion = motionRef.current;
    const mat = meshRef.current?.material as THREE.ShaderMaterial | undefined;

    if (mat?.uniforms) {
      mat.uniforms.uTime.value = t;
      mat.uniforms.uDepthStrength.value = depthStrength;
      const mouseVec = mat.uniforms.uMouse.value as THREE.Vector2;
      mouseVec.x = THREE.MathUtils.lerp(mouseVec.x, motion.pointerX, 0.08);
      mouseVec.y = THREE.MathUtils.lerp(mouseVec.y, motion.pointerY, 0.08);

      const scrollFade = THREE.MathUtils.clamp(
        1 - motion.scrollProgress * 2.1,
        0.08,
        1
      );
      const baseOpacity = isMobile ? 0.34 : 0.48;
      mat.uniforms.uOpacity.value = THREE.MathUtils.lerp(
        Number(mat.uniforms.uOpacity.value),
        baseOpacity * scrollFade,
        0.08
      );
    }

    if (groupRef.current) {
      const targetX = (isMobile ? 0 : -0.35) + motion.pointerX * 0.28;
      const targetY =
        Math.sin(t * 0.9) * 0.14 -
        motion.pointerY * 0.18 +
        motion.scrollProgress * 3.2;
      const targetZ = -2.2 - motion.scrollProgress * 2.2;

      groupRef.current.position.x = THREE.MathUtils.lerp(
        groupRef.current.position.x,
        targetX,
        0.06
      );
      groupRef.current.position.y = THREE.MathUtils.lerp(
        groupRef.current.position.y,
        targetY,
        0.06
      );
      groupRef.current.position.z = THREE.MathUtils.lerp(
        groupRef.current.position.z,
        targetZ,
        0.06
      );

      groupRef.current.rotation.y = THREE.MathUtils.damp(
        groupRef.current.rotation.y,
        motion.pointerX * 0.22,
        6,
        dt
      );
      groupRef.current.rotation.x = THREE.MathUtils.damp(
        groupRef.current.rotation.x,
        motion.pointerY * 0.16,
        6,
        dt
      );
    }
  });

  if (!bundle || !shaderMaterial) return null;

  const height = isMobile ? 3.8 : 4.7;
  const width = height * Math.min(1.35, Math.max(0.65, bundle.aspect));
  const segments = isMobile ? 48 : 72;

  return (
    <group ref={groupRef} position={[isMobile ? 0 : -0.35, 0, -2.2]}>
      <mesh ref={meshRef} material={shaderMaterial}>
        <planeGeometry args={[width, height, segments, segments]} />
      </mesh>
    </group>
  );
}
