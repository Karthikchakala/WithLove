"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { createFlameMaterial, createGlowMaterial, createRippleMaterial } from "@/features/stage/billboards";
import { seeded } from "@/features/stage/parts";
import type { QualitySettings } from "@/features/stage/quality";
import { joined, painted, useClock, useTap } from "./festive";
import { useDispose } from "./kit";

/** Life on a stretch of water seen from the shore: lower on the screen is nearer. */

const dummy = new THREE.Object3D();
const { clamp, lerp } = THREE.MathUtils;

function lotus() {
  const petals: THREE.BufferGeometry[] = [];
  const [base, tip] = [new THREE.Color("#fff0b0"), new THREE.Color()];
  for (const [count, reach, height, wide, colour] of [[9, 1, 0.34, 0.3, "#e2447f"], [8, 0.78, 0.62, 0.27, "#ff7fae"], [6, 0.46, 0.8, 0.22, "#ffb3cb"]] as const) {
    tip.set(colour);
    for (let i = 0; i < count; i++) {
      const petal = new THREE.PlaneGeometry(1, 1, 2, 5);
      const spot = petal.getAttribute("position");
      const colours: number[] = [];
      for (let k = 0; k < spot.count; k++) {
        const t = Math.max(0, spot.getY(k) + 0.5);
        const side = spot.getX(k) * 2;
        const half = wide * Math.max(0, Math.sin(Math.PI * (0.12 + 0.88 * t))) ** 0.8;
        // Each petal is a shallow spoon, standing up towards its tip.
        spot.setXYZ(k, side * half, height * t ** 1.5 + side * side * 0.06, 0.12 + reach * Math.sin(t * 1.35) - side * side * 0.05);
        const c = base.clone().lerp(tip, clamp(t * 1.3, 0, 1)).multiplyScalar(1 - 0.16 * (1 - Math.abs(side)) * t);
        colours.push(c.r, c.g, c.b);
      }
      petal.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
      petals.push(petal.rotateY(((i + reach) / count) * Math.PI * 2));
    }
  }
  return joined(petals).rotateX(0.3);
}

/** Lotus lanterns drifting along, each with a flame and its light stretched out on the water. */
export function Lanterns({ count, half, far, near }: { count: number; half: number; far: number; near: number }) {
  const things = useMemo(() => ({ lotus: lotus(), flame: createFlameMaterial(), glow: createGlowMaterial("#ffb054") }), []);
  useDispose(things);
  const lanterns = useMemo(() => {
    const random = seeded(52);
    const reach = half * 1.2;
    // Evenly spread but never in a grid; farther ones are smaller and slower.
    return Array.from({ length: count }, (_, i) => {
      const depth = clamp(((i * 0.618) % 1) * 0.9 + random() * 0.1, 0, 1);
      return { x: (((i + random() * 0.6) / count) * 2 - 1) * reach, y: lerp(far, near, depth), size: lerp(0.085, 0.2, depth), speed: lerp(0.03, 0.085, depth), phase: random() * 7, reach };
    }).sort((a, b) => b.y - a.y);
  }, [count, half, far, near]);
  const [flowers, lights, flames] = [useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null)];
  const time = useClock();
  useFrame(() => {
    const t = time.current;
    lanterns.forEach((l, i) => {
      const x = ((((l.x + t * l.speed + l.reach) % (l.reach * 2)) + l.reach * 2) % (l.reach * 2)) - l.reach;
      const y = l.y + Math.sin(t * 1.2 + l.phase) * 0.018;
      const flicker = 1 + 0.08 * Math.sin(t * 11 + l.phase * 3) + 0.05 * Math.sin(t * 17 + i);
      const z = -0.9 + (far - l.y) * 0.4;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, Math.sin(t * 0.3 + l.phase), Math.sin(t * 0.9 + l.phase) * 0.06);
      dummy.scale.setScalar(l.size);
      dummy.updateMatrix();
      flowers.current!.setMatrixAt(i, dummy.matrix);
      dummy.rotation.set(0, 0, 0);
      // One light around the flower, and a longer one lying on the water below it.
      dummy.position.set(x, y + l.size * 0.4, z + 0.01);
      dummy.scale.set(l.size * 6, l.size * 5, 0.5 * flicker);
      dummy.updateMatrix();
      lights.current!.setMatrixAt(i * 2, dummy.matrix);
      dummy.position.set(x + Math.sin(t * 2 + l.phase) * 0.015, y - l.size * 1.5, z - 0.05);
      dummy.scale.set(l.size * 2, l.size * 5, 0.6 * flicker);
      dummy.updateMatrix();
      lights.current!.setMatrixAt(i * 2 + 1, dummy.matrix);
      dummy.position.set(x, y + l.size * 0.85, z + 0.02);
      dummy.scale.set(l.size * 1.15, l.size * 1.5 * flicker, 1);
      dummy.updateMatrix();
      flames.current!.setMatrixAt(i, dummy.matrix);
    });
    for (const mesh of [flowers, lights, flames]) mesh.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh key={`w${count}`} ref={flowers} args={[things.lotus, undefined, count]} frustumCulled={false}><meshBasicMaterial vertexColors toneMapped={false} side={THREE.DoubleSide} /></instancedMesh>
      <instancedMesh key={`l${count}`} ref={lights} args={[undefined, things.glow, count * 2]} frustumCulled={false} renderOrder={3}><planeGeometry /></instancedMesh>
      <instancedMesh key={`f${count}`} ref={flames} args={[undefined, things.flame, count]} frustumCulled={false} renderOrder={4}><planeGeometry /></instancedMesh>
    </>
  );
}

