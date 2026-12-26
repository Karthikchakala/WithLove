"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { createGlowMaterial } from "@/features/stage/billboards";
import { seeded, Studio } from "@/features/stage/parts";
import { Falling, useClock, useHalfWidth, useRows, useTap } from "./festive";
import { Glow, PrintMesh, useDispose, useFraming, usePrints } from "./kit";
import type { SceneProps } from "./registry";

const CONFETTI = ["#ff4f81", "#ffb921", "#3fb8af", "#7b5be6", "#ff7a3d", "#4aa3ff"];
/** When the lid goes, once the doors have parted. */
const POP = 1.7;
const BOX_Y = -2.05;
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
      <directionalLight position={[-3, 6, 6]} intensity={1.3} color="#fff2e2" />
      <Box />
      {spots.map((_, i) => <group key={i} ref={(g) => void (cards.current[i] = g)}><PrintMesh print={prints[i]!} max={half < 3 ? [1.55, 1.5] : [1.6, 1.22]} gap={0.012} /></group>)}
      <Burst count={Math.round(170 * quality.particles) + 40} geometry={paper.paper} />
      <Falling geometry={paper.paper} colours={CONFETTI} count={Math.round(70 * quality.particles) + 16} area={[half * 2.8, 9, 4]} centre={[0, 0, -1]} size={0.13} speed={0.7} after={POP} />
    </>
  );
}

const BLUSH = <meshStandardMaterial color="#f0427a" roughness={0.42} />;
const RIBBON = <meshStandardMaterial color="#ffc53a" roughness={0.3} metalness={0.35} side={THREE.DoubleSide} />;

function Box() {
  const things = useMemo(() => {
    // A flat ribbon following a loop, for each half of the bow.
    const loop = new THREE.CatmullRomCurve3([[0, 0], [0.22, 0.24], [0.5, 0.3], [0.58, 0.12], [0.34, 0]].map(([x, y]) => new THREE.Vector3(x, y, 0)), true);
    const position: number[] = [];
    const index: number[] = [];
    const points = loop.getPoints(32);
    points.forEach((p, i) => {
      const wide = 0.05 + 0.1 * Math.min(1, p.length() * 2.5);
      position.push(p.x, p.y, -wide, p.x, p.y, wide);
      if (i < points.length - 1) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    });
    const bow = new THREE.BufferGeometry();
    bow.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    bow.setIndex(index);
    bow.computeVertexNormals();
    return {
      base: new RoundedBoxGeometry(1.5, 1.05, 1.5, 3, 0.05), lid: new RoundedBoxGeometry(1.62, 0.3, 1.62, 3, 0.05),
      strip: new THREE.BoxGeometry(1, 1, 1), bow, knot: new THREE.SphereGeometry(0.1, 16, 12), glow: createGlowMaterial("#fff0b0"),
    };
  }, []);
  useDispose(things);
  const box = useRef<THREE.Group>(null);
  const lid = useRef<THREE.Group>(null);
  const light = useRef<THREE.Group>(null);
  const time = useClock();
  useFrame(() => {
    const t = time.current;
    // It rattles, then the lid flies off and lands beside the box.
    const rattle = t < POP ? Math.max(0, Math.sin(t * 5)) * Math.sin(t * 46) * 0.035 : 0;
    const p = THREE.MathUtils.clamp((t - POP) / 1.1, 0, 1);
    box.current!.rotation.set(0.16, 0.55, rattle);
    box.current!.scale.set(1, 1 - 0.12 * Math.sin(Math.min(1, p * 4) * Math.PI), 1);
    lid.current!.position.set(p * 1.15, 0.62 + Math.sin(p * Math.PI) * 2.3 - p * 0.72, p * 0.95);
    lid.current!.rotation.set(p * 0.35, 0, -p * (Math.PI * 2 + 1.1));
    light.current!.scale.setScalar(p > 0 ? 0.8 + 0.6 * Math.exp(-2 * (t - POP)) : 0.001);
  });
  return (
    <group position={[0, BOX_Y, 0]}>
      <group ref={box}>
        <mesh geometry={things.base}>{BLUSH}</mesh>
        <mesh geometry={things.strip} scale={[0.26, 1.06, 1.52]}>{RIBBON}</mesh>
        <mesh geometry={things.strip} scale={[1.52, 1.06, 0.26]}>{RIBBON}</mesh>
        <mesh geometry={things.strip} position-y={0.522} scale={[1.32, 0.02, 1.32]}><meshBasicMaterial color="#fff3c8" toneMapped={false} /></mesh>
        <group ref={lid}>
          <mesh geometry={things.lid}><meshStandardMaterial color="#ff6193" roughness={0.42} /></mesh>
          <mesh geometry={things.strip} scale={[0.28, 0.32, 1.64]}>{RIBBON}</mesh>
          <mesh geometry={things.strip} scale={[1.64, 0.32, 0.28]}>{RIBBON}</mesh>
          <group position-y={0.16}>
            {[0, Math.PI].map((turn) => <mesh key={turn} geometry={things.bow} rotation-y={turn - 0.5} scale={1.1}>{RIBBON}</mesh>)}
            <mesh geometry={things.knot} position-y={0.06}>{RIBBON}</mesh>
          </group>
        </group>
      </group>
      <group ref={light} position={[0, 0.7, 0.4]}><Glow material={things.glow} size={[4, 3.4]} strength={0.85} /></group>
    </group>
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
