"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { seeded, Studio } from "@/features/stage/parts";
import { Falling, useClock, useHalfWidth, useRows, useTap } from "./festive";
import { PrintMesh, useDispose, useFraming, usePrints } from "./kit";
import { Present, type Wrapping } from "./Present";
import type { SceneProps } from "./registry";

const CONFETTI = ["#ff4f81", "#ffb921", "#3fb8af", "#7b5be6", "#ff7a3d", "#4aa3ff"];
/** When the lid goes, once the doors have parted. */
const POP = 1.7;
const BOX_Y = -2.05;
const WRAPPING: Wrapping = { box: "#e0356c", lid: "#f2527f", ribbon: "#ffc53a", pattern: "dots" };
const dummy = new THREE.Object3D();

export default function GiftBox({ photos, quality }: SceneProps) {
  useFraming({ fov: 30, halfWidth: 1.85, halfHeight: 3.5, centre: 0, raise: 0.35 });
  const half = useHalfWidth(1.85, 3.5);
  const prints = usePrints(photos, 1, quality.tier === "high" ? 768 : 512, 8);
  const spots = useRows(prints.length, half, half < 3 ? { centre: 0.8, across: 1.75, down: 1.72 } : { centre: 0.45, across: 1.8, down: 1.45 });
  const cards = useRef<(THREE.Group | null)[]>([]);
  const paper = useMemo(() => ({ paper: new THREE.PlaneGeometry(1, 0.6) }), []);
  useDispose(paper);
  const time = useClock();
  useFrame(() => {
    const t = time.current;
    spots.forEach((spot, i) => {
      const card = cards.current[i];
      if (!card) return;
      const p = THREE.MathUtils.clamp((t - POP - 0.15 - i * 0.16) / 1.5, 0, 1);
      const out = 1 - (1 - p) ** 3;
      card.position.set(spot.x * out, THREE.MathUtils.lerp(BOX_Y + 0.4, spot.y, out) + Math.sin(p * Math.PI) * 0.5 + Math.sin(t * 0.9 + spot.phase) * 0.06, 0.2);
      card.rotation.set(0, (1 - out) * 4 + Math.sin(t * 0.6 + spot.phase) * 0.15, Math.sin(t * 0.7 + spot.phase) * 0.04);
      card.scale.setScalar(Math.max(0.001, out));
    });
  });
  return (
    <>
      <Studio />
      <directionalLight position={[-3, 6, 6]} intensity={1.5} color="#fff2e2" castShadow shadow-mapSize={[1024, 1024]} shadow-radius={4} shadow-bias={-0.0006} shadow-normalBias={0.02}
        shadow-camera-left={-3} shadow-camera-right={3} shadow-camera-top={2} shadow-camera-bottom={-4} />
      <group position={[0, BOX_Y - 0.3, 0]} rotation-x={0.3} scale={0.85}><group rotation-y={0.5}><Present wrapping={WRAPPING} openAt={POP} /></group></group>
      {spots.map((_, i) => <group key={i} ref={(g) => void (cards.current[i] = g)}><PrintMesh print={prints[i]!} max={half < 3 ? [1.55, 1.5] : [1.6, 1.22]} gap={0.012} /></group>)}
      <Burst count={Math.round(170 * quality.particles) + 40} geometry={paper.paper} />
      <Falling geometry={paper.paper} colours={CONFETTI} count={Math.round(70 * quality.particles) + 16} area={[half * 2.8, 9, 4]} centre={[0, 0, -1]} size={0.13} speed={0.7} after={POP} />
    </>
  );
}

/** Confetti shot out of the box: once by itself, then on every tap. */
function Burst({ count, geometry }: { count: number; geometry: THREE.BufferGeometry }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const time = useClock();
  const began = useRef(POP);
  const painted = useRef(false);
  const bits = useMemo(() => {
    const random = seeded(61);
    return Array.from({ length: count }, () => {
      const angle = random() * Math.PI * 2;
      const out = random();
      return { x: Math.cos(angle) * out * 2.3, z: Math.sin(angle) * out * 1.2, up: 4.6 + random() * 3.6, spin: 4 + random() * 8, phase: random() * 6, size: 0.07 + random() * 0.07 };
    });
  }, [count]);
  useTap(0, () => void (time.current > POP + 0.6 && (began.current = time.current)));
  useFrame(() => {
    const age = time.current - began.current;
    bits.forEach((b, i) => {
      // Thrown up hard, slowed by the air, then drifting down.
      const push = 1 - Math.exp(-2.4 * Math.max(0, age));
      dummy.position.set(b.x * push + Math.sin(age * 2 + b.phase) * 0.12, BOX_Y + 0.5 + (b.up * push) / 1.3 - 0.75 * Math.max(0, age) ** 1.5, b.z * push + 0.5);
      dummy.rotation.set(age * b.spin, b.phase, age * b.spin * 0.6);
      dummy.scale.setScalar(age <= 0 || age > 5 ? 0 : b.size);
      dummy.updateMatrix();
      ref.current!.setMatrixAt(i, dummy.matrix);
      if (!painted.current) ref.current!.setColorAt(i, new THREE.Color(CONFETTI[i % CONFETTI.length]!));
    });
    painted.current = true;
    ref.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh key={count} ref={ref} args={[geometry, undefined, count]} frustumCulled={false}>
      <meshStandardMaterial roughness={0.6} side={THREE.DoubleSide} />
    </instancedMesh>
  );
}
