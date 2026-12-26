"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { seeded, Studio } from "@/features/stage/parts";
import { Falling, joined, painted, useClock, useTap } from "./festive";
import { PrintMesh, useDispose, useFraming, usePrints, type Print } from "./kit";
import type { SceneProps } from "./registry";

const PAGE_W = 1.72;
const PAGE_D = 2.5;
/** When the cover opens, and how long each page stays. */
const OPEN = 1.6;
const STAY = 6.5;
const TURN = 1.5;
const { clamp, lerp, smoothstep } = THREE.MathUtils;

type Point = readonly [number, number];
const poly = (points: readonly Point[]) => new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))));
const disc = (x: number, y: number, r: number, sides = 20) => new THREE.CircleGeometry(r, sides).translate(x, y, 0);
const box = (x: number, y: number, w: number, h: number) => new THREE.PlaneGeometry(w, h).translate(x, y + h / 2, 0);
/** Stacks pieces of one sheet a hair apart, so they never flicker. */
const sheet = (parts: readonly (readonly [THREE.BufferGeometry, string])[]) => joined(parts.map(([g, colour], i) => painted(g.translate(0, 0, i * 0.004), colour)));

const hill = (height: number, bumps: number, phase: number, half = 1.6) =>
  poly([[-half, 0], ...Array.from({ length: 33 }, (_, i): Point => {
    const x = -half + (i / 32) * half * 2;
    return [x, height * (0.62 + 0.38 * Math.sin((x / half) * bumps + phase)) * (1 - 0.55 * (x / half) ** 4)];
  }), [half, 0]]);
const cloud = (x: number, y: number, s: number) => [[0, 0, 0.2], [-0.2, -0.05, 0.14], [0.21, -0.04, 0.15], [0.05, 0.1, 0.14]].map(([a, b, r]) => [disc(x + a! * s, y + b! * s, r! * s), "#ffffff"] as const);
const tree = (x: number, h: number, leaf: string) => [[box(x, 0, 0.06, h * 0.4), "#9a6238"], [disc(x, h * 0.62, h * 0.3), leaf], [disc(x - h * 0.16, h * 0.46, h * 0.22), leaf], [disc(x + h * 0.17, h * 0.48, h * 0.2), leaf]] as const;
const pine = (x: number, h: number, leaf: string) => [[box(x, 0, 0.05, h * 0.25), "#7b4a2c"], ...[0.2, 0.42, 0.64].map((y, i) => [poly([[x - h * (0.3 - i * 0.06), h * y], [x + h * (0.3 - i * 0.06), h * y], [x, h * (y + 0.36)]]), leaf] as const)] as const;
const star = (x: number, y: number, r: number) => poly(Array.from({ length: 10 }, (_, i): Point => [x + Math.sin((i * Math.PI) / 5) * (i % 2 ? r * 0.45 : r), y + Math.cos((i * Math.PI) / 5) * (i % 2 ? r * 0.45 : r)]));
const balloon = (x: number, y: number, s: number, colour: string) => [[box(x, y - s * 1.6, 0.012, s * 1.1), "#8b6f63"], [new THREE.CircleGeometry(s * 0.5, 24).scale(0.86, 1, 1).translate(x, y, 0), colour], [disc(x - s * 0.14, y + s * 0.18, s * 0.08), "#ffffff"]] as const;

type World = { page: string; back: () => THREE.BufferGeometry; middle: () => THREE.BufferGeometry; front: () => THREE.BufferGeometry };

