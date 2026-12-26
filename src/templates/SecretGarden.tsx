"use client";

import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { seeded, Studio } from "@/features/stage/parts";
import { Falling, flowerGeometry, leafGeometry, useClock, useHalfWidth, useRows, useTap } from "./festive";
import { fit, PrintMesh, useDispose, useFraming, usePrints, type Print } from "./kit";
import type { SceneProps } from "./registry";

const GREENS = ["#2f7a45", "#3f9152", "#58a860", "#27663b", "#74b868"];
const PETALS = ["#ff7fa8", "#ffd9e4", "#ffb84d", "#c59bf5", "#ffffff", "#ff5c7f", "#ffe27a"];
/** Each photo opens by itself in turn, so none stays hidden if nobody taps. */
const FIRST = 2.2;
const EACH = 1.5;
const FRONT = new THREE.Vector3(0, 0, 1);
const dummy = new THREE.Object3D();
const { clamp } = THREE.MathUtils;
/** Swells a little past full size, then settles. */
const spring = (p: number) => (p <= 0 ? 0 : p >= 1 ? 1 : 1 - Math.cos(p * Math.PI * 1.6) * (1 - p) ** 1.5);

export default function SecretGarden({ photos, quality }: SceneProps) {
  useFraming({ fov: 30, halfWidth: 1.85, halfHeight: 3.5, centre: 0, raise: 0.35 });
  const half = useHalfWidth(1.85, 3.5);
  const wide = half > 3;
  const prints = usePrints(photos, 2, quality.tier === "high" ? 768 : 512, 8);
  const spots = useRows(prints.length, half * 0.94, wide ? { centre: -0.35, across: 2.05, down: 1.75 } : { centre: 0.1, across: 1.7, down: 1.95 });
  const max = useMemo<[number, number]>(() => (wide ? [1.55, 1.3] : [1.4, 1.5]), [wide]);
  const time = useClock();
  /** When each photo opened. */
  const opened = useRef<number[]>([]);
  const extra = useRef<{ x: number; y: number; at: number }[]>([]);
  const things = useMemo(() => ({ leaf: leafGeometry([0.02, 0.15, 0.24, 0.29, 0.28, 0.22, 0.12, 0.01], 0.3), flower: flowerGeometry(3, 8), petal: leafGeometry([0.08, 0.36, 0.46, 0.38, 0.14], 0.3) }), []);
  useDispose(things);

  useTap(0.3, (at) => {
    const near = spots.findIndex((s, i) => (opened.current[i] ?? Infinity) > time.current && Math.abs(s.x - at.x) < 0.9 && Math.abs(s.y - at.y) < 0.95);
    if (near >= 0) opened.current[near] = time.current;
    else extra.current = [...extra.current.slice(-(EXTRAS - 1)), { x: at.x, y: at.y, at: time.current }];
  });
  useFrame(() => spots.forEach((_, i) => {
    opened.current[i] ??= FIRST + i * EACH;
  }));

  return (
    <>
      <Studio />
      <directionalLight position={[-3, 6, 6]} intensity={2} color="#fff2cf" />
      <Hedge half={half} count={Math.round(620 * quality.particles) + 340} leaf={things.leaf} spots={spots} max={max} />
      {spots.map((spot, i) => <Nook key={i} index={i} {...spot} print={prints[i]!} max={max} leaf={things.leaf} flower={things.flower} opened={opened} />)}
      <Planted extra={extra} flower={things.flower} />
      <Butterflies count={quality.tier === "low" ? 4 : 7} half={half} />
      <Falling geometry={things.petal} colours={["#ffc1d3", "#ffe3ec", "#fff0b8"]} count={Math.round(26 * quality.particles) + 8} area={[half * 2.4, 9, 1.5]} centre={[0, 0, 1.4]} size={0.09} speed={0.35} />
    </>
  );
}

type Spot = { x: number; y: number; phase: number };

