"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { QualitySettings } from "./quality";

export const CANDLES = 5;

const CANDLE_RADIUS = 0.62;
const CANDLE_BASE = 1.42;
const FLAME_Y = CANDLE_BASE + 0.62;
const candleSpots = Array.from({ length: CANDLES }, (_, i) => {
  const angle = (i / CANDLES) * Math.PI * 2 + Math.PI / 2;
  return [Math.cos(angle) * CANDLE_RADIUS, Math.sin(angle) * CANDLE_RADIUS] as const;
});
const CANDLE_COLOURS = ["#ff8fa3", "#ffd166", "#8fd3ff", "#b8f2c9", "#d9b8ff"];
const CONFETTI_COLOURS = [...CANDLE_COLOURS, "#ffffff"];

// Reused every frame so animation never creates garbage for the browser to collect.
const dummy = new THREE.Object3D();

/** Repeatable randomness: the cake looks the same on every visit. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

type Props = {
  lit: readonly boolean[];
  celebrate: boolean;
  quality: QualitySettings;
  onCandle: (index: number) => void;
};

export function CakeScene({ lit, celebrate, quality, onCandle }: Props) {
  const cake = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (cake.current) cake.current.rotation.y = Math.sin(clock.elapsedTime * 0.35) * 0.22;
  });

  return (
    <>
      <FitCamera />
      <hemisphereLight args={["#ffe9d6", "#4b2a55", 1.5]} />
      <directionalLight position={[3, 6, 4]} intensity={1.7} color="#fff1e0" />
      <group ref={cake}>
        <CakeBody segments={quality.segments} />
        <Sprinkles count={Math.round(140 * quality.particles)} />
        <Drips />
        <Candles />
        <Flames lit={lit} />
        <Smoke lit={lit} perCandle={Math.max(2, Math.round(6 * quality.particles))} />
        {candleSpots.map(([x, z], i) => (
          // Invisible, finger-sized tap targets. They cost nothing to draw.
          <mesh
            key={i}
            visible={false}
            position={[x, CANDLE_BASE + 0.4, z]}
            onPointerDown={(event) => {
              event.stopPropagation();
              onCandle(i);
            }}
          >
            <cylinderGeometry args={[0.24, 0.24, 1.1, 6]} />
          </mesh>
        ))}
      </group>
      {celebrate && <Confetti count={Math.round(180 * quality.particles)} />}
    </>
  );
}

/** Keeps the whole cake in view on any shape of screen, tall phone or wide laptop. */
function FitCamera() {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  useLayoutEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera) || size.height === 0) return;
    const halfFov = THREE.MathUtils.degToRad(camera.fov / 2);
    const forHeight = 1.75 / Math.tan(halfFov);
    const forWidth = 1.95 / (Math.tan(halfFov) * (size.width / size.height));
    const distance = Math.max(forHeight, forWidth) + 1;
    camera.position.set(0, 0.95 + distance * 0.3, distance * 0.95);
    camera.lookAt(0, 0.95, 0);
    camera.updateProjectionMatrix();
  }, [camera, size]);
  return null;
}

function CakeBody({ segments }: { segments: number }) {
  return (
    <>
      <mesh position={[0, -0.05, 0]}>
        <cylinderGeometry args={[1.75, 1.6, 0.08, segments * 2]} />
        <meshLambertMaterial color="#f7ead9" />
      </mesh>
      <mesh position={[0, 0.36, 0]}>
        <cylinderGeometry args={[1.35, 1.35, 0.74, segments]} />
        <meshLambertMaterial color="#e8788f" />
      </mesh>
      <mesh position={[0, 0.75, 0]}>
        <cylinderGeometry args={[1.39, 1.39, 0.1, segments]} />
        <meshLambertMaterial color="#fff4e6" />
      </mesh>
      <mesh position={[0, 1.06, 0]}>
        <cylinderGeometry args={[0.92, 0.92, 0.6, segments]} />
        <meshLambertMaterial color="#f4a3b1" />
      </mesh>
      <mesh position={[0, 1.38, 0]}>
        <cylinderGeometry args={[0.96, 0.96, 0.1, segments]} />
        <meshLambertMaterial color="#fff4e6" />
      </mesh>
    </>
  );
}

