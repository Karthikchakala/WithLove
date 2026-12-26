"use client";

import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { createFlameMaterial, createGlowMaterial } from "@/features/stage/billboards";
import { Many, seeded, Studio, type Item } from "@/features/stage/parts";
import { Falling, joined, lathe, painted, useClock, useTap } from "./festive";
import { Glow, PrintMesh, useDispose, useDrag, useFraming, usePrints } from "./kit";
import type { SceneProps } from "./registry";

const RADIUS = 1.72;
/** Where the snow lies inside the globe. */
const FLOOR = -1.02;
const COLOURS = ["#ff4f81", "#ffc02e", "#3fc3b4", "#8a6bf0", "#ffffff", "#ff8a4c", "#ffffff"];
const dummy = new THREE.Object3D();

export default function SnowGlobe({ photos, quality }: SceneProps) {
  useFraming({ fov: 30, halfWidth: 1.95, halfHeight: 3.5, centre: 0, raise: 0.35 });
  const prints = usePrints(photos, 1, quality.tier === "high" ? 768 : 512, 4);
  const time = useClock();
  const drag = useDrag();
  const inside = useRef<THREE.Group>(null);
  const globe = useRef<THREE.Group>(null);
  const shake = useRef({ last: 0, force: 1, nudged: -9 });
  useTap(0, () => void (shake.current.nudged = time.current));
  useFrame((_, frame) => {
    const delta = Math.min(frame, 0.05);
    const offset = drag(delta);
    const s = shake.current;
    const speed = Math.abs(offset - s.last) / Math.max(delta, 0.001);
    s.last = offset;
    const t = time.current;
    // A first flurry by itself, then every swipe or tap stirs it up again.
    s.force = Math.max(t < 1.6 ? 1 : 0, Math.min(1, speed / 3.5), t - s.nudged < 0.45 ? 0.9 : 0);
    inside.current!.rotation.y = t * 0.3 + offset;
    const sway = s.force * 0.05;
    globe.current!.rotation.z = THREE.MathUtils.damp(globe.current!.rotation.z, Math.sin(t * 22) * sway, 14, delta);
  });
  return (
    <>
      <Studio />
      <directionalLight position={[-3, 5, 6]} intensity={1.5} color="#fff3e6" />
      <group position-y={0.05} ref={globe}>
        <group ref={inside}>
          {/* One photo on each side of a block, so there is always one facing the front. */}
          {[0, 1, 2, 3].map((side) => (
            <group key={side} rotation-y={(side * Math.PI) / 2}>
              <group position={[0, -0.02, 0.66]}><PrintMesh print={prints[side % prints.length]!} max={[1.34, 1.34]} gap={0.012} /></group>
            </group>
          ))}
          <Party />
        </group>
        <Confetti count={Math.round(240 * quality.particles) + 60} shake={shake} />
        <Glass />
      </group>
      <Base />
      <Sparkles count={Math.round(50 * quality.particles) + 12} />
    </>
  );
}

