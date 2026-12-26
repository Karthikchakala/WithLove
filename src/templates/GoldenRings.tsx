"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { createGlowMaterial } from "@/features/stage/billboards";
import { Studio } from "@/features/stage/parts";
import { Falling, leafGeometry, PETAL, useClock, useHalfWidth } from "./festive";
import { Glow, PrintMesh, useDispose, useDrag, useFraming, usePrints, type Print } from "./kit";
import type { SceneProps } from "./registry";

const ROSES = ["#e02a4f", "#f4567a", "#ff8fa6", "#c4163c", "#ffc4cf"];

export default function GoldenRings({ photos, quality }: SceneProps) {
  useFraming({ fov: 30, halfWidth: 1.85, halfHeight: 3.5, centre: 0, raise: 0.35 });
  const half = useHalfWidth(1.85, 3.5);
  const prints = usePrints(photos, 0, quality.tier === "high" ? 768 : 512, 10);
  const petal = useMemo(() => ({ petal: leafGeometry(PETAL, 0.4, 0.1) }), []);
  useDispose(petal);
  // One circle of photos above the rings; a second below once there are enough.
  const above = prints.length > 3 ? prints.slice(0, Math.ceil(prints.length / 2)) : prints;
  const below = prints.length > 3 ? prints.slice(Math.ceil(prints.length / 2)) : [];
  const radius = half > 3 ? 2.3 : 1.15;
  return (
    <>
      <Studio />
      <directionalLight position={[-3, 5, 6]} intensity={1.6} color="#ffe6c8" />
      <pointLight position={[2.5, -1, 3]} intensity={8} color="#ff7a90" />
      <group position-y={prints.length ? (half > 3 ? -0.5 : -0.32) : 0.1} scale={prints.length ? 0.82 : 1.25}><Rings /></group>
      <Circle prints={above} y={half > 3 ? 0.95 : 1.3} radius={radius} way={1} />
      <Circle prints={below} y={half > 3 ? -1.9 : -1.82} radius={radius} way={-1} />
      <Falling geometry={petal.petal} colours={ROSES} count={Math.round(80 * quality.particles) + 20} area={[half * 2.8, 9.5, 5]} centre={[0, 0, -0.8]} size={0.19} speed={0.55} />
    </>
  );
}

function Rings() {
  const things = useMemo(
    () => ({
      // Slightly domed outside and flat inside, like a real band.
      band: new THREE.LatheGeometry(Array.from({ length: 25 }, (_, i) => {
        const a = (i / 24) * Math.PI * 2;
        return new THREE.Vector2(0.78 + Math.max(-0.045, Math.cos(a) * 0.075), Math.sin(a) * 0.12);
      }), 96).rotateX(Math.PI / 2),
      stone: new THREE.LatheGeometry([[0, -0.2], [0.21, 0.02], [0.21, 0.045], [0.13, 0.12], [0, 0.12]].map(([x, y]) => new THREE.Vector2(x, y)), 8).toNonIndexed(),
      prong: new THREE.CylinderGeometry(0.1, 0.05, 0.16, 8, 1, true),
      glow: createGlowMaterial("#ffe9c4"),
      shine: createGlowMaterial("#ffd9a0"),
    }),
    [],
  );
  things.stone.computeVertexNormals();
  useDispose(things);
  const pair = useRef<THREE.Group>(null);
  const sparkle = useRef<THREE.Group>(null);
  const time = useClock();
  const drag = useDrag();
  useFrame((_, frame) => {
    const t = time.current;
    pair.current!.rotation.set(Math.sin(t * 0.5) * 0.1, Math.sin(t * 0.35) * 0.55 + drag(Math.min(frame, 0.05)), Math.sin(t * 0.4) * 0.05);
    sparkle.current!.scale.setScalar(0.5 + 0.8 * Math.max(0, Math.sin(t * 1.4)) ** 6);
  });
  const gold = <meshStandardMaterial color="#f0b64a" metalness={1} roughness={0.14} side={THREE.DoubleSide} />;
  const rose = <meshStandardMaterial color="#e9a07c" metalness={1} roughness={0.14} side={THREE.DoubleSide} />;
  return (
    <>
      <Glow material={things.shine} size={[5, 5]} strength={0.45} z={-1.4} />
      <group ref={pair}>
        <mesh geometry={things.band} position-x={-0.42} rotation={[0.35, 0.35, 0]} scale={1.05}>{gold}</mesh>
        <group position-x={0.42} rotation={[-0.45, -0.5, -0.25]} scale={0.88}>
          <mesh geometry={things.band}>{rose}</mesh>
          <group position-y={1.02}>
            <mesh geometry={things.prong} position-y={-0.09}>{rose}</mesh>
            <mesh geometry={things.stone} position-y={0.08}><meshPhysicalMaterial color="#f4fbff" metalness={0.25} roughness={0} flatShading clearcoat={1} emissive="#bcd9ff" emissiveIntensity={0.18} /></mesh>
            <group ref={sparkle} position-y={0.16}><Glow material={things.glow} size={[0.9, 0.9]} strength={1} z={0.2} /></group>
          </group>
        </group>
      </group>
    </>
  );
}

/** Photos going round, facing out. They turn towards the viewer as they reach the front. */
function Circle({ prints, y, radius, way }: { prints: readonly Print[]; y: number; radius: number; way: 1 | -1 }) {
  const cards = useRef<(THREE.Group | null)[]>([]);
  const time = useClock();
  const drag = useDrag();
  useFrame((_, frame) => {
    const turn = way * (time.current * 0.26) + drag(Math.min(frame, 0.05));
    cards.current.forEach((card, i) => {
      if (!card) return;
      const angle = turn + (i / prints.length) * Math.PI * 2;
      // One or two photos sway at the front instead, so they are never hidden behind.
      const at = prints.length < 3 ? Math.sin(time.current * 0.4) * 0.3 + (i - (prints.length - 1) / 2) * 1.7 : angle;
      card.position.set(Math.sin(at) * radius, y + Math.sin(time.current * 0.8 + i * 2) * 0.05, Math.cos(at) * radius * 0.8);
      card.rotation.y = Math.sin(at) * 0.75;
    });
  });
  const max: [number, number] = radius > 2 ? [1.5, 1.35] : [1.25, 1.25];
  return prints.map((print, i) => <group key={i} ref={(g) => void (cards.current[i] = g)}><PrintMesh print={print} max={max} gap={0.012} /></group>);
}
