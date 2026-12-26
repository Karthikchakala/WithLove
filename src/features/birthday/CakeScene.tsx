"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import type { QualitySettings } from "@/features/stage/quality";
import { createFlameMaterial, createSmokeMaterial } from "./billboards";
import {
  candleGeometry,
  digitGeometry,
  dripGeometry,
  heartGeometry,
  macaronGeometry,
  meringueGeometry,
  STAND_TOP,
  standGeometry,
  tierGeometry,
} from "./geometry";
import { createStudio } from "./studio";

export const CANDLES = 5;

const LOWER = { radius: 1.3, height: 0.86 };
const UPPER = { radius: 1.0, height: 0.74 };
const LEDGE = STAND_TOP + LOWER.height;
const TOP = LEDGE + UPPER.height + 0.035;
const CANDLE_HEIGHT = 0.6;
const FLAME_Y = TOP + CANDLE_HEIGHT + 0.05;
const TURN_SECONDS = 16;

const PINK = "#f7a1b8";
const MINT = "#9fe0bd";
const BUTTER = "#fbd68a";
const LILAC = "#c4a5f0";
const CORAL = "#f58f98";
const CANDLE_COLOURS = [PINK, BUTTER, LILAC, MINT, "#f77f9c"];
const SPRINKLE_COLOURS = ["#f76fa5", "#ffd670", "#6fd3c1", "#b48df2", "#fff6f0", "#ff9fb6"];

const onCircle = (angle: number, radius: number) => [Math.cos(angle) * radius, Math.sin(angle) * radius] as const;
const candleSpots = Array.from({ length: CANDLES }, (_, i) => onCircle((i / CANDLES) * Math.PI * 2 + Math.PI / 2, 0.6));

// Reused every frame so animation never creates garbage for the browser to collect.
const dummy = new THREE.Object3D();

/** Repeatable randomness: the cake looks the same on every visit. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

type Item = {
  at: readonly [number, number, number];
  scale: number | readonly [number, number, number];
  colour?: string;
  /** Points the shape's top this way. */
  up?: THREE.Vector3;
  spin?: number;
};

type Props = {
  lit: readonly boolean[];
  celebrate: boolean;
  quality: QualitySettings;
  onCandle: (index: number) => void;
  /** Shown as foil balloons. Null when the birth year isn't known. */
  age: number | null;
};

export function CakeScene({ lit, celebrate, quality, onCandle, age }: Props) {
  return (
    <>
      <FitCamera wide={age !== null} />
      <Studio />
      <Turntable quality={quality}>
        <Cake quality={quality} />
        <Flames lit={lit} />
        <Smoke lit={lit} perCandle={Math.max(3, Math.round(8 * quality.particles))} />
        {candleSpots.map(([x, z], i) => (
          // Invisible, finger-sized tap targets. They cost nothing to draw.
          <mesh
            key={i}
            visible={false}
            position={[x, TOP + 0.42, z]}
            onPointerDown={(event) => {
              event.stopPropagation();
              onCandle(i);
            }}
          >
            <cylinderGeometry args={[0.2, 0.2, 1, 6]} />
          </mesh>
        ))}
      </Turntable>
      <GroundShadow />
      {age !== null && <AgeBalloons age={age} quality={quality} />}
      {celebrate && <Confetti count={Math.round(220 * quality.particles)} />}
    </>
  );
}

/** Keeps everything in view on any shape of screen, tall phone or wide laptop. */
function FitCamera({ wide }: { wide: boolean }) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  useLayoutEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera) || size.height === 0) return;
    camera.fov = 24;
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const distance = Math.max(2.05 / half, (wide ? 2.4 : 1.9) / (half * (size.width / size.height))) + 0.6;
    const tilt = THREE.MathUtils.degToRad(14);
    camera.position.set(0, 1.72 + Math.sin(tilt) * distance, Math.cos(tilt) * distance);
    camera.lookAt(0, 1.72, 0);
    camera.updateProjectionMatrix();
  }, [camera, size, wide]);
  return null;
}

function Studio() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useLayoutEffect(() => {
    const studio = createStudio(gl);
    // Keeps pastels true instead of washing them out.
    gl.toneMapping = THREE.NeutralToneMapping;
    scene.environment = studio.texture;
    return () => {
      scene.environment = null;
      studio.dispose();
    };
  }, [gl, scene]);
  return null;
}