function dolphin() {
  const [ROWS, COLS] = [26, 14];
  const body = new THREE.PlaneGeometry(1, 1, COLS, ROWS);
  const spot = body.getAttribute("position");
  // From the tip of the beak to the root of the tail: how far along, and how thick.
  const shape: [number, number][] = [[0, 0.01], [0.04, 0.026], [0.12, 0.034], [0.155, 0.07], [0.24, 0.115], [0.4, 0.14], [0.55, 0.125], [0.72, 0.08], [0.88, 0.035], [1, 0.018]];
  const thick = (t: number) => {
    const i = Math.max(1, shape.findIndex(([at]) => at >= t));
    const [[a, from], [b, to]] = [shape[i - 1]!, shape[i]!];
    return lerp(from, to, THREE.MathUtils.smoothstep(t, a, b));
  };
  const [back, belly, colour] = [new THREE.Color("#4f6f96"), new THREE.Color("#eaf2fb"), new THREE.Color()];
  const colours: number[] = [];
  for (let k = 0; k < spot.count; k++) {
    const [t, angle] = [0.5 - spot.getY(k), spot.getX(k) * Math.PI * 2];
    const r = thick(t);
    const up = Math.cos(angle);
    spot.setXYZ(k, 0.5 - t, up * r - (t < 0.15 ? 0.03 : 0.03 * (1 - clamp((t - 0.15) / 0.2, 0, 1))), Math.sin(angle) * r * 0.85);
    colour.copy(back).lerp(belly, THREE.MathUtils.smoothstep(-up, 0.05, 0.5));
    colours.push(colour.r, colour.g, colour.b);
  }
  body.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  const fin = (points: [number, number][]) => painted(new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.014, bevelEnabled: false }).translate(0, 0, -0.007), "#3f5c80");
  const whole = joined([
    body,
    fin([[0.1, 0.12], [0.0, 0.18], [-0.1, 0.25], [-0.08, 0.17], [-0.07, 0.1]]),
    fin([[0.2, -0.05], [0.12, -0.14], [0.02, -0.24], [0.05, -0.13], [0.09, -0.06]]).rotateX(-0.5).translate(0, 0, 0.05),
    fin([[0.2, -0.05], [0.12, -0.14], [0.02, -0.24], [0.05, -0.13], [0.09, -0.06]]).rotateX(0.5).translate(0, 0, -0.05),
    fin([[0.04, 0], [-0.06, 0.16], [-0.16, 0.2], [-0.11, 0.03], [-0.11, -0.03], [-0.16, -0.2], [-0.06, -0.16]]).rotateX(1.05).translate(-0.47, 0, 0),
  ]);
  // Arched, as they are in the air.
  const all = whole.getAttribute("position");
  for (let k = 0; k < all.count; k++) all.setY(k, all.getY(k) - all.getX(k) ** 2 * 0.55);
  whole.computeVertexNormals();
  return whole;
}

const LEAP = 1.25;
const [RINGS, DROPS, SPLASHES] = [10, 14, 6];
type Leap = { from: number; x: number; y: number; way: 1 | -1; size: number; out: boolean; in: boolean };