function Drips() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const drips = useMemo(() => {
    const random = seeded(11);
    const ring = (count: number, radius: number, y: number) =>
      Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2;
        const length = 0.7 + random() * 1.1;
        return { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius, y: y - length * 0.09, length };
      });
    return [...ring(22, 1.35, 0.73), ...ring(16, 0.92, 1.36)];
  }, []);

  useLayoutEffect(() => {
    drips.forEach((d, i) => {
      dummy.position.set(d.x, d.y, d.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, d.length, 1);
      dummy.updateMatrix();
      ref.current!.setMatrixAt(i, dummy.matrix);
    });
    ref.current!.instanceMatrix.needsUpdate = true;
  }, [drips]);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, drips.length]} frustumCulled={false}>
      <capsuleGeometry args={[0.075, 0.12, 3, 8]} />
      <meshLambertMaterial color="#fff4e6" />
    </instancedMesh>
  );
}

function Sprinkles({ count }: { count: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const random = seeded(29);
    const colour = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const upper = i % 2 === 0;
      const angle = random() * Math.PI * 2;
      const radius = upper ? Math.sqrt(random()) * 0.86 : 1.02 + random() * 0.3;
      dummy.position.set(Math.cos(angle) * radius, upper ? 1.435 : 0.805, Math.sin(angle) * radius);
      dummy.rotation.set(Math.PI / 2, 0, random() * Math.PI);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      ref.current!.setMatrixAt(i, dummy.matrix);
      ref.current!.setColorAt(i, colour.set(CANDLE_COLOURS[i % CANDLE_COLOURS.length]!));
    }
    ref.current!.instanceMatrix.needsUpdate = true;
    ref.current!.instanceColor!.needsUpdate = true;
  }, [count]);

  return (
    <instancedMesh key={count} ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <cylinderGeometry args={[0.014, 0.014, 0.08, 5]} />
      <meshLambertMaterial />
    </instancedMesh>
  );
}

function Candles() {
  const sticks = useRef<THREE.InstancedMesh>(null);
  const wicks = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const colour = new THREE.Color();
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    candleSpots.forEach(([x, z], i) => {
      dummy.position.set(x, CANDLE_BASE + 0.22, z);
      dummy.updateMatrix();
      sticks.current!.setMatrixAt(i, dummy.matrix);
      sticks.current!.setColorAt(i, colour.set(CANDLE_COLOURS[i]!));
      dummy.position.y = CANDLE_BASE + 0.48;
      dummy.updateMatrix();
      wicks.current!.setMatrixAt(i, dummy.matrix);
    });
    sticks.current!.instanceMatrix.needsUpdate = true;
    sticks.current!.instanceColor!.needsUpdate = true;
    wicks.current!.instanceMatrix.needsUpdate = true;
  }, []);

  return (
    <>
      <instancedMesh ref={sticks} args={[undefined, undefined, CANDLES]} frustumCulled={false}>
        <cylinderGeometry args={[0.055, 0.055, 0.46, 12]} />
        <meshLambertMaterial />
      </instancedMesh>
      <instancedMesh ref={wicks} args={[undefined, undefined, CANDLES]} frustumCulled={false}>
        <cylinderGeometry args={[0.01, 0.01, 0.08, 4]} />
        <meshBasicMaterial color="#3a2430" />
      </instancedMesh>
    </>
  );
}

function Flames({ lit }: { lit: readonly boolean[] }) {
  const outer = useRef<THREE.InstancedMesh>(null);
  const inner = useRef<THREE.InstancedMesh>(null);
  const light = useRef<THREE.PointLight>(null);
  const sizes = useRef(new Float32Array(CANDLES).fill(1));

  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime;
    let total = 0;
    for (let i = 0; i < CANDLES; i++) {
      const target = lit[i] ? 1 : 0;
      const size = THREE.MathUtils.damp(sizes.current[i]!, target, 14, Math.min(delta, 0.05));
      sizes.current[i] = size < 0.01 ? 0 : size;
      total += sizes.current[i]!;

      const [x, z] = candleSpots[i]!;
      const flicker = 1 + Math.sin(t * 11 + i * 2.1) * 0.08 + Math.sin(t * 23 + i) * 0.05;
      dummy.position.set(x, FLAME_Y, z);
      dummy.rotation.set(0, 0, Math.sin(t * 7 + i * 1.7) * 0.12);
      dummy.scale.set(size, size * flicker * 1.9, size);
      dummy.updateMatrix();
      outer.current!.setMatrixAt(i, dummy.matrix);
      dummy.position.y -= 0.03;
      dummy.scale.multiplyScalar(0.52);
      dummy.updateMatrix();
      inner.current!.setMatrixAt(i, dummy.matrix);
    }
    outer.current!.instanceMatrix.needsUpdate = true;
    inner.current!.instanceMatrix.needsUpdate = true;
    // One shared light. Turning its brightness down is free; removing it would recompile every material.
    light.current!.intensity = (total / CANDLES) * (1.5 + Math.sin(t * 9) * 0.15);
  });

  return (
    <>
      <instancedMesh ref={inner} args={[undefined, undefined, CANDLES]} frustumCulled={false} renderOrder={2}>
        <sphereGeometry args={[0.075, 10, 8]} />
        <meshBasicMaterial color="#fffbe0" toneMapped={false} depthTest={false} transparent />
      </instancedMesh>
      <instancedMesh ref={outer} args={[undefined, undefined, CANDLES]} frustumCulled={false} renderOrder={1}>
        <sphereGeometry args={[0.075, 10, 8]} />
        <meshBasicMaterial color="#ffa42e" toneMapped={false} transparent opacity={0.9} />
      </instancedMesh>
      <pointLight ref={light} position={[0, FLAME_Y + 0.2, 0]} color="#ffb35c" distance={6} />
    </>
  );
}

