"use client";

import { useEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { RotateCw, QrCode, Sparkles } from "lucide-react";
import type { StudentIdCardData } from "@/types/student";
import { createStudentIdCardTextures } from "@/lib/idCardTextures";

interface CardMeshProps {
  student: StudentIdCardData;
  flipped: boolean;
  onToggleFlip: () => void;
  pointerRef: React.RefObject<{ x: number; y: number }>;
}

function IdCardMesh({
  student,
  flipped,
  onToggleFlip,
  pointerRef,
}: CardMeshProps) {
  const cardGroupRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const [textures, setTextures] = useState<{
    front: THREE.CanvasTexture;
    back: THREE.CanvasTexture;
  } | null>(null);

  useEffect(() => {
    let active = true;
    let builtFront: THREE.CanvasTexture | null = null;
    let builtBack: THREE.CanvasTexture | null = null;

    createStudentIdCardTextures(student).then(({ frontTexture, backTexture }) => {
      if (!active) {
        frontTexture.dispose();
        backTexture.dispose();
        return;
      }
      builtFront = frontTexture;
      builtBack = backTexture;
      setTextures({ front: frontTexture, back: backTexture });
    });

    return () => {
      active = false;
      builtFront?.dispose();
      builtBack?.dispose();
    };
  }, [student]);

  useEffect(() => {
    document.body.style.cursor = hovered ? "pointer" : "auto";
    return () => {
      document.body.style.cursor = "auto";
    };
  }, [hovered]);

  useFrame((_, delta) => {
    const group = cardGroupRef.current;
    if (!group) return;

    const dt = Math.min(delta, 0.05);
    const pointer = pointerRef.current;

    const baseFlipY = flipped ? Math.PI : 0;
    const tiltY = pointer.x * 0.34;
    const tiltX = -pointer.y * 0.24;

    group.rotation.y = THREE.MathUtils.damp(
      group.rotation.y,
      baseFlipY + tiltY,
      7.5,
      dt
    );
    group.rotation.x = THREE.MathUtils.damp(group.rotation.x, tiltX, 7.5, dt);
    group.rotation.z = THREE.MathUtils.damp(
      group.rotation.z,
      -pointer.x * 0.06,
      6.5,
      dt
    );

    const targetScale = hovered ? 1.03 : 1;
    const nextScale = THREE.MathUtils.damp(group.scale.x, targetScale, 8, dt);
    group.scale.setScalar(nextScale);
  });

  return (
    <Float speed={1.9} rotationIntensity={0.08} floatIntensity={0.35}>
      <group
        ref={cardGroupRef}
        onClick={(e) => {
          e.stopPropagation();
          onToggleFlip();
        }}
        onPointerOver={() => setHovered(true)}
        onPointerOut={() => setHovered(false)}
      >
        {/* Metallic cyber chassis */}
        <RoundedBox args={[2.56, 4.0, 0.075]} radius={0.14} smoothness={4}>
          <meshPhysicalMaterial
            color="#0f172a"
            metalness={0.75}
            roughness={0.25}
            clearcoat={1}
            clearcoatRoughness={0.14}
          />
        </RoundedBox>

        {/* Subtle glowing edge rim */}
        <RoundedBox args={[2.58, 4.02, 0.055]} radius={0.145} smoothness={4}>
          <meshStandardMaterial
            color="#22d3ee"
            emissive="#0891b2"
            emissiveIntensity={hovered ? 0.95 : 0.45}
            roughness={0.3}
            metalness={0.8}
          />
        </RoundedBox>

        {/* Top metallic lanyard clasp */}
        <group position={[0, 2.13, 0]}>
          <mesh>
            <torusGeometry args={[0.14, 0.028, 12, 32]} />
            <meshStandardMaterial
              color="#94a3b8"
              metalness={0.9}
              roughness={0.2}
            />
          </mesh>
          <mesh position={[0, -0.11, 0]}>
            <boxGeometry args={[0.24, 0.14, 0.11]} />
            <meshStandardMaterial
              color="#334155"
              metalness={0.85}
              roughness={0.25}
            />
          </mesh>
        </group>

        {/* Front face */}
        {textures && (
          <mesh position={[0, 0, 0.04]}>
            <planeGeometry args={[2.52, 3.94]} />
            <meshPhysicalMaterial
              map={textures.front}
              transparent
              roughness={0.28}
              metalness={0.12}
              clearcoat={0.85}
              clearcoatRoughness={0.15}
            />
          </mesh>
        )}

        {/* Back face */}
        {textures && (
          <mesh position={[0, 0, -0.04]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[2.46, 3.86]} />
            <meshPhysicalMaterial
              map={textures.back}
              transparent
              roughness={0.28}
              metalness={0.12}
              clearcoat={0.85}
              clearcoatRoughness={0.15}
            />
          </mesh>
        )}
      </group>
    </Float>
  );
}

interface StudentIdCard3DProps {
  student: StudentIdCardData;
}

export function StudentIdCard3D({ student }: StudentIdCard3DProps) {
  const [flipped, setFlipped] = useState(false);
  const [inView, setInView] = useState(true);
  const pointerRef = useRef({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        setInView(entries[0]?.isIntersecting ?? true);
      },
      { threshold: 0.02 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    pointerRef.current.x = Math.max(-1, Math.min(1, nx));
    pointerRef.current.y = Math.max(-1, Math.min(1, ny));
  };

  const handlePointerLeave = () => {
    pointerRef.current.x = 0;
    pointerRef.current.y = 0;
  };

  return (
    <div className="flex flex-col items-center">
      {/* Interactive 3D Card Viewport */}
      <div
        ref={containerRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className="relative h-[430px] w-full max-w-[380px] select-none sm:h-[490px] sm:max-w-[420px]"
        aria-label={`Interactive 3D Student ID Card for ${student.fullName} at ${student.university}. Click to flip.`}
      >
        {/* Ambient holographic aura behind card */}
        <div
          className="pointer-events-none absolute inset-6 rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(34, 211, 238, 0.16) 0%, rgba(99, 102, 241, 0.1) 45%, transparent 72%)",
          }}
        />

        <Canvas
          frameloop={inView ? "always" : "demand"}
          dpr={[1, 1.5]}
          camera={{ position: [0, 0.1, 6.2], fov: 44 }}
          gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        >
          <ambientLight intensity={1.15} />
          <directionalLight position={[4, 5, 6]} intensity={1.6} color="#ffffff" />
          <pointLight position={[-4, 3, 4]} intensity={1.4} color="#22d3ee" />
          <pointLight position={[4, -3, -4]} intensity={1.2} color="#a855f7" />

          <IdCardMesh
            student={student}
            flipped={flipped}
            onToggleFlip={() => setFlipped((prev) => !prev)}
            pointerRef={pointerRef}
          />
        </Canvas>
      </div>

      {/* Flip control */}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={() => setFlipped((prev) => !prev)}
          className="inline-flex items-center gap-2 rounded-full border border-cyan-400/35 bg-slate-900/75 px-4 py-2 font-mono text-xs text-cyan-200 backdrop-blur-md transition-all hover:border-cyan-400/70 hover:bg-cyan-400/15"
        >
          {flipped ? (
            <>
              <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
              <span>Show Front ID</span>
            </>
          ) : (
            <>
              <QrCode className="h-3.5 w-3.5 text-cyan-400" />
              <span>Flip for QR & Specs</span>
            </>
          )}
          <RotateCw className="h-3.5 w-3.5 opacity-80" />
        </button>
      </div>
    </div>
  );
}