/** Each spread is three sheets of cut paper, standing one behind another around a photo. */
const WORLDS: readonly World[] = [
  {
    page: "#cfeec2",
    back: () => sheet([[disc(0.95, 1.95, 0.3, 28), "#ffcf4a"], ...cloud(-0.95, 2.05, 1.1), ...cloud(0.35, 2.35, 0.8)]),
    middle: () => sheet([[hill(0.75, 2.4, 0.5), "#7cc576"], ...tree(-1.3, 1, "#3f9a56"), ...tree(1.28, 1.2, "#57ad5e")]),
    front: () => sheet([[hill(0.3, 4, 2), "#4fa657"], ...[-1.2, -0.75, 0.8, 1.25].flatMap((x, i) => [[box(x, 0.1, 0.03, 0.3), "#2f7d43"], [disc(x, 0.44, 0.1), ["#ff5c8a", "#ffb52e", "#a673f0", "#ff7a4d"][i]!], [disc(x, 0.44, 0.04), "#fff6d6"]] as const)]),
  },
  {
    page: "#bfe6f7",
    back: () => sheet([[disc(-0.9, 1.9, 0.32, 28), "#ff9d5c"], ...cloud(0.85, 2.15, 1.1), ...cloud(-0.2, 2.4, 0.7)]),
    middle: () => sheet([[hill(0.42, 9, 0), "#4fb4e3"], [poly([[-1.5, 0.42], [-0.8, 0.42], [-0.93, 0.2], [-1.37, 0.2]]), "#d9483b"], [box(-1.15, 0.42, 0.03, 0.85), "#8a5a36"], [poly([[-1.11, 1.22], [-1.11, 0.52], [-0.72, 0.52]]), "#ffffff"], [poly([[-1.19, 1.1], [-1.19, 0.52], [-1.45, 0.52]]), "#ffd166"], [box(1.25, 0.3, 0.26, 0.95), "#ffffff"], [box(1.25, 0.6, 0.26, 0.2), "#e5484d"], [box(1.25, 1.25, 0.32, 0.16), "#34405e"], [box(1.25, 1.28, 0.16, 0.1), "#ffe37a"]]),
    front: () => sheet([[hill(0.24, 14, 1.5), "#2b86c5"], [poly([[0.55, 0.25], [0.95, 0.42], [1.0, 0.25]]), "#23587f"], [poly([[-0.85, 0.28], [-0.55, 0.48], [-0.4, 0.26]]), "#ff8f5a"]]),
  },
  {
    page: "#ddd3f8",
    back: () => sheet([[disc(0.9, 2.05, 0.3, 28), "#fff0b8"], [disc(1.02, 2.12, 0.25, 28), "#cfc3f5"], ...[[-1.2, 2.2, 0.12], [-0.6, 2.42, 0.09], [0.2, 2.35, 0.13], [-1.35, 1.7, 0.08], [1.4, 1.6, 0.09]].map(([x, y, r]) => [star(x!, y!, r!), "#ffc83d"] as const)]),
    middle: () => sheet([[hill(0.4, 3, 1), "#8c76d6"], ...[-1.25, 1.25].flatMap((x) => [[box(x, 0.2, 0.44, 1.15), "#f49ac1"], [poly([[x - 0.3, 1.33], [x + 0.3, 1.33], [x, 1.85]]), "#7c4bc9"], [box(x, 0.65, 0.13, 0.26), "#5b3a8f"], [box(x, 1.83, 0.02, 0.2), "#5b3a8f"], [poly([[x, 2.03], [x, 1.88], [x + 0.2, 1.95]]), "#ffcf4a"]] as const)]),
    front: () => sheet([[hill(0.26, 5, 0.4), "#6a51b8"], ...pine(-0.95, 0.62, "#3f8f77"), ...pine(1.0, 0.7, "#3f8f77"), ...pine(1.4, 0.5, "#2f7a66")]),
  },
  {
    page: "#ffe2bd",
    back: () => sheet([...balloon(-1.2, 1.95, 0.5, "#ff5c7a"), ...balloon(-0.72, 2.3, 0.42, "#ffc13d"), ...balloon(1.2, 2.0, 0.5, "#4dabf5"), ...balloon(0.72, 2.32, 0.42, "#7ccf7a")]),
    middle: () => sheet([[box(-1.22, 0, 0.62, 0.42), "#ff8fb0"], [box(-1.22, 0.42, 0.46, 0.34), "#fff3e6"], [box(-1.22, 0.76, 0.3, 0.26), "#ff8fb0"], ...[-1.3, -1.14].flatMap((x) => [[box(x, 1.02, 0.03, 0.18), "#5aa9e6"], [disc(x, 1.24, 0.045), "#ffb300"]] as const), [box(1.2, 0, 0.6, 0.6), "#59b8a5"], [box(1.2, 0, 0.12, 0.6), "#ffd166"], [box(1.2, 0.6, 0.68, 0.14), "#459e8c"], [disc(1.1, 0.8, 0.09), "#ffd166"], [disc(1.3, 0.8, 0.09), "#ffd166"]]),
    front: () => sheet([[hill(0.2, 6, 2), "#f7a35c"], [box(-0.8, 0.1, 0.34, 0.28), "#7f6be0"], [box(-0.8, 0.1, 0.07, 0.28), "#ffe08a"], [box(0.85, 0.1, 0.28, 0.36), "#ff6b81"], [box(0.85, 0.1, 0.06, 0.36), "#fff3e6"]]),
  },
];