/**
 * Turns the cake. Soft shadows are drawn once, then turned with it, because the
 * light sits almost straight overhead. That saves redrawing every shape each frame.
 */
function Turntable({ quality, children }: { quality: QualitySettings; children: ReactNode }) {
  const group = useRef<THREE.Group>(null);
  const light = useRef<THREE.DirectionalLight>(null);
  const gl = useThree((s) => s.gl);
  const baked = useRef<THREE.Matrix4 | null>(null);
  const frame = useRef(0);
  const turnBack = useMemo(() => new THREE.Matrix4(), []);

  useFrame((_, delta) => {
    frame.current++;
    if (frame.current === 1) {
      gl.shadowMap.autoUpdate = false;
      gl.shadowMap.needsUpdate = true;
      return;
    }
    const shadow = light.current!.shadow;
    baked.current ??= shadow.matrix.clone();
    group.current!.rotation.y += (Math.min(delta, 0.05) / TURN_SECONDS) * Math.PI * 2;
    shadow.matrix.copy(baked.current).multiply(turnBack.makeRotationY(-group.current!.rotation.y));
  });

  const mapSize = quality.tier === "high" ? 2048 : 1024;
  return (
    <>
      <directionalLight
        ref={light}
        position={[0.7, 8, 1]}
        intensity={1.15}
        color="#fff4ea"
        castShadow
        shadow-mapSize={[mapSize, mapSize]}
        shadow-radius={5}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      >
        <orthographicCamera attach="shadow-camera" args={[-1.8, 1.8, 1.8, -1.8, 3, 9]} />
      </directionalLight>
      <group ref={group}>{children}</group>
    </>
  );
}

function Cake({ quality }: { quality: QualitySettings }) {
  const s = quality.segments;
  const shapes = useMemo(
    () => ({
      stand: standGeometry(s * 2),
      lower: tierGeometry(LOWER.radius, LOWER.height, s * 2),
      upper: tierGeometry(UPPER.radius, UPPER.height, s * 2),
      drip: dripGeometry(UPPER.radius, s * 8),
      meringue: meringueGeometry(Math.max(27, s)),
      macaron: macaronGeometry(Math.max(24, Math.round(s * 0.8))),
      heart: heartGeometry(s),
      candle: candleGeometry(18),
      wick: new THREE.CylinderGeometry(0.008, 0.01, 0.09, 5),
      bead: new THREE.SphereGeometry(1, 10, 6),
      pearl: new THREE.SphereGeometry(1, 6, 4),
      rod: new THREE.CapsuleGeometry(0.4, 1.6, 1, 5),
    }),
    [s],
  );
  useEffect(() => () => Object.values(shapes).forEach((g) => g.dispose()), [shapes]);
  const items = useMemo(() => decorate(quality.particles), [quality.particles]);

  return (
    <>
      <Solid geometry={shapes.stand} colour="#fffdfb" roughness={0.12} />
      <Solid geometry={shapes.lower} colour="#cfb4f0" roughness={0.55} y={STAND_TOP} />
      <Solid geometry={shapes.upper} colour="#fb9db8" roughness={0.55} y={LEDGE} />
      <Solid geometry={shapes.drip} colour="#ffe4eb" roughness={0.24} y={LEDGE + UPPER.height} />
      <mesh geometry={shapes.heart} position={[0, TOP + 0.27, 0]} scale={0.23} castShadow>
        <meshStandardMaterial color="#d3122f" roughness={0.08} />
      </mesh>
      <Many geometry={shapes.meringue} items={items.meringues} roughness={0.6} />
      <Many geometry={shapes.macaron} items={items.macarons} roughness={0.5} />
      <Many geometry={shapes.candle} items={items.candles} roughness={0.32} />
      <Many geometry={shapes.wick} items={items.wicks} roughness={1} painted={false} />
      <Many geometry={shapes.bead} items={items.beads} roughness={0.35} painted={false} />
      <Many geometry={shapes.pearl} items={items.pearls} roughness={0.25} painted={false} />
      <Many geometry={shapes.rod} items={items.rods} roughness={0.35} painted={false} />
    </>
  );
}

