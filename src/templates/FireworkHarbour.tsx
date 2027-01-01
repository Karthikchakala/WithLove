"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { createGlowMaterial } from "@/features/stage/billboards";
import { Many, seeded, Studio, type Item } from "@/features/stage/parts";
import type { QualitySettings } from "@/features/stage/quality";
import { Fireworks, joined, reflected, painted, useClock, useHalfWidth, useRows } from "./festive";
import { fitText, Glow, PrintMesh, siteFont, useDispose, useFraming, usePrints } from "./kit";
import type { SceneProps } from "./registry";
import { Dolphins, Lanterns } from "./water";

/** Where the town meets the water. */
const QUAY = -0.3;
/** The edge everything above is mirrored at. */
const SHORE = QUAY - 0.1;
const COLOURS = ["#ff6b8a", "#ffd166", "#7ee0ff", "#c69bff", "#8dffb0"];

export default function FireworkHarbour({ photos, quality, spell }: SceneProps) {
  useFraming({ fov: 30, halfWidth: 1.85, halfHeight: 3.5, centre: 0, raise: 0.35 });
  const half = useHalfWidth(1.85, 3.5);
  const wide = half > 3;
  const prints = usePrints(photos, 0, quality.tier === "high" ? 768 : 512, 6);
  const spots = useRows(prints.length, half * 0.92, wide ? { centre: -1.5, across: 1.95, down: 1 } : { centre: -1.2, across: 1.66, down: 1.5 });
  return (
    <>
      <Studio />
      <directionalLight position={[-4, 6, 6]} intensity={0.8} color="#c8c4ff" />
      <Sea />
      <Town half={half} />
      <Fireworks quality={quality} colours={COLOURS} half={half * 0.95} low={1} high={2.5} z={-3} ground={QUAY} every={2.4} power={1.1} mirror={SHORE} />
      <Lanterns count={Math.round((wide ? 9 : 5) + (wide ? 7 : 3) * quality.particles)} half={half} far={-0.72} near={wide ? -3.1 : -3.3} />
      <Dolphins half={half} top={-1.1} bottom={-2.7} quality={quality} />
      {Array.from({ length: wide ? (prints.length ? 1 : 2) : 1 }, (_, i) => <Yacht key={i} half={half} order={i} big={wide && !prints.length} />)}
      {spell && <Name words={spell} half={Math.min(half * 0.9, 3.6)} y={wide ? 1.3 : 1.35} quality={quality} />}
      {/* On a laptop only the first row fits below the town. */}
      {spots.slice(0, wide ? Math.ceil(spots.length / (spots.length > Math.floor((half * 0.92 * 2) / 1.95) ? 2 : 1)) : undefined).map((spot, i) => (
        <Boat key={i} x={spot.x} y={wide ? -1.55 : spot.y} phase={spot.phase} front={!wide && spot.y < -1.4}>
          <PrintMesh print={prints[i]!} max={wide ? [1.55, 1.3] : [1.3, 1.02]} gap={0.012} />
        </Boat>
      ))}
    </>
  );
}

