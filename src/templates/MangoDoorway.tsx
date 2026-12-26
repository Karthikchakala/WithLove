"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { Many, Studio, type Item } from "@/features/stage/parts";
import { Falling, Garland, joined, lathe, leafGeometry, MANGO_LEAF, painted, PETAL, PhotoLine, Rangoli, useHalfWidth, type Line } from "./festive";
import { useDispose, useFraming, usePrints } from "./kit";
import type { SceneProps } from "./registry";

const MARIGOLDS = ["#ff9416", "#ffc21c", "#ff9416", "#ffd84a"];
const NEEM = ["#ffffff", "#fff6d8", "#e9f5c8"];
const POWDER = ["#f2a516", "#c8323c", "#3f9a4a", "#ffd84a"] as const;

export default function MangoDoorway({ photos, quality }: SceneProps) {
  useFraming({ fov: 30, halfWidth: 1.85, halfHeight: 3.5, centre: 0, raise: 0.35 });
  const half = useHalfWidth(1.85, 3.5);
  const prints = usePrints(photos, 0, quality.tier === "high" ? 768 : 512, 12);
  const line = useMemo<Line>(() => ({ half, y: 1.9, sag: 0.3 }), [half]);
  const things = useMemo(() => ({ petal: leafGeometry(PETAL, 0.3), post: postGeometry() }), []);
  useDispose(things);
  const posts = useMemo<Item[]>(() => [-1, 1].map((side) => ({ at: [side * Math.min(half - 0.12, 5.4), -3.9, -0.4], scale: half > 3 ? 1.3 : 0.75 })), [half]);
  return (
    <>
      <Studio />
      <directionalLight position={[-3, 5, 6]} intensity={1.2} color="#fff0c8" />
      <Many geometry={things.post} items={posts} roughness={0.5} />
      <PhotoLine prints={prints} line={line} max={[1.4, 1.5]} colour="#7a5a2c"><Garland line={line} colours={MARIGOLDS} leaves /></PhotoLine>
      <group position={[0, prints.length ? -2 : -1.3, 0]} rotation-x={0.3} scale={prints.length ? 1 : 1.3}>
        <Rangoli colours={POWDER} size={1.6} />
        <Kalasham />
      </group>
      <Falling geometry={things.petal} colours={NEEM} count={Math.round(46 * quality.particles) + 10} area={[half * 2.6, 9, 4]} centre={[0, 0, -1]} size={0.09} speed={0.35} />
    </>
  );
}

/** A turned wooden pillar, painted in bands. */
function postGeometry() {
  const band = (from: number, to: number, radius: number, colour: string) => painted(new THREE.CylinderGeometry(radius, radius, to - from, 20).translate(0, (from + to) / 2, 0), colour);
  return joined([
    band(0, 0.5, 0.3, "#8a2f22"), band(0.5, 0.62, 0.34, "#e2a63a"), band(0.62, 5.4, 0.2, "#a8402b"),
    ...[1.6, 2.8, 4].flatMap((y) => [band(y, y + 0.1, 0.225, "#e2a63a"), band(y + 0.1, y + 0.24, 0.23, "#2f7a4a"), band(y + 0.24, y + 0.34, 0.225, "#e2a63a")]),
    band(5.4, 5.52, 0.34, "#e2a63a"), band(5.52, 7.5, 0.3, "#8a2f22"),
  ]);
}

/** The brass pot of plenty: mango leaves at its mouth and a coconut on top. */
function Kalasham() {
  const things = useMemo(
    () => ({
      pot: lathe([[0, 0], [0.3, 0], [0.34, 0.05], [0.3, 0.1], [0.5, 0.22], [0.66, 0.44], [0.68, 0.62], [0.58, 0.84], [0.4, 0.98], [0.32, 1.04], [0.33, 1.12], [0.46, 1.2], [0.47, 1.23], [0.4, 1.22], [0.3, 1.14]], 48),
      coconut: lathe([[0, 0], [0.24, 0.05], [0.36, 0.2], [0.38, 0.36], [0.31, 0.54], [0.18, 0.7], [0.08, 0.84], [0.03, 1.02], [0, 1.04]], 24),
      leaf: leafGeometry(MANGO_LEAF, 0.28),
      dot: new THREE.SphereGeometry(1, 12, 8),
      thread: new THREE.TorusGeometry(1, 0.022, 6, 48).rotateX(Math.PI / 2),
    }),
    [],
  );
  useDispose(things);
  const leaves = useMemo<Item[]>(
    () => Array.from({ length: 9 }, (_, i) => {
      const angle = (i / 9) * Math.PI * 2 + 0.2;
      return { at: [Math.cos(angle) * 0.3, 1.14, Math.sin(angle) * 0.3], scale: [1.15, 0.72, 0.9], colour: i % 2 ? "#3f8f3a" : "#58a544", up: new THREE.Vector3(-Math.cos(angle), -0.75, -Math.sin(angle)).normalize() };
    }),
    [],
  );
  const dots = useMemo<Item[]>(
    () => [
      ...Array.from({ length: 24 }, (_, i): Item => {
        const angle = (i / 24) * Math.PI * 2;
        return { at: [Math.cos(angle) * 0.675, 0.53, Math.sin(angle) * 0.675], scale: 0.03, colour: i % 2 ? "#c8202f" : "#fff6e4" };
      }),
      // Turmeric and kumkum on the front of the pot and the coconut.
      { at: [0, 0.72, 0.625], scale: [0.09, 0.09, 0.03], colour: "#ffc928" },
      { at: [0, 0.72, 0.645], scale: [0.045, 0.045, 0.03], colour: "#c4142a" },
      { at: [0, 1.52, 0.375], scale: [0.075, 0.09, 0.03], colour: "#ffc928" },
      { at: [0, 1.52, 0.395], scale: [0.035, 0.045, 0.03], colour: "#c4142a" },
    ],
    [],
  );
  return (
    <group>
      <mesh geometry={things.pot}><meshStandardMaterial color="#e3a23a" metalness={0.92} roughness={0.24} side={THREE.DoubleSide} /></mesh>
      {[0.4, 0.66].map((y) => <mesh key={y} geometry={things.thread} position-y={y} scale={[y < 0.5 ? 0.645 : 0.675, 1.4, y < 0.5 ? 0.645 : 0.675]}><meshStandardMaterial color="#c4142a" roughness={0.6} /></mesh>)}
      <mesh geometry={things.coconut} position-y={1.14}><meshStandardMaterial color="#a8713c" roughness={0.75} /></mesh>
      <Many geometry={things.leaf} items={leaves} roughness={0.45} painted={false} twoSided />
      <Many geometry={things.dot} items={dots} roughness={0.5} painted={false} />
    </group>
  );
}