export default function PopUpBook({ photos, quality }: SceneProps) {
  useFraming({ fov: 30, halfWidth: 2.12, halfHeight: 3.5, centre: 0, raise: 0.35 });
  const prints = usePrints(photos, 3, quality.tier === "high" ? 768 : 512, 6);
  const time = useClock();
  /** Counts pages turned since the start; the photo and scenery both follow from it. */
  const page = useRef({ at: 0, turned: OPEN });
  const spreads = useRef<(THREE.Group | null)[]>([]);
  const leaf = useRef<THREE.Mesh>(null);
  const cover = useRef<THREE.Group>(null);
  const book = useRef<THREE.Group>(null);
  const things = useMemo(() => ({
    board: new THREE.BoxGeometry(PAGE_W + 0.12, 0.05, PAGE_D + 0.14).translate((PAGE_W + 0.12) / 2, 0, 0),
    paper: new THREE.BoxGeometry(PAGE_W, 0.12, PAGE_D).translate(PAGE_W / 2, 0, 0),
    leaf: new THREE.PlaneGeometry(PAGE_W, PAGE_D, 14, 1).rotateX(-Math.PI / 2).translate(PAGE_W / 2, 0, 0),
    confetti: new THREE.CircleGeometry(0.5, 6),
  }), []);
  useDispose(things);

  const turnPage = () => {
    if (time.current - page.current.turned > TURN + 0.5) page.current = { at: page.current.at + 1, turned: time.current };
  };
  useTap(0, () => void (time.current > OPEN + TURN && turnPage()));
  useFrame(() => {
    const t = time.current;
    if (t - page.current.turned > STAY) turnPage();
    const { at, turned } = page.current;
    const age = t - turned;
    const first = at === 0;

    const opened = smoothstep(t, OPEN - 0.9, OPEN + 0.5);
    cover.current!.rotation.z = lerp(0, Math.PI, opened);
    // Closed, the book sits centred; it slides over as the cover swings away.
    book.current!.position.x = lerp(-PAGE_W / 2, 0, opened);
    book.current!.rotation.y = Math.sin(t * 0.35) * 0.07;

    // The turning page bends: its free edge lags behind the part near the spine.
    const swing = first ? 0 : clamp(age / TURN, 0, 1);
    leaf.current!.visible = swing > 0 && swing < 1;
    if (leaf.current!.visible) {
      const spot = leaf.current!.geometry.getAttribute("position") as THREE.BufferAttribute;
      const base = smoothstep(swing, 0, 1) * Math.PI;
      const bend = Math.sin(swing * Math.PI) * 0.75;
      for (let row = 0; row < 2; row++) {
        let [x, y] = [0, 0.08];
        for (let c = 0; c <= 14; c++) {
          spot.setXY(row * 15 + c, x, y);
          const angle = clamp(base - bend * (c / 14) * 1.3 + bend * 0.45, 0, Math.PI);
          x += (Math.cos(angle) * PAGE_W) / 14;
          y += (Math.sin(angle) * PAGE_W) / 14;
        }
      }
      spot.needsUpdate = true;
      leaf.current!.geometry.computeVertexNormals();
    }

    spreads.current.forEach((group, i) => {
      if (!group) return;
      const now = i === at % prints.length;
      const before = !first && i === (at - 1) % prints.length;
      const down = clamp(age / 0.5, 0, 1);
      group.visible = now ? first ? opened > 0.6 : age > 0.75 : before && down < 1;
      if (!group.visible) return;
      group.children.forEach((layer, k) => {
        const up = now ? clamp((age - (first ? 0.4 : 0.85) - k * 0.14) / 0.75, 0, 1) : 1 - down;
        // Overshoots a little as it snaps upright, the way card does.
        const spring = now ? 1 - Math.cos(up * Math.PI * 2.5) * (1 - up) ** 2 : up;
        layer.rotation.x = -Math.PI / 2 * (1 - spring) - (now ? 0.5 : 0.5 * up) * spring;
      });
    });
  });

  return (
    <>
      <Studio />
      <directionalLight position={[-2.5, 6, 6]} intensity={1.7} color="#fff1dd" castShadow={quality.tier !== "low"} shadow-mapSize={[1024, 1024]} shadow-bias={-0.0006} shadow-normalBias={0.02}>
        <orthographicCamera attach="shadow-camera" args={[-3, 3, 3.5, -3, 0.5, 16]} />
      </directionalLight>
      <group position={[0, -1.35, 0]} rotation-x={0.5}>
        <group ref={book}>
          <mesh geometry={things.board} position-y={-0.09} receiveShadow><meshStandardMaterial color="#a4243f" roughness={0.6} /></mesh>
          <mesh geometry={things.paper} receiveShadow><meshStandardMaterial color="#fff8ea" roughness={0.9} /></mesh>
          <group ref={cover}>
            <mesh geometry={things.board} position-y={0.09} castShadow receiveShadow><meshStandardMaterial color="#a4243f" roughness={0.6} /></mesh>
            <mesh geometry={things.paper} receiveShadow><meshStandardMaterial color="#fff8ea" roughness={0.9} /></mesh>
            <CoverStar />
          </group>
          <mesh ref={leaf} geometry={things.leaf} visible={false} frustumCulled={false} castShadow><meshStandardMaterial color="#fff8ea" roughness={0.9} side={THREE.DoubleSide} /></mesh>
          {prints.map((print, i) => <Spread key={i} print={print} world={WORLDS[i % WORLDS.length]!} hold={(g) => void (spreads.current[i] = g)} />)}
        </group>
      </group>
      <Falling geometry={things.confetti} colours={["#ff7b9c", "#ffc94d", "#6fc3e8", "#9b83e8", "#7fcf8e"]} count={Math.round(36 * quality.particles) + 10} area={[9, 9, 3]} centre={[0, 0, -2]} size={0.09} speed={0.35} />
    </>
  );
}

