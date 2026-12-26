"use client";

import { useFrame } from "@react-three/fiber";
import { useCallback, useMemo, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { createGlowMaterial } from "@/features/stage/billboards";
import { seeded, Studio } from "@/features/stage/parts";
import { joined, painted, useClock, useHalfWidth, useTap } from "./festive";
import { fitText, Glow, PrintMesh, siteFont, useDispose, useDrawing, useDrag, useFraming, usePrints, type Print } from "./kit";
import type { SceneProps } from "./registry";

const STAY = 4.6;
const { clamp, damp, smootherstep } = THREE.MathUtils;

export default function RecordRoom({ photos, quality, spell }: SceneProps) {
  useFraming({ fov: 30, halfWidth: 1.85, halfHeight: 3.5, centre: 0, raise: 0.35 });
  const wide = useHalfWidth(1.85, 3.5) > 3;
  const prints = usePrints(photos, 2, quality.tier === "high" ? 768 : 512, 8);
  return (
    <>
      <Studio />
      <directionalLight position={[3, 6, 5]} intensity={1.4} color="#ffe0b0" />
      <Room wide={wide} />
      <group position={wide ? [1.75, -1.05, 0] : [0, -0.35, -0.4]} scale={wide ? 1.12 : 1}><Crate prints={prints} /></group>
      <group position={wide ? [-1.95, -1.25, 0] : [0, -1.75, 0.5]} rotation-x={wide ? 0.62 : 0.72} scale={wide ? 1.05 : 0.92}><Turntable name={spell ?? ""} segments={quality.segments} /></group>
      <Notes count={Math.round(14 * quality.particles) + 5} from={wide ? -1.95 : 0} />
    </>
  );
}

/** A warm lamp and a few bars of light on the wall. */
function Room({ wide }: { wide: boolean }) {
  const things = useMemo(() => ({
    lamp: createGlowMaterial("#ffb45e"),
    shelf: new THREE.BoxGeometry(16, 0.12, 3.4),
    plant: joined(Array.from({ length: 11 }, (_, i) => {
      const leaf = new THREE.SphereGeometry(0.5, 8, 6).scale(0.2, 0.62, 0.05).translate(0, 0.55, 0);
      return painted(leaf.rotateX(0.35 + (i % 3) * 0.28).rotateY(i * 2.4), ["#3f8f56", "#57a866", "#2f7a48"][i % 3]!);
    }).concat(painted(new THREE.CylinderGeometry(0.24, 0.18, 0.36, 20).translate(0, -0.12, 0), "#f0e3d0"))),
  }), []);
  useDispose(things);
  const glow = useRef<THREE.Group>(null);
  const time = useClock();
  useFrame(() => void glow.current!.scale.setScalar(1 + 0.02 * Math.sin(time.current * 1.1)));
  return (
    <>
      <group ref={glow} position={[wide ? 1.7 : 0.4, 1, -3]}><Glow material={things.lamp} size={[wide ? 13 : 8, 9]} strength={0.55} /></group>
      <mesh geometry={things.shelf} position={[0, wide ? -2.12 : -2.62, -0.2]}><meshStandardMaterial color="#6b3a22" roughness={0.5} /></mesh>
      {wide && [-1, 1].map((side) => <mesh key={side} geometry={things.plant} position={[side * 4.7, -1.76, -0.6]} scale={1.25}><meshStandardMaterial vertexColors roughness={0.7} side={THREE.DoubleSide} /></mesh>)}
    </>
  );
}

/** A wooden crate of sleeves. One at a time slides up, comes forward to be seen, then goes to the back. */
function Crate({ prints }: { prints: readonly Print[] }) {
  const things = useMemo(() => {
    const slat = (y: number, z: number) => new RoundedBoxGeometry(2.1, 0.24, 0.07, 1, 0.02).translate(0, y, z);
    const end = (x: number, y: number) => new RoundedBoxGeometry(0.07, 0.24, 0.95, 1, 0.02).translate(x, y, 0);
    return {
      wood: joined([slat(-0.62, 0.45), slat(-0.34, 0.45), slat(-0.62, -0.45), slat(-0.34, -0.45), end(-1.02, -0.62), end(-1.02, -0.34), end(1.02, -0.62), end(1.02, -0.34), new THREE.BoxGeometry(2.05, 0.05, 0.9).translate(0, -0.76, 0)]),
      sleeve: new RoundedBoxGeometry(1.62, 1.4, 0.035, 1, 0.015),
      vinyl: new THREE.CylinderGeometry(0.66, 0.66, 0.012, 48).rotateX(Math.PI / 2),
    };
  }, []);
  useDispose(things);
  const count = prints.length;
  const sleeves = useRef<(THREE.Group | null)[]>([]);
  const discs = useRef<(THREE.Mesh | null)[]>([]);
  const pick = useRef({ at: 0, began: 1.2 });
  const time = useClock();
  const drag = useDrag();
  const pulled = useRef(0);
  const next = (by: number) => {
    if (time.current - pick.current.began > 1.1) pick.current = { at: pick.current.at + by, began: time.current };
  };
  useTap(0, () => next(1));
  useFrame((_, frame) => {
    const delta = Math.min(frame, 0.05);
    const t = time.current;
    const offset = drag(delta);
    // A swipe leafs through them either way.
    if (Math.abs(offset - pulled.current) > 0.55) {
      next(offset > pulled.current ? -1 : 1);
      pulled.current = offset;
    } else if (t - pick.current.began > STAY) {
      next(1);
      pulled.current = offset;
    }
    const { at, began } = pick.current;
    const now = ((at % count) + count) % count;
    const up = smootherstep(t - began, 0, 1);
    sleeves.current.forEach((sleeve, i) => {
      if (!sleeve) return;
      const place = (i - now + count) % count;
      const deep = place * (0.62 / count);
      const front = i === now ? up : 0;
      const swift = 6;
      sleeve.position.set(
        damp(sleeve.position.x, Math.sin(i * 2.1) * 0.03 * (1 - front), swift, delta),
        damp(sleeve.position.y, front ? 1.12 + Math.sin(t * 0.9) * 0.03 : 0.2 + place * 0.035, swift, delta),
        damp(sleeve.position.z, front ? 0.55 : 0.3 - deep, swift, delta),
      );
      sleeve.rotation.x = damp(sleeve.rotation.x, front ? -0.02 : -0.16, swift, delta);
      sleeve.rotation.y = damp(sleeve.rotation.y, front ? Math.sin(t * 0.7) * 0.14 : 0, swift, delta);
      const disc = discs.current[i]!;
      // The record peeks out of the one being shown.
      disc.position.x = damp(disc.position.x, front ? 0.42 : 0, 3, delta);
      disc.visible = disc.position.x > 0.01;
    });
  });
  return (
    <>
      <mesh geometry={things.wood}><meshStandardMaterial color="#c58a4e" roughness={0.65} /></mesh>
      {prints.map((print, i) => (
        <group key={i} ref={(g) => void (sleeves.current[i] = g)} position={[0, 0.2, 0.3 - i * 0.08]} rotation-x={-0.16}>
          <mesh ref={(m) => void (discs.current[i] = m)} geometry={things.vinyl} position-z={-0.03}><meshStandardMaterial color="#17131c" roughness={0.3} /></mesh>
          <mesh geometry={things.sleeve}><meshStandardMaterial color={["#d9574a", "#e8a33c", "#3f8f8a", "#5b62a8"][i % 4]} roughness={0.7} /></mesh>
          <PrintMesh print={print} max={[1.54, 1.32]} gap={0.024} />
        </group>
      ))}
    </>
  );
}

function Turntable({ name, segments }: { name: string; segments: number }) {
  const things = useMemo(() => {
    // Fine rings, a shade apart, catch the light like grooves.
    const groove = Array.from({ length: 23 }, (_, i): [number, number] => [0.3 + i * 0.026, i % 2 ? 0.012 : 0.006]);
    return {
      body: new RoundedBoxGeometry(2.5, 0.24, 1.85, 3, 0.06),
      plate: new THREE.CylinderGeometry(0.93, 0.95, 0.06, segments),
      record: new THREE.LatheGeometry([[0, 0.008], ...groove, [0.89, 0]].map(([x, y]) => new THREE.Vector2(x, y)), segments),
      label: new THREE.CircleGeometry(0.29, 40).rotateX(-Math.PI / 2),
      metal: joined([new THREE.CylinderGeometry(0.02, 0.02, 0.08, 10).translate(-0.3, 0.2, 0), new THREE.CylinderGeometry(0.11, 0.12, 0.09, 24).translate(0.98, 0.16, -0.62), new THREE.CylinderGeometry(0.07, 0.07, 0.05, 20).translate(1.0, 0.145, 0.62), new THREE.CylinderGeometry(0.045, 0.045, 0.05, 20).translate(1.0, 0.145, 0.38)]),
      arm: joined([new THREE.CylinderGeometry(0.02, 0.02, 1.02, 8).rotateX(Math.PI / 2).translate(0, 0, 0.45), new THREE.BoxGeometry(0.07, 0.05, 0.16).translate(0, -0.015, 1.0), new THREE.CylinderGeometry(0.05, 0.05, 0.14, 14).rotateX(Math.PI / 2).translate(0, 0, -0.13)]),
    };
  }, [segments]);
  useDispose(things);
  const paint = useCallback((c: CanvasRenderingContext2D, w: number, h: number) => {
    c.fillStyle = "#e2503f";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "#ffd99a";
    c.lineWidth = w * 0.012;
    c.beginPath();
    c.arc(w / 2, h / 2, w * 0.44, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = "#fff3dc";
    c.textAlign = "center";
    fitText(c, "Side A, for", siteFont("body"), w * 0.5, w * 0.085);
    c.fillText("Side A, for", w / 2, h * 0.3);
    fitText(c, name, siteFont("display"), w * 0.72, w * 0.19);
    c.fillText(name, w / 2, h * 0.78);
  }, [name]);
  const map = useDrawing(512, 512, paint);
  const spin = useRef<THREE.Group>(null);
  const arm = useRef<THREE.Group>(null);
  const time = useClock();
  useFrame((_, frame) => {
    const delta = Math.min(frame, 0.05);
    const t = time.current;
    // Up to speed first, then the needle comes across and creeps inwards.
    spin.current!.rotation.y -= delta * 2.6 * clamp(t / 1.5, 0, 1);
    const across = smootherstep(t, 1, 2.4);
    arm.current!.rotation.y = -0.05 - across * (0.43 + 0.16 * Math.sin(t * 0.05)) + Math.sin(t * 2.6) * 0.004;
    arm.current!.rotation.x = 0.07 * smootherstep(t, 2.4, 2.9);
  });
  return (
    <>
      <mesh geometry={things.body}><meshStandardMaterial color="#8a4a28" roughness={0.4} /></mesh>
      <group ref={spin} position={[-0.3, 0.15, 0]}>
        <mesh geometry={things.plate}><meshStandardMaterial color="#c9ccd4" metalness={0.85} roughness={0.3} /></mesh>
        <mesh geometry={things.record} position-y={0.04}><meshStandardMaterial color="#15121a" roughness={0.28} metalness={0.25} flatShading side={THREE.DoubleSide} /></mesh>
        <mesh geometry={things.label} position-y={0.056}><meshStandardMaterial map={map} roughness={0.7} /></mesh>
      </group>
      <mesh geometry={things.metal}><meshStandardMaterial color="#e6d3a4" metalness={0.9} roughness={0.25} /></mesh>
      <group ref={arm} position={[0.98, 0.25, -0.62]}><mesh geometry={things.arm}><meshStandardMaterial color="#e9e6ee" metalness={0.8} roughness={0.25} /></mesh></group>
    </>
  );
}

function Notes({ count, from }: { count: number; from: number }) {
  const things = useMemo(() => ({
    note: joined([
      new THREE.CircleGeometry(0.5, 18).scale(0.3, 0.22, 1).rotateZ(0.35).translate(-0.02, 0, 0),
      new THREE.PlaneGeometry(0.05, 0.95).translate(0.23, 0.5, 0),
      new THREE.ShapeGeometry(new THREE.Shape([[0.21, 0.98], [0.52, 0.72], [0.5, 0.46], [0.21, 0.76]].map(([x, y]) => new THREE.Vector2(x, y)))),
    ]),
  }), []);
  useDispose(things);
  const ref = useRef<THREE.InstancedMesh>(null);
  const notes = useMemo(() => {
    const random = seeded(12);
    return Array.from({ length: count }, (_, i) => ({ x: (random() - 0.5) * 2.2, born: i / count, sway: 0.3 + random() * 0.4, phase: random() * 6, size: 0.16 + random() * 0.14, colour: ["#ffd27a", "#ff8f6b", "#8fe0cf"][i % 3]! }));
  }, [count]);
  const time = useClock();
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const done = useRef<unknown>(null);
  useFrame(() => {
    notes.forEach((n, i) => {
      const life = (time.current / 7 + n.born) % 1;
      const y = -1.6 + life * 4.4;
      // Rising at the sides, so they never cross the photo.
      const side = n.x < 0 ? -1 : 1;
      dummy.position.set(from + n.x + side * life * 1.1 + Math.sin(time.current * 0.9 + n.phase) * n.sway * 0.4, y, -0.9);
      dummy.rotation.set(0, 0, Math.sin(time.current + n.phase) * 0.25);
      dummy.scale.setScalar(n.size * Math.min(1, life * 6, (1 - life) * 5) * (time.current < 1.6 ? 0 : 1));
      dummy.updateMatrix();
      ref.current!.setMatrixAt(i, dummy.matrix);
      if (done.current !== notes) ref.current!.setColorAt(i, new THREE.Color(n.colour));
    });
    if (done.current !== notes) ref.current!.instanceColor!.needsUpdate = true;
    done.current = notes;
    ref.current!.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh key={count} ref={ref} args={[things.note, undefined, count]} frustumCulled={false}><meshBasicMaterial side={THREE.DoubleSide} toneMapped={false} /></instancedMesh>;
}