/** A wall of leaves, thickest away from the photos. Swaying is done on the graphics chip. */
function Hedge({ half, count, leaf, spots, max: [w, h] }: { half: number; count: number; leaf: THREE.BufferGeometry; spots: readonly Spot[]; max: [number, number] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const clock = useMemo(() => ({ value: 0 }), []);
  useLayoutEffect(() => {
    const random = seeded(53);
    const paint = new THREE.Color();
    const columns = Math.ceil(Math.sqrt(count * ((half * 2.3) / 8.8)));
    const rows = Math.ceil(count / columns);
    for (let i = 0; i < count; i++) {
      const x = (((i % columns) + random()) / columns - 0.5) * half * 2.3;
      const y = ((Math.floor(i / columns) + random()) / rows - 0.5) * 8.8 + 0.2;
      const behind = spots.some((s) => Math.abs(s.x - x) < w / 2 + 0.05 && Math.abs(s.y - y) < h / 2 + 0.15);
      dummy.position.set(x, y + 0.3, behind ? -0.6 : -0.35 + random() * 0.35);
      dummy.rotation.set(-0.3 - random() * 0.5, (random() - 0.5) * 0.9, (random() - 0.5) * 2.4);
      const size = 0.5 + random() * 0.35;
      dummy.scale.set(size, size * 1.1, size);
      dummy.updateMatrix();
      ref.current!.setMatrixAt(i, dummy.matrix);
      ref.current!.setColorAt(i, paint.set(GREENS[i % GREENS.length]!).multiplyScalar(behind ? 0.55 : 0.75 + random() * 0.4));
    }
    ref.current!.instanceMatrix.needsUpdate = true;
    ref.current!.instanceColor!.needsUpdate = true;
  }, [half, count, spots, w, h]);
  const material = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.sway = clock;
      shader.vertexShader = `uniform float sway;\n${shader.vertexShader}`.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         float own = instanceMatrix[3][0] * 2.1 + instanceMatrix[3][1] * 1.3;
         transformed.x += sin(sway * 1.2 + own) * 0.05 * -position.y;
         transformed.z += cos(sway * 0.9 + own * 1.7) * 0.06 * -position.y;`,
      );
    };
    return m;
  }, [clock]);
  useDispose(useMemo(() => ({ material }), [material]));
  useFrame((_, delta) => void (clock.value += Math.min(delta, 0.05)));
  return <instancedMesh key={count} ref={ref} args={[leaf, material, count]} frustumCulled={false} />;
}

const COVER = 34;
const BLOOMS = 16;

/** One photo behind leaves. The leaves draw aside and flowers open all the way round it. */
function Nook({ index, x, y, phase, print, max, leaf, flower, opened }: Spot & { index: number; print: Print; max: [number, number]; leaf: THREE.BufferGeometry; flower: THREE.BufferGeometry; opened: { current: number[] } }) {
  const leaves = useRef<THREE.InstancedMesh>(null);
  const blooms = useRef<THREE.InstancedMesh>(null);
  const photo = useRef<THREE.Group>(null);
  const [w, h] = fit(print.ratio, ...max);
  const time = useClock();
  const { cover, ring } = useMemo(() => {
    const random = seeded(97 + index * 31);
    return {
      cover: Array.from({ length: COVER }, () => ({ x: (random() - 0.5) * 1.05, y: (random() - 0.5) * 1.1, z: 0.1 + random() * 0.16, turn: (random() - 0.5) * 2.2, size: 0.55 + random() * 0.25 })),
      // Bunched towards two opposite corners, so the photo itself stays clear.
      ring: Array.from({ length: BLOOMS }, (_, i) => {
        const corner = i % 2 ? 0 : Math.PI;
        const angle = corner + (random() - 0.5) * 2.3 + Math.PI * 0.27;
        return { angle, size: 0.1 + random() * 0.09, late: random() * 0.5, tilt: new THREE.Vector3((random() - 0.5) * 0.7, (random() - 0.5) * 0.7, 1).normalize(), z: 0.08 + random() * 0.1, spin: random() * 6 };
      }),
    };
  }, [index]);
  useLayoutEffect(() => {
    const paint = new THREE.Color();
    cover.forEach((_, i) => leaves.current!.setColorAt(i, paint.set(GREENS[(i + index) % GREENS.length]!)));
    ring.forEach((_, i) => blooms.current!.setColorAt(i, paint.set(PETALS[(i + index * 2) % PETALS.length]!)));
    leaves.current!.instanceColor!.needsUpdate = true;
    blooms.current!.instanceColor!.needsUpdate = true;
  }, [cover, ring, index]);
  useFrame(() => {
    const t = time.current;
    const age = t - (opened.current[index] ?? Infinity);
    const aside = clamp(age / 0.9, 0, 1) ** 0.7;
    leaves.current!.visible = aside < 1;
    if (aside < 1) {
      cover.forEach((l, i) => {
        const out = 1 + aside * 0.7;
        dummy.position.set(l.x * w * out, (l.y * h + 0.3) * out, l.z);
        dummy.rotation.set(-0.35 + Math.sin(t * 1.3 + i) * 0.05, 0, l.turn + aside * l.x * 3);
        dummy.scale.setScalar(l.size * (1 - aside));
        dummy.updateMatrix();
        leaves.current!.setMatrixAt(i, dummy.matrix);
      });
      leaves.current!.instanceMatrix.needsUpdate = true;
    }
    ring.forEach((b, i) => {
      const p = spring(clamp((age - 0.35 - b.late) / 1.1, 0, 1));
      // Follows the photo's edge, whatever its shape.
      const [cos, sin] = [Math.cos(b.angle), Math.sin(b.angle)];
      const reach = Math.min((w / 2 + 0.03) / Math.max(0.001, Math.abs(cos)), (h / 2 + 0.03) / Math.max(0.001, Math.abs(sin)));
      dummy.position.set(cos * reach, sin * reach, b.z);
      dummy.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, b.tilt).multiply(new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, b.spin + (1 - p) * 2 + Math.sin(t * 0.8 + i) * 0.06));
      dummy.scale.setScalar(Math.max(0.0001, b.size * p));
      dummy.updateMatrix();
      blooms.current!.setMatrixAt(i, dummy.matrix);
    });
    dummy.quaternion.identity();
    blooms.current!.instanceMatrix.needsUpdate = true;
    photo.current!.scale.setScalar(0.9 + 0.1 * spring(clamp(age / 0.9, 0, 1)));
    photo.current!.rotation.z = Math.sin(t * 0.5 + phase) * 0.018;
  });
  return (
    <group position={[x, y, 0.38]}>
      <group ref={photo}><PrintMesh print={print} max={max} gap={0.012} /></group>
      <instancedMesh ref={leaves} args={[leaf, undefined, COVER]} frustumCulled={false}><meshStandardMaterial roughness={0.6} side={THREE.DoubleSide} /></instancedMesh>
      <instancedMesh ref={blooms} args={[flower, undefined, BLOOMS]} frustumCulled={false}><meshStandardMaterial vertexColors roughness={0.6} side={THREE.DoubleSide} /></instancedMesh>
    </group>
  );
}

const EXTRAS = 14;
const CLUSTER = 4;

/** Flowers that grow wherever the leaves are tapped. */
function Planted({ extra, flower }: { extra: { current: { x: number; y: number; at: number }[] }; flower: THREE.BufferGeometry }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const time = useClock();
  useFrame(() => {
    const paint = new THREE.Color();
    for (let i = 0; i < EXTRAS * CLUSTER; i++) {
      const patch = extra.current[Math.floor(i / CLUSTER)];
      const k = i % CLUSTER;
      const seed = patch ? Math.floor(patch.at * 97) + k : 0;
      const p = patch ? spring(clamp((time.current - patch.at - k * 0.12) / 1, 0, 1)) : 0;
      dummy.position.set((patch?.x ?? 0) + (k ? Math.cos(k * 2.1 + seed) * 0.2 : 0), (patch?.y ?? 0) + (k ? Math.sin(k * 2.1 + seed) * 0.2 : 0), 0.35 + k * 0.02);
      dummy.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, FRONT);
      dummy.scale.setScalar(Math.max(0.0001, (k ? 0.13 : 0.2) * p));
      dummy.updateMatrix();
      ref.current!.setMatrixAt(i, dummy.matrix);
      ref.current!.setColorAt(i, paint.set(PETALS[seed % PETALS.length]!));
    }
    dummy.quaternion.identity();
    ref.current!.instanceMatrix.needsUpdate = true;
    ref.current!.instanceColor!.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[flower, undefined, EXTRAS * CLUSTER]} frustumCulled={false}><meshStandardMaterial vertexColors roughness={0.6} side={THREE.DoubleSide} /></instancedMesh>;
}

function Butterflies({ count, half }: { count: number; half: number }) {
  const things = useMemo(() => {
    const wing = new THREE.Shape();
    wing.moveTo(0, -0.05);
    wing.bezierCurveTo(0.1, 0.45, 0.6, 0.65, 0.62, 0.3);
    wing.bezierCurveTo(0.62, 0.08, 0.3, 0.02, 0.18, 0);
    wing.bezierCurveTo(0.5, -0.05, 0.48, -0.45, 0.24, -0.42);
    wing.bezierCurveTo(0.1, -0.4, 0.02, -0.2, 0, -0.05);
    return { wing: new THREE.ShapeGeometry(wing, 6) };
  }, []);
  useDispose(things);
  const ref = useRef<THREE.InstancedMesh>(null);
  const time = useClock();
  const body = useMemo(() => new THREE.Matrix4(), []);
  const painted = useRef(false);
  useFrame(() => {
    for (let i = 0; i < count; i++) {
      const t = time.current * (0.35 + (i % 3) * 0.07) + i * 9;
      dummy.position.set(Math.sin(t) * half * 0.85 * (0.5 + 0.5 * Math.sin(i * 1.9)), Math.sin(t * 1.7 + i) * 1.9 - 0.1, 0.9 + Math.sin(t * 2.3) * 0.25);
      dummy.rotation.set(0.5, 0, -Math.cos(t) * 0.7);
      dummy.scale.setScalar(0.24);
      dummy.updateMatrix();
      body.copy(dummy.matrix);
      const flap = 0.25 + 1.0 * (0.5 + 0.5 * Math.sin(time.current * 13 + i * 2));
      for (const side of [0, 1]) {
        dummy.position.set(0, 0, 0);
        dummy.rotation.set(0, side ? Math.PI + flap : -flap, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        ref.current!.setMatrixAt(i * 2 + side, dummy.matrix.premultiply(body));
        if (!painted.current) ref.current!.setColorAt(i * 2 + side, new THREE.Color(["#ff9d3b", "#6fb7ff", "#fff2a8", "#ff86b8"][i % 4]!));
      }
    }
    painted.current = true;
    ref.current!.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh key={count} ref={ref} args={[things.wing, undefined, count * 2]} frustumCulled={false}><meshBasicMaterial side={THREE.DoubleSide} toneMapped={false} /></instancedMesh>;
}
