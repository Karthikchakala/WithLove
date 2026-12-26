"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createGlowMaterial } from "@/features/stage/billboards";
import { seeded } from "@/features/stage/parts";
import { fit, Glow, PrintMesh, useDispose, useDrag, useFraming, usePrints, type Print } from "./kit";
import type { SceneProps } from "./registry";

const MAX_PHOTOS = 6;
const CARD: [number, number] = [1.4, 1.25];
const dummy = new THREE.Object3D();

/** Everything above the water is drawn a second time upside down, which makes the reflection. */
export default function LanternLake({ photos, quality }: SceneProps) {
  useFraming({ fov: 34, halfWidth: 1.75, halfHeight: 3.5, centre: 2.35, tilt: -2 });
  const chosen = useMemo(() => photos.slice(0, MAX_PHOTOS), [photos]);
  const prints = usePrints(chosen, 1, quality.tier === "high" ? 768 : 512);
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  const spots = useMemo(() => arrange(prints.length, aspect), [prints.length, aspect]);
  const small = useMemo(() => scatter(Math.round(70 * quality.particles) + 10), [quality.particles]);

  const time = useRef(0);
  const view = useRef<THREE.Group>(null);
  const drag = useDrag();
  useFrame((_, frame) => {
    const delta = Math.min(frame, 0.05);
    time.current += delta;
    view.current!.rotation.y = Math.sin(drag(delta) * 0.6) * 0.25;
  });

  return (
    <group ref={view}>
      <Stars count={Math.round(220 * quality.particles) + 40} />
      {[1, -1].map((side) => (
        <group key={side} scale-y={side}>
          <Hills />
          <Moon x={aspect < 1 ? -3.6 : -13} />
          <SmallLanterns lanterns={small} time={time} />
          <PhotoLanterns prints={prints} spots={spots} time={time} reflected={side === -1} />
        </group>
      ))}
      <Water />
    </group>
  );
}

type Spot = { x: number; y: number; z: number; delay: number; phase: number };

/** Two across on a phone, one row or two on a laptop. */
function arrange(count: number, aspect: number): Spot[] {
  const columns = aspect < 0.8 ? Math.min(2, count) : aspect < 1.3 ? Math.min(3, count) : count;
  const rows = Math.ceil(count / columns);
  const random = seeded(31);
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / columns);
    const inRow = Math.min(columns, count - row * columns);
    const column = i - row * columns;
    const spread = aspect < 0.8 ? 1.62 : 1.9;
    return {
      x: (column - (inRow - 1) / 2) * spread + (random() - 0.5) * 0.1,
      y: (rows === 1 ? 2.7 : 1.05 + (rows - 1 - row) * 1.62) + (column % 2 ? (rows === 1 ? 0.35 : 0.12) : 0),
      z: (random() - 0.5) * 0.6,
      delay: 0.6 + i * 0.7,
      phase: random() * 6,
    };
  });
}

function scatter(count: number) {
  const random = seeded(11);
  return Array.from({ length: count }, () => {
    const depth = random();
    return { x: (random() - 0.5) * (14 + depth * 26), y: random() * 11, z: -3 - depth * 22, speed: 0.1 + random() * 0.14, phase: random() * 6, size: 0.2 + random() * 0.12 };
  });
}

type Time = { current: number };

/** Warm at the bottom where the flame is, deeper orange at the top. */
function paintGlow(geometry: THREE.BufferGeometry, bottom: string, middle: string, top: string) {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  const at = geometry.getAttribute("position");
  const [low, mid, high, mix] = [new THREE.Color(bottom), new THREE.Color(middle), new THREE.Color(top), new THREE.Color()];
  const colour = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) {
    const t = (at.getY(i) - min.y) / (max.y - min.y);
    if (t < 0.45) mix.lerpColors(low, mid, t / 0.45);
    else mix.lerpColors(mid, high, (t - 0.45) / 0.55);
    mix.toArray(colour, i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colour, 3));
  return geometry;
}

