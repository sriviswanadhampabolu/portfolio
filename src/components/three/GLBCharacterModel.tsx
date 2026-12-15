"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { SceneMotionState } from "./ParticleField";

interface GLBCharacterModelProps {
  glbUrl: string;
  isMobile: boolean;
  motionRef: React.RefObject<SceneMotionState>;
}

export function GLBCharacterModel({
  glbUrl,
  isMobile,
  motionRef,
}: GLBCharacterModelProps) {
  const gltf = useGLTF(glbUrl);
  const rootRef = useRef<THREE.Group>(null);
  const headNodeRef = useRef<THREE.Object3D | null>(null);

  const { clonedScene, baseScale, centerOffset } = useMemo(() => {
    const clone = gltf.scene.clone(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const targetHeight = isMobile ? 3.2 : 3.9;
    const scale = targetHeight / maxDim;

    return {
      clonedScene: clone,
      baseScale: scale,
      centerOffset: new THREE.Vector3(
        -center.x * scale,
        -center.y * scale,
        -center.z * scale
      ),
    };
  }, [gltf.scene, isMobile]);

  useEffect(() => {
    let foundHead: THREE.Object3D | null = null;
    clonedScene.traverse((obj) => {
      if (!foundHead && /head|neck/i.test(obj.name)) {
        foundHead = obj;
      }
    });
    headNodeRef.current = foundHead;
  }, [clonedScene]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const motion = motionRef.current;

    if (rootRef.current) {
      // Idle breathing motion
      const breatheY = Math.sin(t * 1.6) * 0.06;
      const breatheScale = 1 + Math.sin(t * 1.6) * 0.014;

      const targetX = (isMobile ? 0 : -0.3) + motion.pointerX * 0.25;
      const targetY = breatheY + motion.scrollProgress * 2.8;
      const targetZ = -2.2 - motion.scrollProgress * 2.0;

      rootRef.current.position.x = THREE.MathUtils.lerp(
        rootRef.current.position.x,
        targetX,
        0.06
      );
      rootRef.current.position.y = THREE.MathUtils.lerp(
        rootRef.current.position.y,
        targetY,
        0.06
      );
      rootRef.current.position.z = THREE.MathUtils.lerp(
        rootRef.current.position.z,
        targetZ,
        0.06
      );

      rootRef.current.scale.set(
        baseScale,
        baseScale * breatheScale,
        baseScale
      );

      // Gentle upper-body follow even when model has no separate head bone
      const bodyFactor = headNodeRef.current ? 0.18 : 0.42;
      rootRef.current.rotation.y = THREE.MathUtils.damp(
        rootRef.current.rotation.y,
        motion.pointerX * bodyFactor,
        5.5,
        dt
      );
      rootRef.current.rotation.x = THREE.MathUtils.damp(
        rootRef.current.rotation.x,
        motion.pointerY * (bodyFactor * 0.55),
        5.5,
        dt
      );
    }

    // Rigged head bone tracks cursor when present
    if (headNodeRef.current) {
      headNodeRef.current.rotation.y = THREE.MathUtils.damp(
        headNodeRef.current.rotation.y,
        motion.pointerX * 0.45,
        7,
        dt
      );
      headNodeRef.current.rotation.x = THREE.MathUtils.damp(
        headNodeRef.current.rotation.x,
        motion.pointerY * 0.28,
        7,
        dt
      );
    }
  });

  return (
    <group ref={rootRef} position={[isMobile ? 0 : -0.3, 0, -2.2]}>
      <group position={[centerOffset.x, centerOffset.y, centerOffset.z]}>
        <primitive object={clonedScene} />
      </group>
    </group>
  );
}