function Spread({ print, world, hold }: { print: Print; world: World; hold: (group: THREE.Group | null) => void }) {
  const things = useMemo(() => ({ back: world.back(), middle: world.middle(), front: world.front(), ground: new THREE.PlaneGeometry(PAGE_W * 2 - 0.16, PAGE_D - 0.16).rotateX(-Math.PI / 2), stand: new THREE.BoxGeometry(0.1, 0.5, 0.02) }), [world]);
  useDispose(things);
  const card = (geometry: THREE.BufferGeometry) => <mesh geometry={geometry} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.85} side={THREE.DoubleSide} /></mesh>;
  const tall = 1.75;
  return (
    <group ref={hold} visible={false} position-y={0.075}>
      <group position-z={-0.85}>{card(things.back)}</group>
      <group position-z={-0.45}>{card(things.middle)}</group>
      <group position-z={0}>
        <group position={[0, 0.35 + tall / 2, 0]}><PrintMesh print={print} max={[2, tall]} gap={0.012} /></group>
        {[-0.4, 0.4].map((x) => <mesh key={x} geometry={things.stand} position={[x, 0.25, -0.03]} castShadow><meshStandardMaterial color="#e9d5b5" roughness={0.9} /></mesh>)}
      </group>
      <group position-z={0.6}>{card(things.front)}</group>
      <group><mesh geometry={things.ground} rotation-x={0.5} receiveShadow><meshStandardMaterial color={world.page} roughness={0.95} /></mesh></group>
    </group>
  );
}

function CoverStar() {
  const things = useMemo(() => {
    const random = seeded(5);
    return { gold: joined([star(0, 0, 0.42), ...Array.from({ length: 14 }, () => star((random() - 0.5) * 1.4, (random() - 0.5) * 2.1, 0.05 + random() * 0.05))].map((g) => g.rotateX(-Math.PI / 2))) };
  }, []);
  useDispose(things);
  return <mesh geometry={things.gold} position={[PAGE_W / 2, 0.12, 0]}><meshStandardMaterial color="#ffd36b" metalness={0.7} roughness={0.3} /></mesh>;
}
