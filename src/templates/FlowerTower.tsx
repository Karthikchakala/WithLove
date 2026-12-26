"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { Many, Studio, type Item } from "@/features/stage/parts";
import { Falling, flowerGeometry, Garland, lathe, leafGeometry, PhotoLine, useClock, useHalfWidth, type Line } from "./festive";
import { useDispose, useDrag, useFraming, usePrints } from "./kit";
import type { SceneProps } from "./registry";

const GARLAND = ["#ff8a12", "#ffc21c", "#ff8a12", "#e0317a"];
const GOLD = ["#f6c544", "#e8a926", "#ffdf7a"];
/** One ring of flowers per tier, widest at the bottom. */
const TIERS = ["#ff8a12", "#e0317a", "#ffc81f", "#fff4e0", "#ff8a12", "#c2256e", "#ffd23a", "#f2652a", "#e0317a", "#ffc81f"];
const JAMMI = [0.05, 0.3, 0.4, 0.3, 0.05];

export default function FlowerTower({ photos, quality }: SceneProps) {
  useFraming({ fov: 30, halfWidth: 1.85, halfHeight: 3.5, centre: 0, raise: 0.35 });
  const half = useHalfWidth(1.85, 3.5);
  const prints = usePrints(photos, 0, quality.tier === "high" ? 768 : 512, 12);
  const line = useMemo<Line>(() => ({ half, y: 1.9, sag: 0.3 }), [half]);
  const leaf = useMemo(() => ({ leaf: leafGeometry(JAMMI, 0.2) }), []);
  useDispose(leaf);
  const has = prints.length > 0;
  return (
    <>
      <Studio />
      <directionalLight position={[-3, 5, 6]} intensity={1.3} color="#ffe2b8" />
      <PhotoLine prints={prints} line={line} max={[1.4, 1.45]} colour="#7a3a2c"><Garland line={line} colours={GARLAND} /></PhotoLine>
      <group position-y={has ? -2.15 : -1.75} rotation-x={0.16} scale={has ? 1 : 1.4}>
        <Tower />
        {half > 4 && [-1, 1].map((side) => <group key={side} position={[side * 2.9, -0.1, -0.8]} scale={0.62}><Tower /></group>)}
      </group>
      <Falling geometry={leaf.leaf} colours={GOLD} count={Math.round(60 * quality.particles) + 14} area={[half * 2.6, 9, 4]} centre={[0, 0, -0.6]} size={0.15} speed={0.5} metalness={0.8} />
    </>
  );
}

function Tower() {
  const things = useMemo(() => ({ flower: flowerGeometry(3, 9), plate: lathe([[0, 0], [1.1, 0], [1.3, 0.1], [1.34, 0.17], [1.28, 0.16], [1.05, 0.07], [0, 0.07]], 48), core: new THREE.ConeGeometry(0.95, 2.05, 24) }), []);
  useDispose(things);
  const flowers = useMemo<Item[]>(
    () => TIERS.flatMap((colour, tier) => {
      const t = tier / (TIERS.length - 1);
      const radius = THREE.MathUtils.lerp(1, 0.16, t);
      const count = Math.max(5, Math.round((radius * Math.PI * 2) / 0.235));
      return Array.from({ length: count }, (_, i): Item => {
        const angle = ((i + (tier % 2) / 2) / count) * Math.PI * 2;
        return { at: [Math.cos(angle) * radius, 0.2 + tier * 0.2, Math.sin(angle) * radius], scale: 0.17, colour, up: new THREE.Vector3(Math.cos(angle), 0.55, Math.sin(angle)).normalize(), spin: i };
      });
    }).concat({ at: [0, 2.12, 0], scale: 0.2, colour: "#ffc81f" }),
    [],
  );
  const spinner = useRef<THREE.Group>(null);
  const time = useClock();
  const drag = useDrag();
  useFrame((_, frame) => void (spinner.current!.rotation.y = time.current * 0.22 + drag(Math.min(frame, 0.05))));
  return (
    <group ref={spinner}>
      <mesh geometry={things.plate}><meshStandardMaterial color="#e0a03a" metalness={0.9} roughness={0.25} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={things.core} position-y={1.1}><meshStandardMaterial color="#3d6b2c" roughness={0.9} /></mesh>
      <Many geometry={things.flower} items={flowers} roughness={0.75} twoSided />
    </group>
  );
}
