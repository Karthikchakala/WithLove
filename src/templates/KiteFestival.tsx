"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { Many, seeded, Studio, type Item } from "@/features/stage/parts";
import { joined, lathe, leafGeometry, painted, Rangoli, useClock, useHalfWidth, useRows } from "./festive";
import { PrintMesh, useDispose, useDrag, useFraming, usePrints } from "./kit";
import type { SceneProps } from "./registry";

const PAIRS = [["#e8315b", "#ffd23a"], ["#1f8fd6", "#ffffff"], ["#ff7a1a", "#7a2fb5"], ["#17a07a", "#ffe07a"], ["#d6338a", "#5fd0e8"], ["#ffc21c", "#e8315b"], ["#6a3fd0", "#ff9a3d"]] as const;
const POWDER = ["#ffffff", "#c9502b", "#ffd23a", "#e8317a"] as const;
/** Everyone's strings run down to here. */
const HAND = [0.2, -5.2, 2.5] as const;
const dummy = new THREE.Object3D();

export default function KiteFestival({ photos, quality }: SceneProps) {
  useFraming({ fov: 30, halfWidth: 1.85, halfHeight: 3.5, centre: 0, raise: 0.35 });
  const half = useHalfWidth(1.85, 3.5);
  const prints = usePrints(photos, 0, quality.tier === "high" ? 768 : 512, 7);
  const spots = useRows(prints.length || 3, half, half < 3 ? { centre: 0.95, across: 1.78, down: 1.85 } : { centre: 0.6, across: 2.6, down: 1.6 });
  const kites = useMemo(() => PAIRS.map(([a, b]) => kiteGeometry(a, b)), []);
  const tail = useMemo(() => tailGeometry(), []);
  useDispose(useMemo(() => ({ tail, ...Object.fromEntries(kites.entries()) }), [tail, kites]));
  const flying = useRef<(THREE.Group | null)[]>([]);
  const tails = useRef<(THREE.Mesh | null)[]>([]);
  const strings = useMemo(() => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(spots.length * 6), 3));
    return geometry;
  }, [spots.length]);
  useDispose(useMemo(() => ({ strings }), [strings]));
  const time = useClock();
  const drag = useDrag();
  useFrame((_, frame) => {
    const t = time.current;
    const pull = Math.sin(drag(Math.min(frame, 0.05)));
    const line = strings.getAttribute("position");
    spots.forEach((spot, i) => {
      const kite = flying.current[i];
      if (!kite) return;
      const risen = 1 - (1 - THREE.MathUtils.clamp((t - i * 0.25) / 2.2, 0, 1)) ** 3;
      const gust = Math.sin(t * 0.8 + spot.phase) + 0.5 * Math.sin(t * 1.9 + spot.phase * 2);
      kite.position.set(spot.x + gust * 0.07 + pull * 0.45, THREE.MathUtils.lerp(-5, spot.y, risen) + Math.sin(t * 1.1 + spot.phase) * 0.08, (i % 2) * 0.25);
      kite.rotation.set(-0.12 + Math.sin(t * 1.3 + spot.phase) * 0.07, gust * 0.1, gust * 0.05 - pull * 0.35);
      if (tails.current[i]) tails.current[i]!.rotation.z = Math.sin(t * 2.2 + spot.phase) * 0.2 + pull * 0.4;
      line.setXYZ(i * 2, kite.position.x, kite.position.y - 0.1, kite.position.z - 0.06);
      line.setXYZ(i * 2 + 1, ...HAND);
    });
    line.needsUpdate = true;
  });
  return (
    <>
      <Studio />
      <directionalLight position={[3, 5, 6]} intensity={1.2} color="#fff0cf" />
      <lineSegments geometry={strings} frustumCulled={false}><lineBasicMaterial color="#ffffff" transparent opacity={0.65} /></lineSegments>
      {spots.map((_, i) => (
        <group key={i} ref={(g) => void (flying.current[i] = g)}>
          <mesh geometry={kites[i % kites.length]}><meshStandardMaterial vertexColors roughness={0.6} side={THREE.DoubleSide} /></mesh>
          <mesh ref={(m) => void (tails.current[i] = m)} geometry={tail} position={[0, -0.98, -0.01]}><meshStandardMaterial color={PAIRS[i % PAIRS.length]![0]} roughness={0.7} side={THREE.DoubleSide} /></mesh>
          {prints[i] && <PrintMesh print={prints[i]!} max={[1.12, 1.12]} gap={0.05} />}
        </group>
      ))}
      <FarKites count={Math.round(16 * quality.particles) + 6} half={half} />
      <Fields />
      <group position={[0, -2.15, 0.3]} rotation-x={0.3} scale={half < 3 ? 0.82 : 1}>
        <Rangoli colours={POWDER} size={1.35} points={8} />
        <Pot milk={Math.round(18 * quality.particles) + 8} canes={half < 3 ? 0.62 : 0.75} />
      </group>
    </>
  );
}