/** Their name in sparks: up from the quay, held for a while, then gone in a shower. Drawn in one go. */
const CYCLE = 11;
function Name({ words, half, y, quality }: { words: string; half: number; y: number; quality: QualitySettings }) {
  const things = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 200;
    const c = canvas.getContext("2d", { willReadFrequently: true })!;
    c.textAlign = "center";
    c.textBaseline = "middle";
    fitText(c, words, siteFont("display"), 610, 150);
    c.fillStyle = "#fff";
    c.fillText(words, 320, 104);
    const { data } = c.getImageData(0, 0, 640, 200);
    const inked: [number, number][] = [];
    for (let py = 0; py < 200; py += 2) for (let px = 0; px < 640; px += 2) if (data[(py * 640 + px) * 4 + 3]! > 130) inked.push([px, py]);
    const random = seeded(29);
    // Shuffled, so any number of them still covers the whole word evenly.
    for (let i = inked.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [inked[i], inked[j]] = [inked[j]!, inked[i]!];
    }
    const chosen = inked.slice(0, Math.round(1500 * quality.particles) + 500);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(chosen.flatMap(([px, py]) => [((px - 320) / 320) * half, y + ((100 - py) / 320) * half, -1]), 3));
    geometry.setAttribute("own", new THREE.Float32BufferAttribute(chosen.map(() => random()), 1));
    const sparks = (after = "") => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
      uniforms: { time: { value: 0 }, pixels: { value: 1 }, reach: { value: half }, ground: { value: QUAY } },
      vertexShader: /* glsl */ `
        attribute float own;
        uniform float time, pixels, reach, ground;
        varying float vAlpha; varying vec3 vTint;
        void main() {
          float t = mod(time - 0.6, ${CYCLE.toFixed(1)});
          float along = position.x / reach * 0.5 + 0.5;
          float go = along * 0.9 + own * 0.25;
          float up = clamp((t - go) / 1.1, 0.0, 1.0);
          float eased = 1.0 - pow(1.0 - up, 3.0);
          float fall = max(0.0, t - 8.2 - own * 0.9);
          vec3 at = position;
          at.x = mix(position.x * 0.25 + (own - 0.5) * 0.3, position.x, eased) + (own - 0.5) * fall * 0.5;
          at.y = mix(ground, position.y, eased) - 0.45 * fall * fall;
          at.xy += 0.012 * vec2(sin(time * 3.0 + own * 40.0), cos(time * 2.6 + own * 31.0));
          float twinkle = 0.72 + 0.28 * sin(time * 9.0 + own * 60.0);
          vAlpha = time < 0.6 ? 0.0 : step(0.001, up) * twinkle * (1.0 - smoothstep(0.2, 1.4, fall));
          ${after}
          float hot = 1.0 - smoothstep(0.0, 0.5, t - go - 1.0);
          vTint = mix(mix(vec3(1.0, 0.78, 0.3), vec3(1.0, 0.5, 0.65), along), vec3(1.0), hot * 0.8);
          vec4 seen = modelViewMatrix * vec4(at, 1.0);
          gl_Position = projectionMatrix * seen;
          gl_PointSize = max(1.5, (0.045 + 0.02 * own + 0.05 * hot) * pixels / -seen.z);
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha; varying vec3 vTint;
        void main() {
          float d = length(gl_PointCoord * 2.0 - 1.0);
          if (d > 1.0) discard;
          float core = smoothstep(0.5, 0.0, d);
          gl_FragColor = vec4(mix(vTint, vec3(1.0), core * 0.6), vAlpha * (core + 0.4 * (1.0 - d)));
        }
      `,
    });
    return { geometry, material: sparks(), water: sparks(reflected(SHORE.toFixed(3))) };
  }, [words, half, y, quality.particles]);
  useDispose(things);
  const time = useClock();
  useFrame(({ gl, camera, size }) => {
    for (const { uniforms } of [things.material, things.water]) {
      uniforms.time!.value = time.current;
      uniforms.pixels!.value = (size.height * gl.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov / 2)));
    }
  });
  return [things.material, things.water].map((material, i) => <points key={i} geometry={things.geometry} material={material} frustumCulled={false} renderOrder={2} />);
}

/** A sailing boat crossing slowly, lamp lit, with no photo to carry. */
function Yacht({ half, order, big }: { half: number; order: number; big: boolean }) {
  const things = useMemo(() => {
    const cloth = (points: [number, number][], colour: string) => painted(new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))), colour);
    const [main, trim] = order ? ["#8fd3e8", "#ffffff"] : ["#fff1da", "#ff8a6b"];
    const hull = new THREE.Shape([[-0.62, 0.12], [0.74, 0.18], [0.46, -0.12], [-0.44, -0.12]].map(([x, y]) => new THREE.Vector2(x, y)));
    return {
      boat: joined([
        painted(new THREE.ExtrudeGeometry(hull, { depth: 0.3, bevelEnabled: false }).translate(0, 0, -0.15), order ? "#345c9c" : "#b8433a"),
        painted(new THREE.BoxGeometry(1.24, 0.045, 0.33).translate(0.03, 0.145, 0), "#fff1da"),
        painted(new THREE.CylinderGeometry(0.018, 0.026, 1.5, 8).translate(0, 0.85, 0), "#8a5a36"),
        cloth([[-0.04, 0.3], [-0.04, 1.52], [-0.3, 0.95], [-0.6, 0.3]], main), cloth([[-0.04, 0.3], [-0.04, 0.5], [-0.53, 0.5], [-0.6, 0.3]], trim).translate(0, 0, 0.004),
        cloth([[0.05, 0.3], [0.62, 0.28], [0.3, 0.9], [0.05, 1.38]], trim),
      ]),
      lamp: createGlowMaterial("#ffcf7a"),
    };
  }, [order]);
  useDispose(things);
  const boat = useRef<THREE.Group>(null);
  const time = useClock();
  const size = big ? 0.95 - order * 0.3 : 0.42;
  const y = big ? -1.55 + order * 0.5 : -0.78;
  useFrame(() => {
    const t = time.current;
    const reach = half + 1;
    const way = order ? -1 : 1;
    const along = (((t * (0.07 - order * 0.02) + reach * (order ? 1.45 : 0.62)) % (reach * 2)) - reach) * way;
    boat.current!.position.set(along, y + Math.sin(t * 1.1 + order * 2) * 0.025, big ? -0.4 - order * 0.2 : -0.7);
    boat.current!.rotation.set(0, (way > 0 ? 0 : Math.PI) + Math.sin(t * 0.4) * 0.1, Math.sin(t * 0.9 + order) * 0.03);
  });
  return (
    <group ref={boat} scale={size}>
      <mesh geometry={things.boat}><meshStandardMaterial vertexColors roughness={0.7} side={THREE.DoubleSide} /></mesh>
      <group position={[0.5, 0.3, 0.1]}><Glow material={things.lamp} size={[size, size]} strength={0.85} /></group>
    </group>
  );
}

