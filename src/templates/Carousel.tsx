"use client";

import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { createGlowMaterial } from "@/features/stage/billboards";
import { Many, seeded, Studio, type Item } from "@/features/stage/parts";
import { panelled, PrintMesh, useDispose, useDrag, useFraming, usePrints } from "./kit";
import type { SceneProps } from "./registry";

const PANELS = 16;
const RIM = 2.35;
const ROOF_Y = 3.15;
const FLOOR_Y = 0.42;
const RING = 1.95;
const BULBS = 32;
const TURN_SECONDS = 28;
const GOLD = "#e9b44c";
const STRIPES = ["#e8437a", "#fff3e6"] as const;

const onCircle = (angle: number, radius: number) => [Math.cos(angle) * radius, Math.sin(angle) * radius] as const;
const dummy = new THREE.Object3D();

export default function Carousel({ photos, quality }: SceneProps) {
  useFraming({ fov: 28, halfWidth: 2.8, halfHeight: 3.45, centre: 2.5, raise: 0.65, tilt: 5 });
  const prints = usePrints(photos, 0, quality.tier === "high" ? 768 : 512);
  const hearts = usePrints([], 6, 256);
  // Always enough to fill the ring: hearts if there are no photos, or whole rounds so no photo hangs next to itself.
  const rounds = prints.length ? Math.ceil(6 / prints.length) : 0;
  const ring = rounds ? Array.from({ length: Math.min(10, prints.length * rounds) }, (_, i) => prints[i % prints.length]!) : hearts;

  const spinner = useRef<THREE.Group>(null);
  const horses = useRef<(THREE.Group | null)[]>([]);
  const drag = useDrag();
  const time = useRef(0);

  useFrame((_, frame) => {
    const delta = Math.min(frame, 0.05);
    time.current += delta;
    const t = time.current;
    spinner.current!.rotation.y = -(t / TURN_SECONDS) * Math.PI * 2 + drag(delta);
    horses.current.forEach((horse, i) => {
      if (horse) horse.position.y = 1.78 + Math.sin(t * 1.3 + (i % 2) * Math.PI) * 0.16;
    });
  });

  const s = quality.segments;
  const shapes = useMemo(() => {
    const roof = [[0.1, 1.5], [0.32, 1.12], [0.75, 0.78], [1.3, 0.48], [1.85, 0.24], [RIM, 0]] as const;
    return {
      roof: panelled(roof, PANELS, { colours: STRIPES }),
      valance: valanceGeometry(),
      base: new THREE.LatheGeometry([[0, 0], [2.62, 0], [2.66, 0.06], [2.66, 0.16], [2.6, 0.2], [2.45, 0.2]].map(([x, y]) => new THREE.Vector2(x, y)), s * 2),
      deck: new THREE.LatheGeometry([[2.45, 0.2], [2.45, 0.36], [2.4, FLOOR_Y], [0, FLOOR_Y]].map(([x, y]) => new THREE.Vector2(x, y)), s * 2),
      rim: new THREE.TorusGeometry(1, 0.018, 8, s * 2).rotateX(Math.PI / 2),
      pole: new THREE.CylinderGeometry(0.035, 0.035, 1, 10),
      column: new THREE.CylinderGeometry(0.4, 0.4, 1, 24),
      ball: new THREE.SphereGeometry(1, 16, 12),
    };
  }, [s]);
  useDispose(shapes);

  const poles = useMemo<Item[]>(
    () => ring.map((_, i) => {
      const [x, z] = onCircle((i / ring.length) * Math.PI * 2, RING);
      return { at: [x, (FLOOR_Y + ROOF_Y) / 2 + 0.05, z], scale: [1, ROOF_Y - FLOOR_Y + 0.1, 1], colour: GOLD };
    }),
    // Only the number of poles matters, not which photo hangs on each.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ring.length],
  );
  const slotWidth = 2 * RING * Math.tan(Math.PI / ring.length);

  return (
    <>
      <Studio />
      <directionalLight position={[3, 6, 6]} intensity={1.1} color="#ffd9b8" />
      <group ref={spinner}>
        <mesh geometry={shapes.roof} position-y={ROOF_Y}>
          <meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.7} emissive="#ff9a7a" emissiveIntensity={0.12} />
        </mesh>
        <mesh geometry={shapes.valance} position-y={ROOF_Y}>
          <meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.7} emissive="#ff9a7a" emissiveIntensity={0.12} />
        </mesh>
        <mesh geometry={shapes.base}>
          <meshStandardMaterial color="#c92f68" roughness={0.45} side={THREE.DoubleSide} />
        </mesh>
        <mesh geometry={shapes.deck}>
          <meshStandardMaterial color="#ffeede" roughness={0.5} side={THREE.DoubleSide} />
        </mesh>
        <mesh geometry={shapes.column} position-y={(FLOOR_Y + ROOF_Y) / 2} scale-y={ROOF_Y - FLOOR_Y}>
          <meshStandardMaterial color="#ffdfe8" roughness={0.35} />
        </mesh>
        {[[2.66, 0.11], [2.44, FLOOR_Y - 0.02], [RIM + 0.01, ROOF_Y], [0.42, FLOOR_Y + 0.08], [0.42, ROOF_Y - 0.15]].map(([radius, y]) => (
          <mesh key={y} geometry={shapes.rim} position-y={y} scale={[radius!, 1.6, radius!]}>
            <meshStandardMaterial color={GOLD} metalness={0.9} roughness={0.25} />
          </mesh>
        ))}
        <mesh geometry={shapes.ball} position-y={ROOF_Y + 1.58} scale={0.14}>
          <meshStandardMaterial color={GOLD} metalness={0.9} roughness={0.2} />
        </mesh>
        <Many geometry={shapes.pole} items={poles} roughness={0.25} painted={false} />
        {ring.map((print, i) => {
          const angle = (i / ring.length) * Math.PI * 2;
          const [x, z] = onCircle(angle, RING);
          return (
            <group key={i} ref={(g) => void (horses.current[i] = g)} position={[x, 1.78, z]} rotation-y={Math.PI / 2 - angle}>
              <PrintMesh print={print} max={[Math.min(1.7, slotWidth * 0.96), 1.6]} />
            </group>
          );
        })}
        <Bulbs />
      </group>
      <Sparkles count={Math.round(60 * quality.particles)} />
    </>
  );
}