function SmallLanterns({ lanterns, time }: { lanterns: ReturnType<typeof scatter>; time: Time }) {
  const things = useMemo(() => {
    const profile = [[0.3, -0.5], [0.36, -0.35], [0.45, 0.1], [0.44, 0.36], [0.3, 0.5], [0, 0.54]].map(([x, y]) => new THREE.Vector2(x, y));
    return { paper: paintGlow(new THREE.LatheGeometry(profile, 12), "#fff1b8", "#ffb155", "#d8622c"), glow: createGlowMaterial("#ff9a3d") };
  }, []);
  useDispose(things);
  const paper = useRef<THREE.InstancedMesh>(null);
  const glow = useRef<THREE.InstancedMesh>(null);
  useFrame(() => {
    const t = time.current;
    lanterns.forEach((l, i) => {
      const y = (l.y + t * l.speed) % 11;
      // Fades in off the water and out at the top, so none ever pops.
      const size = l.size * Math.min(1, y / 0.6, (11 - y) / 1.5);
      dummy.position.set(l.x + Math.sin(t * 0.3 + l.phase) * 0.25, y + 0.15, l.z);
      dummy.rotation.set(0, 0, Math.sin(t * 0.8 + l.phase) * 0.06);
      dummy.scale.set(size, size * 1.2, size);
      dummy.updateMatrix();
      paper.current!.setMatrixAt(i, dummy.matrix);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(size * 4.5, size * 4.5, 0.5 + Math.sin(t * 5 + l.phase) * 0.06);
      dummy.updateMatrix();
      glow.current!.setMatrixAt(i, dummy.matrix);
    });
    paper.current!.instanceMatrix.needsUpdate = true;
    glow.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh key={`g${lanterns.length}`} ref={glow} args={[undefined, things.glow, lanterns.length]} frustumCulled={false} renderOrder={1}>
        <planeGeometry />
      </instancedMesh>
      <instancedMesh key={`p${lanterns.length}`} ref={paper} args={[things.paper, undefined, lanterns.length]} frustumCulled={false}>
        <meshBasicMaterial vertexColors toneMapped={false} side={THREE.DoubleSide} />
      </instancedMesh>
    </>
  );
}

/** A paper box with a wooden lid and base, in one piece so each lantern is a single draw. */
function lanternGeometry() {
  const paper = paintGlow(new RoundedBoxGeometry(1, 1, 1, 3, 0.09), "#fff0b4", "#ffb457", "#e0702f");
  const wood = [-0.5, 0.5].map((y) =>
    paintGlow(new THREE.BoxGeometry(0.92, 0.045, 0.84).toNonIndexed().translate(0, y, 0), "#6e2f1c", "#6e2f1c", "#6e2f1c"),
  );
  const whole = mergeGeometries([paper, ...wood]);
  [paper, ...wood].forEach((part) => part.dispose());
  return whole;
}

function PhotoLanterns({ prints, spots, time, reflected }: { prints: readonly Print[]; spots: readonly Spot[]; time: Time; reflected: boolean }) {
  const things = useMemo(
    () => ({
      paper: lanternGeometry(),
      glow: createGlowMaterial("#ff9438"),
    }),
    [],
  );
  useDispose(things);
  const groups = useRef<(THREE.Group | null)[]>([]);
  useFrame(() => {
    const t = time.current;
    spots.forEach((spot, i) => {
      const group = groups.current[i];
      if (!group) return;
      const p = THREE.MathUtils.clamp((t - spot.delay) / 5, 0, 1);
      const lifted = 1 - (1 - p) ** 3;
      group.position.set(spot.x + Math.sin(t * 0.4 + spot.phase) * 0.05, THREE.MathUtils.lerp(0.75, spot.y, lifted) + Math.sin(t * 0.7 + spot.phase) * 0.06, spot.z);
      group.rotation.set(0, Math.sin(t * 0.45 + spot.phase) * 0.16, Math.sin(t * 0.6 + spot.phase) * 0.025);
      group.scale.setScalar(Math.min(1, 0.5 + lifted * 0.5));
    });
  });
  return prints.map((print, i) => {
    const [w, h] = fit(print.ratio, ...CARD);
    return (
      <group key={i} ref={(g) => void (groups.current[i] = g)}>
        {!reflected && <Glow material={things.glow} size={[(w + 0.2) * 2.6, (h + 0.4) * 2.4]} strength={0.75} z={-0.4} />}
        <mesh geometry={things.paper} scale={[w + 0.16, h + 0.26, 0.5]}>
          <meshBasicMaterial vertexColors toneMapped={false} />
        </mesh>
        <PrintMesh print={print} max={CARD} gap={0.262} tint={reflected ? "#c9a08c" : "#fff1de"} />
      </group>
    );
  });
}

/** Dark water laid over the upside-down copy, broken up by moving ripples. */
function Water() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { time: { value: 0 } },
        vertexShader: /* glsl */ `
          varying vec3 vAt;
          void main() {
            vec4 world = modelMatrix * vec4(position, 1.0);
            vAt = world.xyz;
            gl_Position = projectionMatrix * viewMatrix * world;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float time;
          varying vec3 vAt;
          void main() {
            float far = clamp((6.0 - vAt.z) / 30.0, 0.0, 1.0);
            float wave = sin(vAt.z * 5.0 + time * 1.1 + sin(vAt.x * 1.3 + time * 0.5) * 1.6)
                       + sin(vAt.z * 11.0 - time * 1.7 + sin(vAt.x * 2.7 - time * 0.4) * 1.2) * 0.6;
            float ripple = smoothstep(0.2, 1.5, wave) * (1.0 - far * 0.8);
            vec3 colour = mix(vec3(0.03, 0.04, 0.14), vec3(0.17, 0.13, 0.33), far);
            gl_FragColor = vec4(colour + ripple * 0.05, mix(0.5, 0.36, far) + ripple * 0.3);
          }
        `,
      }),
    [],
  );
  useDispose(useMemo(() => ({ material }), [material]));
  useFrame((_, delta) => {
    material.uniforms.time!.value += Math.min(delta, 0.05);
  });
  return (
    <mesh material={material} rotation-x={-Math.PI / 2} position-z={-12} renderOrder={5}>
      <planeGeometry args={[90, 60]} />
    </mesh>
  );
}