/** A cake on top of the photo block, with presents and balloons around it. */
function Party() {
  const things = useMemo(() => ({
    block: new RoundedBoxGeometry(1.24, 1.42, 1.24, 2, 0.04),
    snow: lathe([[0, 0.12], [0.6, 0.1], [1.1, 0.03], [1.36, -0.05]], 40),
    cake: joined([
      painted(lathe([[0, 0], [0.4, 0], [0.42, 0.03], [0.42, 0.2], [0.38, 0.24], [0, 0.24]], 32), "#ff9dbb"),
      painted(lathe([[0, 0.24], [0.26, 0.24], [0.28, 0.27], [0.28, 0.4], [0.24, 0.44], [0, 0.44]], 32), "#fff6ec"),
      ...Array.from({ length: 12 }, (_, i) => painted(new THREE.SphereGeometry(0.05, 8, 6).translate(Math.cos((i / 12) * Math.PI * 2) * 0.4, 0.23, Math.sin((i / 12) * Math.PI * 2) * 0.4), "#fff6ec")),
      ...[0, 1, 2].map((i) => painted(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 8).translate(Math.cos(i * 2.1) * 0.13, 0.52, Math.sin(i * 2.1) * 0.13), ["#5aa9f0", "#ffc02e", "#8a6bf0"][i]!)),
    ]),
    gift: new RoundedBoxGeometry(0.3, 0.3, 0.3, 2, 0.02),
    strip: new THREE.BoxGeometry(0.31, 0.31, 0.07),
    balloon: new THREE.SphereGeometry(0.17, 18, 14).scale(1, 1.18, 1),
    flame: createFlameMaterial(),
  }), []);
  useDispose(things);
  const [gifts, strips, balloons] = useMemo(() => {
    const spots = [0.6, 1.9, 2.7, 3.8, 5.0, 5.8].map((angle, i) => ({ x: Math.cos(angle) * 1.13, z: Math.sin(angle) * 1.13, size: 0.7 + (i % 3) * 0.18, spin: angle * 2, colour: ["#ff5c86", "#36b3a6", "#7d63e6", "#ffb52e", "#4aa3ff", "#ff7a4d"][i]! }));
    return [
      spots.map((s): Item => ({ at: [s.x, FLOOR + 0.13 * s.size + 0.02, s.z], scale: s.size, colour: s.colour, spin: s.spin })),
      spots.map((s): Item => ({ at: [s.x, FLOOR + 0.13 * s.size + 0.02, s.z], scale: s.size, colour: "#fff4d6", spin: s.spin })),
      [0.3, 1.3, 2.4, 3.4, 4.4, 5.5].map((angle, i): Item => ({ at: [Math.cos(angle) * 0.62, 1.05 + (i % 2) * 0.16, Math.sin(angle) * 0.62], scale: 0.85, colour: ["#ff5c86", "#ffc02e", "#5fc9f0"][i % 3] })),
    ];
  }, []);
  const flames = useRef<THREE.InstancedMesh>(null);
  const time = useClock();
  useFrame(() => {
    for (let i = 0; i < 3; i++) {
      dummy.position.set(Math.cos(i * 2.1) * 0.13, 1.36, Math.sin(i * 2.1) * 0.13);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.11, 0.17 * (1 + 0.08 * Math.sin(time.current * 13 + i * 2)), 1);
      dummy.updateMatrix();
      flames.current!.setMatrixAt(i, dummy.matrix);
    }
    flames.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <mesh geometry={things.block} position-y={-0.05}><meshStandardMaterial color="#c21e5a" roughness={0.45} /></mesh>
      <mesh geometry={things.snow} position-y={FLOOR}><meshStandardMaterial color="#fdfbff" roughness={0.9} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={things.cake} position-y={0.66}><meshStandardMaterial vertexColors roughness={0.5} /></mesh>
      <Many geometry={things.gift} items={gifts} roughness={0.5} painted={false} />
      <Many geometry={things.strip} items={strips} roughness={0.4} painted={false} />
      <Many geometry={things.balloon} items={balloons} roughness={0.2} painted={false} />
      <instancedMesh ref={flames} args={[undefined, things.flame, 3]} frustumCulled={false} renderOrder={1}><planeGeometry /></instancedMesh>
    </>
  );
}

