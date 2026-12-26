"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { createGlowMaterial } from "@/features/stage/billboards";
import { Many, seeded, Studio, type Item } from "@/features/stage/parts";
import { joined, painted, useClock, useHalfWidth } from "./festive";
import { Glow, PrintMesh, useDispose, useDrag, useFraming, usePrints } from "./kit";
import type { SceneProps } from "./registry";

const RADIUS = 1.32;
const CENTRE = -0.72;
const UP = new THREE.Vector3(0, 1, 0);

/** Low, rolling hills. The same everywhere it's asked, so things stand on the ground. */
const height = (d: THREE.Vector3) => 0.055 * (Math.sin(d.x * 5 + 1) * Math.cos(d.y * 4.3 + 2) + Math.sin(d.z * 6.1 + d.x * 2.2) * 0.8 + Math.cos(d.y * 7.7 - d.z * 3) * 0.45);
const ground = (d: THREE.Vector3) => RADIUS * (1 + Math.max(-0.012, height(d)));

export default function TinyPlanet({ photos, quality }: SceneProps) {
  useFraming({ fov: 30, halfWidth: 1.95, halfHeight: 3.5, centre: 0, raise: 0.35 });
  const half = useHalfWidth(1.95, 3.5);
  const given = usePrints(photos, 3, quality.tier === "high" ? 768 : 512, 8);
  // Few photos go round twice, so one is always near the top.
  const stops = useMemo(() => (given.length < 5 ? [...given, ...given] : given), [given]);
  const time = useClock();
  const drag = useDrag();
  const planet = useRef<THREE.Group>(null);
  const cards = useRef<(THREE.Group | null)[]>([]);
  useFrame((_, frame) => {
    const turn = time.current * 0.16 - drag(Math.min(frame, 0.05));
    planet.current!.rotation.z = turn;
    cards.current.forEach((card, i) => {
      if (!card || i >= stops.length) return;
      // The one at the top is biggest; those going over the edge shrink away.
      const angle = turn + (i / stops.length) * Math.PI * 2;
      const top = Math.max(0, Math.cos(angle));
      card.scale.setScalar(0.42 + 0.58 * top ** 1.2);
    });
  });
  const wide = half > 3;
  return (
    <>
      <Studio />
      <directionalLight position={[-4, 5, 5]} intensity={2} color="#fff0d8" />
      <Stars count={Math.round(240 * quality.particles) + 60} half={half} />
      <group position-y={CENTRE} scale={wide ? 1.05 : 1}>
        <Air />
        <group ref={planet}>
          <Ground detail={quality.tier === "low" ? 14 : 24} />
          <Landscape />
          {stops.map((print, i) => (
            <group key={i} rotation-z={(i / stops.length) * Math.PI * 2}>
              <group position-y={RADIUS + 0.02}>
                <group ref={(g) => void (cards.current[i] = g)}><Signpost><PrintMesh print={print} max={[1.36, 1.22]} gap={0.03} /></Signpost></group>
              </group>
            </group>
          ))}
        </group>
        <Orbiters />
      </group>
    </>
  );
}

function Signpost({ children }: { children: React.ReactNode }) {
  const things = useMemo(() => ({ post: joined([-0.36, 0.36].map((x) => new THREE.CylinderGeometry(0.028, 0.034, 0.62, 8).translate(x, 0.24, -0.02))) }), []);
  useDispose(things);
  return (
    <>
      <mesh geometry={things.post}><meshStandardMaterial color="#8a5a36" roughness={0.85} /></mesh>
      <group position-y={0.98}>{children}</group>
    </>
  );
}