function decorate(density: number) {
  const random = seeded(71);
  const up = new THREE.Vector3(0, 1, 0);
  const outward = (angle: number, lift: number) => new THREE.Vector3(Math.cos(angle), lift, Math.sin(angle)).normalize();
  const pick = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length)]!;

  const meringues: Item[] = [];
  const macarons: Item[] = [];
  const beads: Item[] = [];

  // Around the ledge: macarons standing against the upper tier, meringues between them.
  const ring = ["kiss", BUTTER, "kiss", MINT, BUTTER, "kiss", MINT, "kiss", BUTTER, MINT] as const;
  const RING = 18;
  for (let i = 0; i < RING; i++) {
    const angle = (i / RING) * Math.PI * 2;
    const [x, z] = onCircle(angle, 1.145);
    const what = ring[i % ring.length]!;
    if (what === "kiss") meringues.push({ at: [x, LEDGE - 0.005, z], scale: [0.165, 0.215, 0.165], spin: random() * 6 });
    else macarons.push({ at: [x, LEDGE + 0.155, z], scale: 0.16, colour: what, up: outward(angle, 0.28), spin: random() * 6 });
    const [bx, bz] = onCircle(angle + Math.PI / RING, 1.2);
    beads.push({ at: [bx, LEDGE + 0.035, bz], scale: 0.042, colour: "#f3e6fb" });
  }

  // On top, between the candles.
  const crown = ["kiss", MINT, "kiss", CORAL, "kiss", BUTTER, "kiss", CORAL, "kiss", MINT] as const;
  crown.forEach((what, i) => {
    const angle = ((i + 0.5) / crown.length) * Math.PI * 2 + Math.PI / 2;
    const [x, z] = onCircle(angle, 0.78);
    if (what === "kiss") meringues.push({ at: [x, TOP - 0.005, z], scale: [0.15, 0.2, 0.15], spin: random() * 6 });
    else macarons.push({ at: [x, TOP + 0.1, z], scale: 0.165, colour: what, up: outward(angle, 1.7), spin: random() * 6 });
  });

  // Piped pearls where the cake meets the plate.
  const BASE = 64;
  for (let i = 0; i < BASE; i++) {
    const [x, z] = onCircle((i / BASE) * Math.PI * 2, LOWER.radius + 0.02);
    beads.push({ at: [x, STAND_TOP + 0.058, z], scale: 0.066, colour: "#c6a4ec" });
  }

  const pearls: Item[] = [];
  const rods: Item[] = [];
  const scatter = (count: number, place: () => { at: [number, number, number]; normal: THREE.Vector3 }, rodShare: number) => {
    for (let i = 0; i < count * (0.4 + 0.6 * density); i++) {
      const { at, normal } = place();
      const colour = pick(SPRINKLE_COLOURS);
      if (random() < rodShare) {
        // Lies flat against the icing, at a random angle.
        const lie = new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).cross(normal).normalize();
        rods.push({ at, scale: 0.027, colour, up: lie });
      } else pearls.push({ at, scale: 0.017 + random() * 0.008, colour });
    }
  };
  const wall = (radius: number, from: number, to: number) => () => {
    const angle = random() * Math.PI * 2;
    const [x, z] = onCircle(angle, radius + 0.006);
    return { at: [x, from + random() * (to - from), z] as [number, number, number], normal: outward(angle, 0) };
  };
  const floor = (inner: number, outer: number, y: number) => () => {
    const [x, z] = onCircle(random() * Math.PI * 2, Math.sqrt(inner ** 2 + random() * (outer ** 2 - inner ** 2)));
    return { at: [x, y + 0.01, z] as [number, number, number], normal: up };
  };
  scatter(210, wall(LOWER.radius, STAND_TOP + 0.17, LEDGE - 0.09), 0.3);
  scatter(110, wall(UPPER.radius, LEDGE + 0.06, LEDGE + 0.38), 0.12);
  scatter(150, floor(0.1, 0.93, TOP), 0.15);
  scatter(110, floor(1.03, 1.25, LEDGE), 0.1);

  const candles: Item[] = candleSpots.map(([x, z], i) => ({
    at: [x, TOP - 0.02, z],
    scale: [0.043, CANDLE_HEIGHT, 0.043],
    colour: CANDLE_COLOURS[i]!,
  }));
  const wicks: Item[] = candleSpots.map(([x, z]) => ({ at: [x, TOP + CANDLE_HEIGHT + 0.01, z], scale: 1, colour: "#4a3338" }));
  return { meringues, macarons, beads, pearls, rods, candles, wicks };
}