/** Four paper panels over a cross of sticks. About two units tall. */
function kiteGeometry(a: string, b: string) {
  const [top, right, bottom, left] = [[0, 0.98], [0.86, 0.1], [0, -0.98], [-0.86, 0.1]] as const;
  const middle = [0, 0.1] as const;
  const [one, two] = [new THREE.Color(a), new THREE.Color(b)];
  const position: number[] = [];
  const colour: number[] = [];
  const panel = (p: readonly (readonly [number, number])[], c: THREE.Color) => {
    for (const [x, y] of p) {
      // The sides bow back in the wind.
      position.push(x, y, -0.16 * Math.abs(x));
      colour.push(c.r, c.g, c.b);
    }
  };
  panel([middle, top, left], one);
  panel([middle, right, top], two);
  panel([middle, bottom, right], one);
  panel([middle, left, bottom], two);
  const stick = new THREE.Color("#7a4a26");
  panel([[-0.014, 0.98], [-0.014, -0.98], [0.014, -0.98]], stick);
  panel([[-0.014, 0.98], [0.014, -0.98], [0.014, 0.98]], stick);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** A thin ribbon with bows. */
function tailGeometry() {
  const position: number[] = [];
  const bend = (y: number) => Math.sin(y * 5) * 0.07;
  for (let i = 0; i < 10; i++) {
    const [y, next] = [-i * 0.085, -(i + 1) * 0.085];
    position.push(bend(y) - 0.012, y, 0, bend(next) - 0.012, next, 0, bend(y) + 0.012, y, 0, bend(y) + 0.012, y, 0, bend(next) - 0.012, next, 0, bend(next) + 0.012, next, 0);
    if (i % 3 === 2) for (const side of [-1, 1]) position.push(bend(y), y, 0.01, bend(y) + side * 0.1, y + 0.05, 0.01, bend(y) + side * 0.1, y - 0.05, 0.01);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** The rest of the town's kites, small and far away. */
function FarKites({ count, half }: { count: number; half: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const shape = useMemo(() => ({ shape: kiteGeometry("#ffffff", "#cfcfcf") }), []);
  useDispose(shape);
  const time = useClock();
  const kites = useMemo(() => {
    const random = seeded(29);
    return Array.from({ length: count }, (_, i) => ({ x: ((i + random()) / count - 0.5) * half * 4.5, y: 0.2 + random() * 6, z: -8 - random() * 6, size: 0.2 + random() * 0.22, phase: random() * 6, colour: PAIRS[i % PAIRS.length]![0] }));
  }, [count, half]);
  const painted = useRef(false);
  useFrame(() => {
    const t = time.current;
    kites.forEach((k, i) => {
      dummy.position.set(k.x + Math.sin(t * 0.5 + k.phase) * 0.5, k.y + Math.sin(t * 0.8 + k.phase * 2) * 0.25, k.z);
      dummy.rotation.set(0, Math.sin(t + k.phase) * 0.3, Math.sin(t * 0.9 + k.phase) * 0.35);
      dummy.scale.setScalar(k.size);
      dummy.updateMatrix();
      ref.current!.setMatrixAt(i, dummy.matrix);
      if (!painted.current) ref.current!.setColorAt(i, new THREE.Color(k.colour));
    });
    painted.current = true;
    ref.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh key={count} ref={ref} args={[shape.shape, undefined, count]} frustumCulled={false}>
      <meshBasicMaterial vertexColors side={THREE.DoubleSide} toneMapped={false} />
    </instancedMesh>
  );
}

/** Ripe paddy in rolling layers. */
function Fields() {
  const shapes = useMemo(() => {
    const layer = (height: number, seed: number) => {
      const shape = new THREE.Shape();
      shape.moveTo(-16, -6);
      for (let x = -16; x <= 16; x += 0.5) shape.lineTo(x, height + 0.16 * Math.sin(x * 0.45 + seed) + 0.07 * Math.sin(x * 1.3 + seed * 2));
      shape.lineTo(16, -6);
      return new THREE.ShapeGeometry(shape);
    };
    return { far: layer(-0.9, 1), middle: layer(-1.35, 3), near: layer(-1.95, 5) };
  }, []);
  useDispose(shapes);
  return (
    <>
      {([[shapes.far, -5, "#8fae4a"], [shapes.middle, -4, "#d9b240"], [shapes.near, -3, "#b9602f"]] as const).map(([geometry, z, colour]) => (
        <mesh key={colour} geometry={geometry} position-z={z}><meshBasicMaterial color={colour} toneMapped={false} /></mesh>
      ))}
    </>
  );
}

/** A painted clay pot of milk rising over its rim, between bundles of sugarcane. */
function Pot({ milk, canes: tall }: { milk: number; canes: number }) {
  const things = useMemo(
    () => ({
      pot: lathe([[0, 0], [0.3, 0.02], [0.55, 0.18], [0.68, 0.45], [0.62, 0.72], [0.42, 0.9], [0.36, 0.98], [0.46, 1.08], [0.44, 1.1], [0.34, 1.02]], 40),
      dot: new THREE.SphereGeometry(1, 12, 8),
      cane: caneGeometry(),
      blade: leafGeometry([0.03, 0.05, 0.05, 0.035, 0.005], 0.75, 0.02),
    }),
    [],
  );
  useDispose(things);
  const dots = useMemo<Item[]>(
    () => [0.3, 0.45, 0.6].flatMap((y, row) => Array.from({ length: 18 }, (_, i): Item => {
      const angle = ((i + (row % 2) / 2) / 18) * Math.PI * 2;
      const radius = [0.625, 0.675, 0.665][row]!;
      return { at: [Math.cos(angle) * radius, y, Math.sin(angle) * radius], scale: row === 1 ? 0.045 : 0.028, colour: row === 1 ? "#ffd23a" : "#ffffff" };
    })),
    [],
  );
  const canes = useMemo(() => [-1, 1].flatMap((side) => [0, 1, 2].map((i) => ({ x: side * (0.95 + i * 0.16), z: -0.25 - i * 0.12, lean: side * (0.02 + i * 0.12) }))), []);
  const caneItems = useMemo<Item[]>(() => canes.map((c) => ({ at: [c.x, 0, c.z], scale: [1, tall, 1], up: new THREE.Vector3(c.lean, 1, 0).normalize() })), [canes, tall]);
  const blades = useMemo<Item[]>(
    () => canes.flatMap((c, n) => Array.from({ length: 6 }, (_, i): Item => {
      const angle = (i / 6) * Math.PI * 2 + n;
      const top = 2.05 * tall - (i % 2) * 0.2;
      return { at: [c.x + c.lean * top, top, c.z], scale: 0.45 + 0.35 * tall, colour: i % 2 ? "#4f9a3c" : "#74b84a", up: new THREE.Vector3(-Math.cos(angle) * 0.7, -1, -Math.sin(angle) * 0.7).normalize(), spin: Math.PI };
    })),
    [canes, tall],
  );
  const foam = useRef<THREE.InstancedMesh>(null);
  const bubbles = useMemo(() => {
    const random = seeded(13);
    return Array.from({ length: milk }, () => ({ angle: random() * Math.PI * 2, out: Math.sqrt(random()) * 0.4, size: 0.1 + random() * 0.09, phase: random() * 6 }));
  }, [milk]);
  const time = useClock();
  useFrame(() => {
    bubbles.forEach((b, i) => {
      const swell = 0.5 + 0.5 * Math.sin(time.current * 2.4 + b.phase);
      dummy.position.set(Math.cos(b.angle) * b.out, 1.07 + (0.42 - b.out) * 0.35 + swell * 0.05, Math.sin(b.angle) * b.out);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(b.size * (0.75 + 0.35 * swell));
      dummy.updateMatrix();
      foam.current!.setMatrixAt(i, dummy.matrix);
    });
    foam.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <group>
      <mesh geometry={things.pot}><meshStandardMaterial color="#b5532c" roughness={0.6} side={THREE.DoubleSide} /></mesh>
      <Many geometry={things.dot} items={dots} roughness={0.6} painted={false} />
      <instancedMesh key={milk} ref={foam} args={[things.dot, undefined, milk]} frustumCulled={false}><meshStandardMaterial color="#fffaf0" roughness={0.45} /></instancedMesh>
      <Many geometry={things.cane} items={caneItems} roughness={0.5} />
      <Many geometry={things.blade} items={blades} roughness={0.6} painted={false} twoSided />
    </group>
  );
}

function caneGeometry() {
  return joined(Array.from({ length: 8 }, (_, i) => [
    painted(new THREE.CylinderGeometry(0.055, 0.055, 0.25, 10).translate(0, i * 0.265 + 0.13, 0), i % 2 ? "#7d3f5c" : "#91506a"),
    painted(new THREE.CylinderGeometry(0.066, 0.066, 0.025, 10).translate(0, i * 0.265 + 0.262, 0), "#d9c27a"),
  ]).flat());
}