/** Paper bits with a little weight: stirred up by a shake, slowed by the water, resting on the snow. */
function Confetti({ count, shake }: { count: number; shake: { current: { force: number } } }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const bit = useMemo(() => ({ bit: new THREE.CircleGeometry(0.5, 6) }), []);
  useDispose(bit);
  const bits = useMemo(() => {
    const random = seeded(23);
    return Array.from({ length: count }, () => {
      const angle = random() * Math.PI * 2;
      const out = Math.sqrt(random()) * 1.3;
      return { at: new THREE.Vector3(Math.cos(angle) * out, FLOOR + random() * 2, Math.sin(angle) * out), v: new THREE.Vector3(), phase: random() * 6.3, size: 0.045 + random() * 0.045, spin: 1 + random() * 3 };
    });
  }, [count]);
  useLayoutEffect(() => {
    const paint = new THREE.Color();
    bits.forEach((_, i) => ref.current!.setColorAt(i, paint.set(COLOURS[i % COLOURS.length]!)));
    ref.current!.instanceColor!.needsUpdate = true;
  }, [bits]);
  const time = useClock();
  useFrame((_, frame) => {
    const delta = Math.min(frame, 0.05);
    const t = time.current;
    const { force } = shake.current;
    for (let i = 0; i < bits.length; i++) {
      const { at, v, phase, size, spin } = bits[i]!;
      if (force > 0) {
        // A swirl round the middle with an upward kick, different for each piece.
        v.x += (-at.z * 1.6 + Math.sin(phase * 7 + t * 3) * 2.2) * force * delta * 3;
        v.z += (at.x * 1.6 + Math.cos(phase * 5 + t * 3) * 2.2) * force * delta * 3;
        v.y += (2.2 + Math.sin(phase * 3 + t * 4) * 2.4) * force * delta * 3;
      }
      const slow = Math.exp(-1.5 * delta);
      v.multiplyScalar(slow);
      v.y -= 0.42 * delta;
      at.addScaledVector(v, delta);
      at.x += Math.sin(t * 1.3 + phase) * 0.05 * delta;
      const floor = FLOOR + 0.1 - 0.05 * (at.x * at.x + at.z * at.z);
      const resting = at.y <= floor;
      if (resting) { at.y = floor; v.set(v.x * 0.8, Math.max(0, v.y), v.z * 0.8); }
      const reach = at.length();
      const wall = RADIUS - 0.1;
      if (reach > wall) {
        at.multiplyScalar(wall / reach);
        v.addScaledVector(at, (-1.3 * v.dot(at)) / (wall * wall));
      }
      dummy.position.copy(at);
      if (resting) dummy.rotation.set(-Math.PI / 2, 0, phase);
      else dummy.rotation.set(t * spin + phase, phase, t * spin * 0.6);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      ref.current!.setMatrixAt(i, dummy.matrix);
    }
    ref.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh key={count} ref={ref} args={[bit.bit, undefined, count]} frustumCulled={false}>
      <meshStandardMaterial roughness={0.4} metalness={0.2} side={THREE.DoubleSide} />
    </instancedMesh>
  );
}

/** Clear in the middle and bright at the rim, with a window's reflection. Much cheaper than true glass. */
function Glass() {
  const things = useMemo(() => ({
    ball: new THREE.SphereGeometry(RADIUS, 48, 32),
    shine: new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec3 vNormal; varying vec3 vSeen;
        void main() {
          vec4 seen = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal); vSeen = normalize(-seen.xyz);
          gl_Position = projectionMatrix * seen;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vNormal; varying vec3 vSeen;
        void main() {
          vec3 n = normalize(vNormal);
          float rim = pow(1.0 - max(0.0, dot(n, normalize(vSeen))), 2.6);
          vec2 p = n.xy - vec2(-0.5, 0.55);
          p = mat2(0.8, -0.6, 0.6, 0.8) * p;
          float window = smoothstep(0.17, 0.13, abs(p.x)) * smoothstep(0.1, 0.06, abs(p.y)) * 0.5;
          float low = smoothstep(0.16, 0.0, length(n.xy - vec2(0.55, -0.55))) * 0.22;
          gl_FragColor = vec4(mix(vec3(0.86, 0.94, 1.0), vec3(1.0), window), clamp(rim * 0.75 + window + low + 0.03, 0.0, 0.92));
        }
      `,
    }),
  }), []);
  useDispose(things);
  return <mesh geometry={things.ball} material={things.shine} renderOrder={3} />;
}

function Base() {
  const things = useMemo(() => ({
    wood: lathe([[0, 0], [1.5, 0], [1.56, 0.06], [1.5, 0.16], [1.38, 0.2], [1.3, 0.5], [1.22, 0.62], [1.0, 0.66], [0, 0.66]], 56),
    band: lathe([[1.345, 0.24], [1.385, 0.24], [1.36, 0.38], [1.32, 0.38]], 56),
    shade: createGlowMaterial("#3a1d4d"),
  }), []);
  useDispose(things);
  return (
    <group position-y={-1.86}>
      <group position={[0, 0, -0.8]}><Glow material={things.shade} size={[5.4, 1.1]} strength={0.4} /></group>
      <mesh geometry={things.wood}><meshStandardMaterial color="#7d3a22" roughness={0.35} /></mesh>
      <mesh geometry={things.band}><meshStandardMaterial color="#ffce6b" metalness={0.9} roughness={0.25} /></mesh>
    </group>
  );
}

function Sparkles({ count }: { count: number }) {
  const flake = useMemo(() => ({ flake: new THREE.CircleGeometry(0.5, 8) }), []);
  useDispose(flake);
  return <Falling geometry={flake.flake} colours={["#ffffff", "#fff3fa"]} count={count} area={[14, 9, 3]} centre={[0, 0, -3]} size={0.06} speed={0.3} />;
}
