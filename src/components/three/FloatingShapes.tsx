"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Float } from "@react-three/drei";
import * as THREE from "three";
import type { SceneMotionState } from "./ParticleField";

interface FloatingShapesProps {
  isMobile: boolean;
  motionRef: React.RefObject<SceneMotionState>;
}

export function FloatingShapes({ isMobile, motionRef }: FloatingShapesProps) {
  const clusterRef = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const innerCoreRef = useRef<THREE.Mesh>(null);
  const ringOneRef = useRef<THREE.Mesh>(null);
  const ringTwoRef = useRef<THREE.Mesh>(null);
  const satelliteARef = useRef<THREE.Mesh>(null);
  const satelliteBRef = useRef<THREE.Mesh>(null);
  const satelliteCRef = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    const motion = motionRef.current;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    if (clusterRef.current) {
      // React smoothly to pointer & scroll across the whole page
      const targetX = motion.pointerX * (isMobile ? 0.35 : 0.75);
      const targetY =
        -motion.pointerY * (isMobile ? 0.35 : 0.55) +
        (motion.scrollProgress - 0.5) * -2.8;
      const targetZ = -motion.scrollProgress * 2.4;

      clusterRef.current.position.x = THREE.MathUtils.lerp(
        clusterRef.current.position.x,
        targetX,
        0.05
      );
      clusterRef.current.position.y = THREE.MathUtils.lerp(
        clusterRef.current.position.y,
        targetY,
        0.05
      );
      clusterRef.current.position.z = THREE.MathUtils.lerp(
        clusterRef.current.position.z,
        targetZ,
        0.05
      );
      clusterRef.current.rotation.y = THREE.MathUtils.lerp(
        clusterRef.current.rotation.y,
        motion.pointerX * 0.35 + motion.scrollProgress * Math.PI * 0.9,
        0.045
      );
      clusterRef.current.rotation.x = THREE.MathUtils.lerp(
        clusterRef.current.rotation.x,
        motion.pointerY * 0.25 + motion.scrollProgress * 0.4,
        0.045
      );
    }

    const boost = 1 + Math.min(Math.abs(motion.scrollVelocity) * 2.5, 3);

    if (coreRef.current) {
      coreRef.current.rotation.x += dt * 0.16 * boost;
      coreRef.current.rotation.y += dt * 0.22 * boost;
    }

    if (innerCoreRef.current) {
      innerCoreRef.current.rotation.x -= dt * 0.28 * boost;
      innerCoreRef.current.rotation.z += dt * 0.2 * boost;
    }

    if (ringOneRef.current) {
      ringOneRef.current.rotation.z += dt * 0.18 * boost;
      ringOneRef.current.rotation.x = Math.PI * 0.32 + Math.sin(t * 0.35) * 0.12;
    }

    if (ringTwoRef.current) {
      ringTwoRef.current.rotation.z -= dt * 0.14 * boost;
      ringTwoRef.current.rotation.y = Math.PI * 0.25 + Math.cos(t * 0.28) * 0.15;
    }

    if (satelliteARef.current) {
      satelliteARef.current.rotation.x += dt * 0.4;
      satelliteARef.current.rotation.y += dt * 0.35;
    }

    if (satelliteBRef.current) {
      satelliteBRef.current.rotation.y -= dt * 0.38;
      satelliteBRef.current.rotation.z += dt * 0.3;
    }

    if (satelliteCRef.current) {
      satelliteCRef.current.rotation.x -= dt * 0.32;
      satelliteCRef.current.rotation.z -= dt * 0.42;
    }
  });

  const scaleFactor = isMobile ? 0.72 : 1;

  return (
    <group ref={clusterRef} scale={scaleFactor}>
      {/* Central futuristic wireframe icosahedron + glowing inner crystal */}
      <Float speed={1.4} rotationIntensity={0.25} floatIntensity={0.6}>
        <group position={[isMobile ? 0 : 2.6, 0.2, -1.8]}>
          <mesh ref={coreRef}>
            <icosahedronGeometry args={[1.65, 1]} />
            <meshStandardMaterial
              color="#22d3ee"
              emissive="#0891b2"
              emissiveIntensity={0.45}
              wireframe
              transparent
              opacity={0.42}
            />
          </mesh>

          <mesh ref={innerCoreRef}>
            <octahedronGeometry args={[0.82, 0]} />
            <meshStandardMaterial
              color="#818cf8"
              emissive="#4f46e5"
              emissiveIntensity={0.65}
              roughness={0.2}
              metalness={0.8}
              transparent
              opacity={0.55}
            />
          </mesh>

          <mesh ref={ringOneRef}>
            <torusGeometry args={[2.35, 0.018, 12, isMobile ? 48 : 84]} />
            <meshStandardMaterial
              color="#67e8f9"
              emissive="#22d3ee"
              emissiveIntensity={0.8}
              transparent
              opacity={0.5}
            />
          </mesh>

          <mesh ref={ringTwoRef}>
            <torusGeometry args={[2.85, 0.012, 12, isMobile ? 48 : 84]} />
            <meshStandardMaterial
              color="#c084fc"
              emissive="#a855f7"
              emissiveIntensity={0.7}
              transparent
              opacity={0.35}
            />
          </mesh>
        </group>
      </Float>

      {/* Secondary floating geometric satellites */}
      <Float speed={1.8} rotationIntensity={0.4} floatIntensity={0.85}>
        <mesh
          ref={satelliteARef}
          position={[isMobile ? -1.8 : -3.9, 1.9, -2.5]}
        >
          <octahedronGeometry args={[0.68, 0]} />
          <meshStandardMaterial
            color="#38bdf8"
            emissive="#0284c7"
            emissiveIntensity={0.5}
            wireframe
            transparent
            opacity={0.55}
          />
        </mesh>
      </Float>

      <Float speed={1.3} rotationIntensity={0.35} floatIntensity={0.7}>
        <mesh
          ref={satelliteBRef}
          position={[isMobile ? 1.7 : -3.4, -2.3, -1.2]}
        >
          <dodecahedronGeometry args={[0.56, 0]} />
          <meshStandardMaterial
            color="#a855f7"
            emissive="#7e22ce"
            emissiveIntensity={0.45}
            roughness={0.25}
            metalness={0.85}
            transparent
            opacity={0.52}
          />
        </mesh>
      </Float>

      {!isMobile && (
        <Float speed={1.5} rotationIntensity={0.3} floatIntensity={0.65}>
          <mesh ref={satelliteCRef} position={[4.4, -2.5, -3.2]}>
            <torusKnotGeometry args={[0.45, 0.14, 64, 12]} />
            <meshStandardMaterial
              color="#6366f1"
              emissive="#4338ca"
              emissiveIntensity={0.55}
              wireframe
              transparent
              opacity={0.42}
            />
          </mesh>
        </Float>
      )}
    </group>
  );
}