/** A small sailing boat with a photo for a sail. */
function Boat({ x, y, phase, front, children }: { x: number; y: number; phase: number; front: boolean; children: React.ReactNode }) {
  const things = useMemo(() => {
    const hull = new THREE.Shape([[-0.62, 0.12], [0.7, 0.16], [0.46, -0.14], [-0.44, -0.14]].map(([a, b]) => new THREE.Vector2(a, b)));
    return {
      hull: joined([
        painted(new THREE.ExtrudeGeometry(hull, { depth: 0.34, bevelEnabled: false }).translate(0, 0, -0.17), "#e8553f"),
        painted(new THREE.BoxGeometry(1.24, 0.05, 0.36).translate(0.02, 0.14, 0), "#fff1da"),
        painted(new THREE.CylinderGeometry(0.022, 0.028, 1.42, 8).translate(0, 0.72, -0.05), "#8a5a36"),
        painted(new THREE.ShapeGeometry(new THREE.Shape([[0, 1.42], [0, 1.26], [0.26, 1.34]].map(([a, b]) => new THREE.Vector2(a, b)))), "#ffd166"),
        painted(new THREE.ShapeGeometry(new THREE.Shape([[0, 1.26], [0, 1.42], [0.26, 1.34]].map(([a, b]) => new THREE.Vector2(a, b)))), "#ffd166"),
      ]),
      glow: createGlowMaterial("#ffbf6b"),
    };
  }, []);
  useDispose(things);
  const boat = useRef<THREE.Group>(null);
  const time = useClock();
  useFrame(() => {
    const t = time.current;
    boat.current!.position.set(x + Math.sin(t * 0.25 + phase) * 0.06, y - 0.62 + Math.sin(t * 1.1 + phase) * 0.035, front ? 0.7 : 0);
    boat.current!.rotation.set(0, Math.sin(t * 0.4 + phase) * 0.1, Math.sin(t * 0.9 + phase) * 0.035);
  });
  return (
    <group ref={boat}>
      <group position={[0, 0.7, -0.3]}><Glow material={things.glow} size={[2.6, 2.4]} strength={0.35} /></group>
      <mesh geometry={things.hull}><meshStandardMaterial vertexColors roughness={0.6} side={THREE.DoubleSide} /></mesh>
      <group position={[0, 0.74, 0.03]}>{children}</group>
    </group>
  );
}