function Solid({ geometry, colour, roughness, y = 0 }: { geometry: THREE.BufferGeometry; colour: string; roughness: number; y?: number }) {
  return (
    <mesh geometry={geometry} position-y={y} castShadow receiveShadow>
      <meshStandardMaterial color={colour} roughness={roughness} vertexColors />
    </mesh>
  );
}

/** Draws any number of copies of one shape in a single call. */
function Many({ geometry, items, roughness, painted = true }: { geometry: THREE.BufferGeometry; items: readonly Item[]; roughness: number; painted?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current!;
    const colour = new THREE.Color();
    const yAxis = new THREE.Vector3(0, 1, 0);
    const turn = new THREE.Quaternion();
    items.forEach((item, i) => {
      dummy.position.set(...item.at);
      dummy.quaternion.setFromUnitVectors(yAxis, item.up ?? yAxis).multiply(turn.setFromAxisAngle(yAxis, item.spin ?? 0));
      if (typeof item.scale === "number") dummy.scale.setScalar(item.scale);
      else dummy.scale.set(...item.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, colour.set(item.colour ?? "#fff8f4"));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
  }, [items]);

  return (
    <instancedMesh key={items.length} ref={ref} args={[geometry, undefined, items.length]} frustumCulled={false} castShadow receiveShadow>
      <meshStandardMaterial roughness={roughness} vertexColors={painted} />
    </instancedMesh>
  );
}

function GroundShadow() {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const context = canvas.getContext("2d")!;
    const fade = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    fade.addColorStop(0, "rgba(128, 78, 60, 0.6)");
    fade.addColorStop(0.35, "rgba(150, 96, 74, 0.3)");
    fade.addColorStop(1, "rgba(170, 110, 90, 0)");
    context.fillStyle = fade;
    context.fillRect(0, 0, 128, 128);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={-0.01} renderOrder={-1}>
      <planeGeometry args={[4, 3]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

/** Reads left to right: one digit on the right, two either side, three in an arch. */
const BALLOON_SPOTS: Record<number, [number, number, number][]> = {
  1: [[1.62, 2.85, -0.1]],
  2: [[-1.68, 2.8, -0.1], [1.68, 2.8, -0.1]],
  3: [[-1.68, 2.65, -0.1], [0, 3.35, -1.2], [1.68, 2.65, -0.1]],
};

function AgeBalloons({ age, quality }: { age: number; quality: QualitySettings }) {
  const digits = String(age).split("");
  const spots = BALLOON_SPOTS[digits.length];
  if (!spots) return null;
  return digits.map((digit, i) => <Balloon key={`${i}-${digit}`} digit={digit} at={spots[i]!} phase={i * 1.9} detail={quality.segments + 16} />);
}

function Balloon({ digit, at, phase, detail }: { digit: string; at: [number, number, number]; phase: number; detail: number }) {
  const group = useRef<THREE.Group>(null);
  const body = useMemo(() => digitGeometry(digit, detail), [digit, detail]);
  const string = useMemo(() => {
    const points = Array.from({ length: 9 }, (_, i) => new THREE.Vector3(Math.sin(i * 1.5) * 0.035, -0.6 - i * 0.075, 0));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 32, 0.007, 4);
  }, []);
  useEffect(() => () => {
    body.dispose();
    string.dispose();
  }, [body, string]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime + phase;
    group.current!.position.y = at[1] + Math.sin(t * 1.1) * 0.05;
    group.current!.rotation.set(0, Math.sin(t * 0.7) * 0.22, Math.sin(t * 0.9) * 0.05 + (at[0] < 0 ? 0.1 : -0.02));
  });

  return (
    <group ref={group} position={at}>
      <mesh geometry={body}>
        <meshPhysicalMaterial
          color="#ffc4d8"
          emissive="#ff6f9f"
          emissiveIntensity={0.14}
          metalness={0.8}
          roughness={0.14}
          iridescence={0.55}
          iridescenceIOR={1.3}
          iridescenceThicknessMaximum={420}
          envMapIntensity={1.45}
        />
      </mesh>
      <mesh geometry={string}>
        <meshBasicMaterial color="#e58aa2" />
      </mesh>
    </group>
  );
}

function Flames({ lit }: { lit: readonly boolean[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const material = useMemo(createFlameMaterial, []);
  useEffect(() => () => material.dispose(), [material]);
  const sizes = useRef(new Float32Array(CANDLES).fill(1));

  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime;
    for (let i = 0; i < CANDLES; i++) {
      const size = THREE.MathUtils.damp(sizes.current[i]!, lit[i] ? 1 : 0, 12, Math.min(delta, 0.05));
      sizes.current[i] = size < 0.01 ? 0 : size;
      const [x, z] = candleSpots[i]!;
      const flicker = 1 + Math.sin(t * 11 + i * 2.1) * 0.05 + Math.sin(t * 23 + i) * 0.03;
      dummy.position.set(x, FLAME_Y + 0.085 * size, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.3 * sizes.current[i]!, 0.34 * flicker * sizes.current[i]!, 1);
      dummy.updateMatrix();
      ref.current!.setMatrixAt(i, dummy.matrix);
    }
    ref.current!.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[undefined, material, CANDLES]} frustumCulled={false} renderOrder={2}>
      <planeGeometry />
    </instancedMesh>
  );
}

const SMOKE_SECONDS = 1.8;

function Smoke({ lit, perCandle }: { lit: readonly boolean[]; perCandle: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const material = useMemo(createSmokeMaterial, []);
  useEffect(() => () => material.dispose(), [material]);
  const outAt = useRef<(number | null)[]>(Array(CANDLES).fill(null));
  // Kept here because the shared clock restarts whenever the scene is paused off screen.
  const time = useRef(0);
  const count = CANDLES * perCandle;

  useEffect(() => {
    lit.forEach((isLit, i) => {
      if (isLit) outAt.current[i] = null;
      else outAt.current[i] ??= time.current;
    });
  }, [lit]);

  useFrame((_, delta) => {
    time.current += delta;
    let active = false;
    for (let c = 0; c < CANDLES; c++) {
      const start = outAt.current[c];
      const [x, z] = candleSpots[c]!;
      for (let p = 0; p < perCandle; p++) {
        const age = start == null ? 2 : (time.current - start - p * 0.1) / SMOKE_SECONDS;
        const visible = age > 0 && age < 1;
        active ||= visible || (start != null && age <= 0);
        dummy.position.set(x + Math.sin(age * 6 + c) * 0.09 * age, FLAME_Y + age * 0.8, z + Math.cos(age * 5 + c) * 0.06 * age);
        dummy.rotation.set(0, 0, 0);
        const size = visible ? 0.07 + age * 0.22 : 0;
        // The shader reads the third scale as how visible the puff is.
        dummy.scale.set(size, size, visible ? Math.sin(Math.PI * Math.sqrt(age)) : 0.001);
        dummy.updateMatrix();
        ref.current!.setMatrixAt(c * perCandle + p, dummy.matrix);
      }
    }
    ref.current!.visible = active;
    if (active) ref.current!.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh key={count} ref={ref} args={[undefined, material, count]} frustumCulled={false} renderOrder={3}>
      <planeGeometry />
    </instancedMesh>
  );
}

const CONFETTI_COLOURS = ["#f7a1b8", "#fbd68a", "#9fe0bd", "#c4a5f0", "#f58f98", "#8fd0f2"];

function Confetti({ count }: { count: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const age = useRef(0);
  const pieces = useMemo(() => {
    const random = seeded(47);
    return Array.from({ length: count }, () => {
      const push = 0.5 + random() * 1.8;
      const [vx, vz] = onCircle(random() * Math.PI * 2, push);
      return { vx, vz, vy: 2.6 + random() * 2.2, spin: 2 + random() * 6, tilt: random() * Math.PI };
    });
  }, [count]);

  useLayoutEffect(() => {
    const colour = new THREE.Color();
    pieces.forEach((_, i) => ref.current!.setColorAt(i, colour.set(CONFETTI_COLOURS[i % CONFETTI_COLOURS.length]!)));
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
      dummy.position.set(p.vx * drag * 1.6, TOP + 0.3 + p.vy * drag - 0.4 * t * t, p.vz * drag * 1.6);
      dummy.rotation.set(p.tilt + t * p.spin, t * p.spin * 0.7, p.tilt);
      dummy.scale.setScalar(Math.min(1, 5 - t));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh key={count} ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <planeGeometry args={[0.1, 0.055]} />
      <meshBasicMaterial side={THREE.DoubleSide} toneMapped={false} />
    </instancedMesh>
  );
}