function Moon({ x }: { x: number }) {
  const glow = useMemo(() => createGlowMaterial("#cfd4ff"), []);
  useDispose(useMemo(() => ({ glow }), [glow]));
  return (
    <group position={[x, 10.5, -30]}>
      <mesh>
        <circleGeometry args={[1.25, 40]} />
        <meshBasicMaterial color="#f6f1de" toneMapped={false} />
      </mesh>
      <Glow material={glow} size={[9, 9]} strength={0.35} z={-0.1} />
    </group>
  );
}

function Hills() {
  const shapes = useMemo(() => {
    const ridge = (height: number, seed: number) => {
      const shape = new THREE.Shape();
      shape.moveTo(-45, 0);
      for (let x = -45; x <= 45; x += 0.75) {
        shape.lineTo(x, height * (0.55 + 0.3 * Math.sin(x * 0.16 + seed) + 0.18 * Math.sin(x * 0.41 + seed * 2) + 0.05 * Math.sin(x * 1.3 + seed)));
      }
      shape.lineTo(45, 0);
      return new THREE.ShapeGeometry(shape);
    };
    return { back: ridge(4.6, 1), front: ridge(2.6, 4) };
  }, []);
  useDispose(shapes);
  return (
    <>
      <mesh geometry={shapes.back} position-z={-34}>
        <meshBasicMaterial color="#33265f" toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={shapes.front} position-z={-31}>
        <meshBasicMaterial color="#1a1742" toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
    </>
  );
}

function Stars({ count }: { count: number }) {
  const geometry = useMemo(() => {
    const random = seeded(3);
    const at = Array.from({ length: count }, () => [(random() - 0.5) * 60, 5 + random() * 22, -38]).flat();
    const stars = new THREE.BufferGeometry();
    stars.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    return stars;
  }, [count]);
  useDispose(useMemo(() => ({ geometry }), [geometry]));
  return (
    <points geometry={geometry}>
      <pointsMaterial color="#e6e4ff" size={2} sizeAttenuation={false} transparent opacity={0.8} toneMapped={false} />
    </points>
  );
}