const SMOKE_SECONDS = 1.6;

function Smoke({ lit, perCandle }: { lit: readonly boolean[]; perCandle: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const outAt = useRef<(number | null)[]>(Array(CANDLES).fill(null));
  const clock = useThree((s) => s.clock);
  const count = CANDLES * perCandle;

  useEffect(() => {
    lit.forEach((isLit, i) => {
      if (isLit) outAt.current[i] = null;
      else outAt.current[i] ??= clock.elapsedTime;
    });
  }, [lit, clock]);

  useFrame(({ clock: now }) => {
    let active = false;
    for (let c = 0; c < CANDLES; c++) {
      const start = outAt.current[c];
      const [x, z] = candleSpots[c]!;
      for (let p = 0; p < perCandle; p++) {
        const age = start == null ? 2 : (now.elapsedTime - start - p * 0.09) / SMOKE_SECONDS;
        const visible = age > 0 && age < 1;
        active ||= visible || (start != null && age <= 0);
        dummy.position.set(
          x + Math.sin(age * 5 + p + c) * 0.09 * age,
          FLAME_Y + age * 0.95,
          z + Math.cos(age * 4 + p) * 0.06 * age,
        );
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(visible ? Math.sin(age * Math.PI) * 0.09 : 0);
        dummy.updateMatrix();
        ref.current!.setMatrixAt(c * perCandle + p, dummy.matrix);
      }
    }
    ref.current!.visible = active;
    if (active) ref.current!.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh key={count} ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <sphereGeometry args={[1, 8, 6]} />
      <meshBasicMaterial color="#d9cfdf" transparent opacity={0.28} depthWrite={false} />
    </instancedMesh>
  );
}

function Confetti({ count }: { count: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const age = useRef(0);
  const pieces = useMemo(() => {
    const random = seeded(47);
    return Array.from({ length: count }, () => {
      const angle = random() * Math.PI * 2;
      const push = 0.5 + random() * 1.6;
      return {
        vx: Math.cos(angle) * push,
        vz: Math.sin(angle) * push,
        vy: 3 + random() * 2.4,
        spin: 2 + random() * 6,
        tilt: random() * Math.PI,
      };
    });
  }, [count]);

  useLayoutEffect(() => {
    const colour = new THREE.Color();
    pieces.forEach((_, i) =>
      ref.current!.setColorAt(i, colour.set(CONFETTI_COLOURS[i % CONFETTI_COLOURS.length]!)),
    );
    ref.current!.instanceColor!.needsUpdate = true;
  }, [pieces]);

  useFrame((_, delta) => {
    const mesh = ref.current!;
    age.current += Math.min(delta, 0.05);
    const t = age.current;
    mesh.visible = t < 5;
    if (!mesh.visible) return;
    const drag = (1 - Math.exp(-1.6 * t)) / 1.6;
    pieces.forEach((p, i) => {
      dummy.position.set(p.vx * drag * 1.5, 1.5 + p.vy * drag - 0.42 * t * t, p.vz * drag * 1.5);
      dummy.rotation.set(p.tilt + t * p.spin, t * p.spin * 0.7, p.tilt);
      dummy.scale.setScalar(Math.min(1, 5 - t));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh key={count} ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <planeGeometry args={[0.08, 0.05]} />
      <meshBasicMaterial side={THREE.DoubleSide} />
    </instancedMesh>
  );
}