function Ground({ detail }: { detail: number }) {
  const things = useMemo(() => {
    const ball = new THREE.IcosahedronGeometry(1, detail);
    const at = ball.getAttribute("position");
    const colour = new Float32Array(at.count * 3);
    const [sea, sand, grass, wood, d, mix] = [new THREE.Color("#3fa7e0"), new THREE.Color("#f3dc9c"), new THREE.Color("#86cf62"), new THREE.Color("#4fa655"), new THREE.Vector3(), new THREE.Color()];
    const middle = new THREE.Vector3();
    // Coloured by whole triangle, for a clean cut-paper look.
    for (let i = 0; i < at.count; i += 3) {
      middle.set(0, 0, 0);
      for (let k = 0; k < 3; k++) middle.add(d.fromBufferAttribute(at, i + k).normalize());
      const h = height(middle.normalize());
      if (h < -0.012) mix.copy(sea);
      else if (h < 0.002) mix.copy(sand);
      else mix.lerpColors(grass, wood, THREE.MathUtils.clamp(h * 14, 0, 1));
      for (let k = 0; k < 3; k++) {
        d.fromBufferAttribute(at, i + k).normalize();
        d.multiplyScalar(ground(d));
        at.setXYZ(i + k, d.x, d.y, d.z);
        mix.toArray(colour, (i + k) * 3);
      }
    }
    ball.setAttribute("color", new THREE.BufferAttribute(colour, 3));
    ball.computeVertexNormals();
    return { ball };
  }, [detail]);
  useDispose(things);
  return <mesh geometry={things.ball}><meshStandardMaterial vertexColors roughness={0.8} flatShading /></mesh>;
}

/** Trees, houses and hills, standing straight out from the ground. */
function Landscape() {
  const things = useMemo(() => ({
    round: joined([painted(new THREE.CylinderGeometry(0.018, 0.024, 0.12, 6).translate(0, 0.06, 0), "#8a5a36"), painted(new THREE.IcosahedronGeometry(0.09, 1).translate(0, 0.18, 0), "#3f9a4d")]),
    pine: joined([painted(new THREE.CylinderGeometry(0.016, 0.02, 0.08, 6).translate(0, 0.04, 0), "#7b4a2c"), painted(new THREE.ConeGeometry(0.09, 0.16, 7).translate(0, 0.14, 0), "#2f8a5b"), painted(new THREE.ConeGeometry(0.065, 0.13, 7).translate(0, 0.23, 0), "#37996a")]),
    house: joined([painted(new THREE.BoxGeometry(0.17, 0.13, 0.15).translate(0, 0.065, 0), "#fff1dc"), painted(new THREE.ConeGeometry(0.15, 0.11, 4).rotateY(Math.PI / 4).translate(0, 0.185, 0), "#e2574c"), painted(new THREE.BoxGeometry(0.04, 0.07, 0.01).translate(0, 0.035, 0.078), "#8a4b2c")]),
    peak: joined([painted(new THREE.ConeGeometry(0.17, 0.3, 6).translate(0, 0.13, 0), "#8f86a8"), painted(new THREE.ConeGeometry(0.075, 0.13, 6).translate(0, 0.222, 0), "#ffffff")]),
  }), []);
  useDispose(things);
  const [round, pine, house, peak] = useMemo(() => {
    const random = seeded(37);
    const taken: THREE.Vector3[] = [];
    const place = (count: number, gap: number, size: number): Item[] => {
      const items: Item[] = [];
      for (let tries = 0; items.length < count && tries < 900; tries++) {
        const d = new THREE.Vector3(random() * 2 - 1, random() * 2 - 1, random() * 1.3 - 0.3).normalize();
        // On land only, and never on top of a neighbour.
        if (height(d) < 0.008 || taken.some((t) => t.distanceTo(d) < gap)) continue;
        taken.push(d);
        const g = ground(d) - 0.012;
        items.push({ at: [d.x * g, d.y * g, d.z * g], up: d, scale: size * (0.8 + random() * 0.5), spin: random() * 6 });
      }
      return items;
    };
    return [place(8, 0.3, 1.15), place(9, 0.2, 1.1), place(42, 0.13, 1), place(42, 0.12, 1)].reverse() as [Item[], Item[], Item[], Item[]];
  }, []);
  return (
    <>
      <Many geometry={things.round} items={round} roughness={0.8} />
      <Many geometry={things.pine} items={pine} roughness={0.8} />
      <Many geometry={things.house} items={house} roughness={0.7} />
      <Many geometry={things.peak} items={peak} roughness={0.85} />
    </>
  );
}