/** The scalloped edge hanging from the roof. */
function valanceGeometry() {
  const STEPS = 8;
  const position: number[] = [];
  const colour: number[] = [];
  const index: number[] = [];
  const paint = new THREE.Color();
  for (let panel = 0; panel < PANELS; panel++) {
    paint.set(STRIPES[(panel + 1) % 2]!);
    for (let i = 0; i <= STEPS; i++) {
      const [x, z] = onCircle(((panel + i / STEPS) / PANELS) * Math.PI * 2, RIM);
      const a = position.length / 3;
      position.push(x, 0.01, z, x, -0.14 - 0.17 * Math.sin((i / STEPS) * Math.PI), z);
      colour.push(paint.r, paint.g, paint.b, paint.r, paint.g, paint.b);
      if (i < STEPS) index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** Fairground bulbs that chase each other round the roof and the base. */
function Bulbs() {
  const bulbs = useRef<THREE.InstancedMesh>(null);
  const halos = useRef<THREE.InstancedMesh>(null);
  const halo = useMemo(() => createGlowMaterial("#ffd27a"), []);
  useDispose(useMemo(() => ({ halo }), [halo]));
  const spots = useMemo(
    () => [[RIM + 0.05, ROOF_Y + 0.02], [2.7, 0.11]].flatMap(([radius, y]) =>
      Array.from({ length: BULBS }, (_, i) => {
        const [x, z] = onCircle(((i + 0.5) / BULBS) * Math.PI * 2, radius!);
        return [x, y!, z] as const;
      }),
    ),
    [],
  );
  const time = useRef(0);

  useLayoutEffect(() => {
    spots.forEach(([x, y, z], i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(0.05);
      dummy.updateMatrix();
      bulbs.current!.setMatrixAt(i, dummy.matrix);
    });
    bulbs.current!.instanceMatrix.needsUpdate = true;
  }, [spots]);

  useFrame((_, delta) => {
    time.current += Math.min(delta, 0.05);
    spots.forEach(([x, y, z], i) => {
      const glow = 0.35 + 0.65 * Math.max(0, Math.sin(time.current * 3 - i * (Math.PI / 2))) ** 2;
      dummy.position.set(x, y, z);
      dummy.scale.set(0.34, 0.34, glow);
      dummy.updateMatrix();
      halos.current!.setMatrixAt(i, dummy.matrix);
    });
    halos.current!.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh ref={bulbs} args={[undefined, undefined, spots.length]} frustumCulled={false}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshBasicMaterial color="#fff2c4" toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={halos} args={[undefined, halo, spots.length]} frustumCulled={false} renderOrder={2}>
        <planeGeometry />
      </instancedMesh>
    </>
  );
}

/** Slow motes of light in the evening air. */
function Sparkles({ count }: { count: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const material = useMemo(() => createGlowMaterial("#ffe3b0"), []);
  useDispose(useMemo(() => ({ material }), [material]));
  const motes = useMemo(() => {
    const random = seeded(19);
    return Array.from({ length: count }, () => ({ x: (random() - 0.5) * 12, y: random() * 8, z: random() * 7 - 6, speed: 0.08 + random() * 0.16, phase: random() * 6, size: 0.08 + random() * 0.16 }));
  }, [count]);
  const time = useRef(0);
  useFrame((_, delta) => {
    time.current += Math.min(delta, 0.05);
    const t = time.current;
    motes.forEach((m, i) => {
      dummy.position.set(m.x + Math.sin(t * 0.4 + m.phase) * 0.3, ((m.y + t * m.speed) % 8) - 1.5, m.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(m.size, m.size, 0.35 + 0.4 * Math.sin(t * 1.4 + m.phase));
      dummy.updateMatrix();
      ref.current!.setMatrixAt(i, dummy.matrix);
    });
    ref.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh key={count} ref={ref} args={[undefined, material, count]} frustumCulled={false} renderOrder={1}>
      <planeGeometry />
    </instancedMesh>
  );
}