function Town({ half }: { half: number }) {
  const things = useMemo(() => ({
    house: joined([new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)]),
    roof: new THREE.CylinderGeometry(0.02, 0.76, 0.5, 4, 1).rotateY(Math.PI / 4).translate(0, 0.25, 0),
    pane: new THREE.PlaneGeometry(1, 1),
    light: joined([painted(new THREE.CylinderGeometry(0.1, 0.16, 1.2, 14).translate(0, 0.6, 0), "#f4efe6"), painted(new THREE.CylinderGeometry(0.122, 0.135, 0.24, 14).translate(0, 0.55, 0), "#d9483b"), painted(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 14).translate(0, 1.28, 0), "#ffe9a0"), painted(new THREE.ConeGeometry(0.14, 0.16, 14).translate(0, 1.44, 0), "#d9483b")]),
    quay: new THREE.BoxGeometry(60, 0.14, 1.6),
    beam: createGlowMaterial("#ffe9a0"),
    hills: new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-30, 0), ...Array.from({ length: 81 }, (_, i) => {
      const x = -30 + i * 0.75;
      return new THREE.Vector2(x, 0.8 + 0.45 * Math.sin(x * 0.5 + 1) + 0.25 * Math.sin(x * 1.3));
    }), new THREE.Vector2(30, 0)])),
  }), []);
  useDispose(things);
  const [houses, roofs, panes] = useMemo(() => {
    const random = seeded(14);
    const [houses, roofs, panes]: [Item[], Item[], Item[]] = [[], [], []];
    const paints = ["#d97b62", "#e6b566", "#6d9bb8", "#b87ba6", "#e8d9c0", "#7fae8a"];
    for (let x = -half * 1.5; x < half * 1.5; ) {
      const [w, h] = [0.3 + random() * 0.18, 0.34 + random() * 0.42];
      x += w;
      houses.push({ at: [x - w / 2, QUAY, -2.2], scale: [w * 0.94, h, 0.4], colour: paints[Math.floor(random() * paints.length)] });
      roofs.push({ at: [x - w / 2, QUAY + h, -2.2], scale: [w * 0.98, 0.42, 0.44], colour: ["#7a3b34", "#5b3f5e", "#8a4a35"][Math.floor(random() * 3)] });
      for (let row = 0.13; row < h - 0.08; row += 0.17) for (const side of [-0.22, 0.22]) {
        if (random() < 0.72) panes.push({ at: [x - w / 2 + side * w, QUAY + row, -1.99], scale: [0.055, 0.08, 1], colour: random() < 0.8 ? "#ffd98a" : "#ffb56b" });
      }
    }
    return [houses, roofs, panes];
  }, [half]);
  const beam = useRef<THREE.Group>(null);
  const time = useClock();
  useFrame(() => void beam.current!.scale.setScalar(0.75 + 0.35 * Math.max(0, Math.sin(time.current * 1.2))));
  const at = half * 0.8;
  return (
    <>
      <mesh geometry={things.hills} position={[0, QUAY, -6]}><meshBasicMaterial color="#1b1b4b" toneMapped={false} /></mesh>
      <mesh geometry={things.quay} position={[0, QUAY - 0.06, -2.2]}><meshStandardMaterial color="#4b4266" roughness={0.9} /></mesh>
      <Many geometry={things.house} items={houses} roughness={0.85} painted={false} />
      <Many geometry={things.roof} items={roofs} roughness={0.8} painted={false} />
      <Lights geometry={things.pane} items={panes} />
      <group position={[at, QUAY, -1.6]}>
        <mesh geometry={things.light}><meshStandardMaterial vertexColors roughness={0.7} /></mesh>
        <group ref={beam} position-y={1.28}><Glow material={things.beam} size={[1.8, 1.8]} strength={0.8} z={0.15} /></group>
      </group>
    </>
  );
}

/** Lit windows, which shine by themselves rather than waiting for the moon. */
function Lights({ geometry, items }: { geometry: THREE.BufferGeometry; items: readonly Item[] }) {
  const set = (mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return;
    const [at, paint] = [new THREE.Matrix4(), new THREE.Color()];
    items.forEach((item, i) => {
      const [w, h] = item.scale as readonly [number, number, number];
      mesh.setMatrixAt(i, at.makeScale(w, h, 1).setPosition(...item.at));
      mesh.setColorAt(i, paint.set(item.colour!));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
  };
  return <instancedMesh key={items.length} ref={set} args={[geometry, undefined, items.length]} frustumCulled={false}><meshBasicMaterial toneMapped={false} /></instancedMesh>;
}

/** Night water with the lights of the town and the sky drawn out along it. */
function Sea() {
  const things = useMemo(() => ({
    // Its top edge is at the quay.
    sheet: new THREE.PlaneGeometry(60, 12).translate(0, -6, 0),
    water: new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 } },
      vertexShader: "varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: /* glsl */ `
        uniform float time; varying vec2 vAt;
        float hash(float n) { return fract(sin(n * 127.1) * 43758.5); }
        void main() {
          float deep = clamp(-vAt.y / 4.0, 0.0, 1.0);
          float wave = sin(vAt.y * 17.0 + time * 1.3 + sin(vAt.x * 1.1 + vAt.y * 2.0 + time * 0.5) * 0.9);
          float x = vAt.x + wave * (0.012 + deep * 0.03);
          float cell = floor(x * 2.6);
          float streak = smoothstep(0.42, 0.0, abs(fract(x * 2.6) - 0.5)) * step(0.35, hash(cell));
          vec3 lamp = mix(vec3(1.0, 0.75, 0.38), vec3(1.0, 0.45, 0.6), hash(cell + 7.0));
          vec3 colour = mix(vec3(0.17, 0.15, 0.42), vec3(0.04, 0.05, 0.2), deep);
          colour += lamp * streak * (0.55 + 0.45 * wave) * 0.4 * (1.0 - smoothstep(0.0, 0.55, deep));
          colour += vec3(0.5, 0.55, 0.9) * smoothstep(0.86, 1.0, wave) * 0.12 * (1.0 - deep);
          gl_FragColor = vec4(colour, 1.0);
          #include <colorspace_fragment>
        }
      `,
    }),
  }), []);
  useDispose(things);
  useFrame((_, delta) => void (things.water.uniforms.time!.value += Math.min(delta, 0.05)));
  return <mesh material={things.water} position={[0, QUAY - 0.1, -1.5]}><primitive object={things.sheet} attach="geometry" /></mesh>;
}