const Air = () => {
  const things = useMemo(() => ({ glow: createGlowMaterial("#8fd3ff") }), []);
  useDispose(things);
  return <group position-z={-1.2}><Glow material={things.glow} size={[5.6, 5.6]} strength={0.9} /></group>;
};

/** Clouds one way, a little rocket the other. */
function Orbiters() {
  const things = useMemo(() => ({
    puff: joined([[0, 0, 0, 0.13], [-0.13, -0.02, 0.02, 0.09], [0.13, -0.02, 0, 0.1], [0.05, 0.06, 0.02, 0.09]].map(([x, y, z, r]) => new THREE.IcosahedronGeometry(r, 2).translate(x!, y!, z!))),
    rocket: joined([
      painted(new THREE.CylinderGeometry(0.06, 0.07, 0.24, 14), "#ffffff"), painted(new THREE.ConeGeometry(0.06, 0.13, 14).translate(0, 0.185, 0), "#ff5470"),
      painted(new THREE.SphereGeometry(0.03, 10, 8).translate(0, 0.04, 0.055), "#4fb4e3"),
      ...[0, 1, 2].map((i) => painted(new THREE.BoxGeometry(0.02, 0.1, 0.07).translate(0, -0.1, 0.085).rotateY((i * Math.PI * 2) / 3), "#ff5470")),
    ]),
    fire: createGlowMaterial("#ffb13d"),
  }), []);
  useDispose(things);
  const clouds = useMemo<Item[]>(() => [0.4, 1.3, 2.5, 3.5, 4.6, 5.6].map((angle, i) => {
    const way = new THREE.Vector3(Math.cos(angle), Math.sin(angle), i % 2 ? 0.55 : 0.8).normalize();
    return { at: way.clone().multiplyScalar(1.62 + (i % 2) * 0.12).toArray(), up: way, scale: 0.8 + (i % 3) * 0.25, colour: "#ffffff" };
  }), []);
  const sky = useRef<THREE.Group>(null);
  const ship = useRef<THREE.Group>(null);
  const time = useClock();
  useFrame(() => {
    sky.current!.rotation.z = -time.current * 0.07;
    const a = -time.current * 0.5;
    ship.current!.position.set(Math.cos(a) * 2.05, Math.sin(a) * 2.05, Math.sin(a * 1.0 + 1) * 0.9);
    ship.current!.quaternion.setFromUnitVectors(UP, new THREE.Vector3(Math.sin(a), -Math.cos(a), -Math.cos(a + 1) * 0.36).normalize());
  });
  return (
    <>
      <group ref={sky}><Many geometry={things.puff} items={clouds} roughness={1} painted={false} /></group>
      <group ref={ship}>
        <mesh geometry={things.rocket}><meshStandardMaterial vertexColors roughness={0.4} /></mesh>
        <group position-y={-0.2}><Glow material={things.fire} size={[0.3, 0.42]} strength={0.9} /></group>
      </group>
    </>
  );
}

function Stars({ count, half }: { count: number; half: number }) {
  const things = useMemo(() => {
    const random = seeded(8);
    const stars = new THREE.BufferGeometry();
    stars.setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [(random() - 0.5) * half * 4.4, (random() - 0.5) * 14, -8]).flat(), 3));
    return { stars };
  }, [count, half]);
  useDispose(things);
  const ref = useRef<THREE.PointsMaterial>(null);
  const time = useClock();
  useFrame(() => void (ref.current!.opacity = 0.75 + 0.2 * Math.sin(time.current * 1.3)));
  return <points geometry={things.stars}><pointsMaterial ref={ref} color="#fff6da" size={2.2} sizeAttenuation={false} transparent toneMapped={false} /></points>;
}