/** Dolphins leap by themselves every few seconds, and wherever the water is tapped. */
export function Dolphins({ half, top, bottom, quality }: { half: number; top: number; bottom: number; quality: QualitySettings }) {
  const gl = useThree((s) => s.gl);
  const things = useMemo(() => {
    const waterlines = [0, 1].map(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
    const skin = (i: number) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, side: THREE.DoubleSide, clippingPlanes: [waterlines[i]!] });
    return { waterlines, body: dolphin(), one: skin(0), two: skin(1), ripple: createRippleMaterial(), drop: createGlowMaterial("#e6f4ff") };
  }, []);
  const { waterlines, ...owned } = things;
  useEffect(() => () => [owned.body, owned.one, owned.two, owned.ripple, owned.drop].forEach((t) => t.dispose()), [things]); // eslint-disable-line react-hooks/exhaustive-deps
  // Hides whatever is still under water.
  useEffect(() => {
    gl.localClippingEnabled = true;
    return () => void (gl.localClippingEnabled = false);
  }, [gl]);

  const time = useClock();
  const random = useMemo(() => seeded(33), []);
  const bodies = useRef<(THREE.Mesh | null)[]>([]);
  const [rings, drops] = [useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null)];
  const state = useRef({
    next: 3.5, ring: 0, splash: 0,
    leaps: [0, 1].map((): Leap => ({ from: -99, x: 0, y: 0, way: 1, size: 0, out: true, in: true })),
    rings: Array.from({ length: RINGS }, () => ({ from: -99, x: 0, y: 0, size: 1 })),
    splashes: Array.from({ length: SPLASHES }, () => ({ from: -99, x: 0, y: 0, size: 1 })),
  });
  const ring = (x: number, y: number, size: number, from = time.current) => void (state.current.rings[state.current.ring++ % RINGS] = { from, x, y, size });
  const splash = (x: number, y: number, size: number) => {
    state.current.splashes[state.current.splash++ % SPLASHES] = { from: time.current, x, y, size };
    ring(x, y, size * 1.5);
    ring(x, y, size * 1.1, time.current + 0.22);
  };
  const leap = (x: number, y: number) => {
    const now = time.current;
    const nearness = clamp((top - y) / (top - bottom), 0, 1);
    const size = lerp(0.6, 1.05, nearness);
    const way = x > 0 ? -1 : 1;
    state.current.leaps.forEach((l, i) => Object.assign(l, { from: now + i * 0.32, x: x - way * i * size * 0.55, y: y + i * 0.1, way, size: size * (1 - i * 0.22), out: false, in: false }));
    state.current.next = now + 6 + random() * 3;
  };
  useTap(0, (at) => {
    if (at.y > top + 0.25) return;
    ring(at.x, at.y, 1);
    if (time.current - state.current.leaps[1]!.from > LEAP) leap(at.x, clamp(at.y, bottom, top));
  });

  useFrame(() => {
    const now = time.current;
    const s = state.current;
    if (now > s.next) leap((random() * 2 - 1) * half * 0.55, lerp(top, bottom, 0.25 + random() * 0.6));
    s.leaps.forEach((l, i) => {
      const body = bodies.current[i]!;
      const p = (now - l.from) / LEAP;
      body.visible = p > 0 && p < 1;
      if (!body.visible) return;
      // Starts and ends a body's length under, so it slides out of the water and back in.
      const k = p * 2 - 1;
      const x = l.x + l.way * k * l.size * 0.85;
      const rise = (1 - k * k) * 1.15 - 0.5;
      waterlines[i]!.constant = -l.y;
      body.position.set(x, l.y + rise * l.size, 0.9);
      body.rotation.set(0, l.way > 0 ? 0.25 : Math.PI - 0.25, Math.atan2(-2.3 * k, 1.05));
      body.scale.setScalar(l.size);
      if (!l.out && rise > -0.12) { l.out = true; splash(x, l.y, l.size * 0.8); }
      if (!l.in && k > 0 && rise < 0.05) { l.in = true; splash(x + l.way * l.size * 0.12, l.y, l.size); }
    });
    s.rings.forEach((r, i) => {
      const age = (now - r.from) / 1.7;
      const on = age > 0 && age < 1;
      dummy.position.set(r.x, r.y, 0.8);
      dummy.rotation.set(0, 0, 0);
      const wide = r.size * (0.25 + 1.3 * Math.sqrt(Math.max(0, age)));
      dummy.scale.set(on ? wide : 0, on ? wide * 0.26 : 0, on ? 1 - age : 0.001);
      dummy.updateMatrix();
      rings.current!.setMatrixAt(i, dummy.matrix);
    });
    s.splashes.forEach((p, i) => {
      const age = now - p.from;
      for (let d = 0; d < DROPS; d++) {
        const own = (d * 0.618) % 1;
        const y = p.size * ((0.9 + own * 1.1) * age - 2.1 * age * age);
        const size = age < 1.1 && y > -0.03 ? p.size * (0.06 + 0.07 * ((d * 0.37) % 1)) : 0;
        dummy.position.set(p.x + ((d / (DROPS - 1)) * 2 - 1) * (0.12 + age * 0.5) * p.size, p.y + y, 0.95);
        dummy.scale.set(size, size * 1.5, size ? 1.1 : 0.001);
        dummy.updateMatrix();
        drops.current!.setMatrixAt(i * DROPS + d, dummy.matrix);
      }
    });
    rings.current!.instanceMatrix.needsUpdate = drops.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      {[things.one, things.two].map((skin, i) => <mesh key={i} ref={(m) => void (bodies.current[i] = m)} geometry={things.body} material={skin} visible={false} frustumCulled={false} castShadow={quality.tier === "high"} />)}
      <instancedMesh ref={rings} args={[undefined, things.ripple, RINGS]} frustumCulled={false} renderOrder={2}><planeGeometry /></instancedMesh>
      <instancedMesh ref={drops} args={[undefined, things.drop, SPLASHES * DROPS]} frustumCulled={false} renderOrder={5}><planeGeometry /></instancedMesh>
    </>
  );
}
