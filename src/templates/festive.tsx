"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createFlameMaterial, createGlowMaterial } from "@/features/stage/billboards";
import { Many, seeded, type Item } from "@/features/stage/parts";
import type { QualitySettings } from "@/features/stage/quality";
import { PrintMesh, useDispose, useDrag, type Print } from "./kit";

/** Pieces the festival and occasion scenes share. */

const dummy = new THREE.Object3D();

/** A clock that stops while the scene is off screen and never jumps. Call first in a scene. */
export function useClock() {
  const time = useRef(0);
  useFrame((_, delta) => void (time.current += Math.min(delta, 0.05)));
  return time;
}

/** How far the view reaches to each side, matching `useFraming`. */
export function useHalfWidth(halfWidth: number, halfHeight: number) {
  return useThree((s) => Math.max(halfWidth, (halfHeight * s.size.width) / Math.max(1, s.size.height)));
}

/** Taps on the scene, given as a point on the flat plane at depth `z`. Swipes don't count. */
export function useTap(z: number, onTap: (at: THREE.Vector3) => void) {
  const canvas = useThree((s) => s.gl.domElement);
  const camera = useThree((s) => s.camera);
  const latest = useRef(onTap);
  useEffect(() => void (latest.current = onTap));
  useEffect(() => {
    let start = { x: 0, y: 0 };
    const down = (e: PointerEvent) => void (start = { x: e.clientX, y: e.clientY });
    const click = (e: MouseEvent) => {
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) return;
      const box = canvas.getBoundingClientRect();
      const ray = new THREE.Vector3(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2, 0.5).unproject(camera).sub(camera.position);
      latest.current(camera.position.clone().addScaledVector(ray, (z - camera.position.z) / ray.z));
    };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("click", click);
    return () => {
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("click", click);
    };
  }, [canvas, camera, z]);
}

/* ---------- Leaves, petals and flowers ---------- */

/** A leaf hanging down from the origin. `widths` runs from stem to tip; `curl` bends it forward. */
export function leafGeometry(widths: readonly number[], curl = 0.25, crease = 0.06) {
  const position: number[] = [];
  const index: number[] = [];
  const last = widths.length - 1;
  widths.forEach((w, i) => {
    const t = i / last;
    const z = curl * t * t;
    position.push(-w, -t, z, 0, -t, z - crease * Math.min(1, w * 4), w, -t, z);
    if (i < last) {
      const a = i * 3;
      for (const c of [a, a + 1]) index.push(c, c + 3, c + 1, c + 1, c + 3, c + 4);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

export const MANGO_LEAF = [0.02, 0.13, 0.17, 0.15, 0.1, 0.01] as const;
export const PETAL = [0.08, 0.36, 0.46, 0.38, 0.14] as const;

/** A full flower facing up. Darker at the heart; each copy's own colour tints it. */
export function flowerGeometry(layers = 3, petals = 9) {
  const position: number[] = [];
  const colour: number[] = [];
  const at = new THREE.Vector3();
  for (let layer = 0; layer < layers; layer++) {
    const k = layer / Math.max(1, layers - 1);
    // Outer petals lie open; inner ones stand up.
    const lift = THREE.MathUtils.lerp(0.25, 1.15, k);
    const long = THREE.MathUtils.lerp(1, 0.6, k);
    for (let p = 0; p < petals; p++) {
      const angle = ((p + (layer % 2) / 2) / petals) * Math.PI * 2;
      const point = (reach: number, side: number, up: number) => {
        const out = Math.cos(lift) * reach * long;
        at.set(out, Math.sin(lift) * reach * long + up, side * long).applyAxisAngle(THREE.Object3D.DEFAULT_UP, angle);
        return [at.x, at.y, at.z];
      };
      const [root, left, right, tip] = [point(0.05, 0, 0), point(0.62, 0.32, 0.05), point(0.62, -0.32, 0.05), point(1, 0, -0.06)];
      position.push(...root, ...left, ...tip, ...root, ...tip, ...right);
      const [dark, mid, light] = [0.45, 0.85, 1.1].map((v) => v * (0.85 + 0.15 * k));
      for (const v of [dark!, mid!, light!, dark!, light!, mid!]) colour.push(v, v, v);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
  geometry.computeVertexNormals();
  return geometry;
}

type FallingProps = {
  geometry: THREE.BufferGeometry;
  colours: readonly string[];
  count: number;
  /** Width, height and depth of the space they fall through, centred on `centre`. */
  area: readonly [number, number, number];
  centre?: readonly [number, number, number];
  size: number;
  speed?: number;
  metalness?: number;
  /** Seconds before the first ones appear. */
  after?: number;
};

/** Petals, leaves or confetti drifting down for ever. */
export function Falling({ geometry, colours, count, area: [w, h, d], centre: [cx, cy, cz] = [0, 0, 0], size, speed = 0.5, metalness = 0, after = 0 }: FallingProps) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const time = useClock();
  const pieces = useMemo(() => {
    const random = seeded(41);
    return Array.from({ length: count }, () => ({
      x: (random() - 0.5) * w, y: random() * h, z: (random() - 0.5) * d,
      speed: speed * (0.7 + random() * 0.6), spin: 0.6 + random() * 1.6, phase: random() * 6.3, size: size * (0.7 + random() * 0.6),
    }));
  }, [count, w, h, d, speed, size]);
  useLayoutEffect(() => {
    const paint = new THREE.Color();
    pieces.forEach((_, i) => ref.current!.setColorAt(i, paint.set(colours[i % colours.length]!)));
    ref.current!.instanceColor!.needsUpdate = true;
  }, [pieces, colours]);
  useFrame(() => {
    const t = time.current - after;
    pieces.forEach((p, i) => {
      const fallen = p.y + t * p.speed;
      dummy.position.set(cx + p.x + Math.sin(t * 0.7 + p.phase) * 0.35, cy + h / 2 - (((fallen % h) + h) % h), cz + p.z);
      dummy.rotation.set(t * p.spin + p.phase, p.phase * 2 + t * 0.4, Math.sin(t * p.spin * 0.7 + p.phase));
      // With a delay, nothing shows until it has come round from the top.
      dummy.scale.setScalar(after && fallen < h ? 0 : p.size);
      dummy.updateMatrix();
      ref.current!.setMatrixAt(i, dummy.matrix);
    });
    ref.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh key={count} ref={ref} args={[geometry, undefined, count]} frustumCulled={false}>
      <meshStandardMaterial roughness={metalness ? 0.3 : 0.65} metalness={metalness} side={THREE.DoubleSide} />
    </instancedMesh>
  );
}

/* ---------- Fireworks ---------- */

const SHELLS = 8;
const RISE = 0.9;
const LIFE = 2.6;

type FireworksProps = {
  quality: QualitySettings;
  colours: readonly string[];
  /** Where shells burst by themselves: half-width, lowest and highest. */
  half: number;
  low: number;
  high: number;
  z: number;
  ground: number;
  every?: number;
  power?: number;
  /** Height of a shoreline that the bursts are also reflected below. */
  mirror?: number;
};

/** Turns a spark's place into its reflection, trembling with the water. `line` is the shoreline, as shader code. */
export const reflected = (line: string) => `
  at.y = 2.0 * ${line} - at.y;
  at.x += sin(at.y * 15.0 + time * 1.6) * (0.02 + 0.035 * (${line} - at.y));
  at.z = -1.35;
  vAlpha *= at.y > ${line} ? 0.0 : 0.42;
`;

/** Every spark moves on the graphics chip, so a full sky costs one draw. Tapping sends one up. */
export function Fireworks({ quality, colours, half, low, high, z, ground, every = 1.3, power = 1.7, mirror }: FireworksProps) {
  const sparks = Math.round(110 * quality.particles) + 40;
  const time = useClock();
  const next = useRef({ shell: 0, at: 0.4 });
  const random = useMemo(() => seeded(77), []);
  const things = useMemo(() => {
    const count = SHELLS * sparks;
    const geometry = new THREE.BufferGeometry();
    for (const [name, size] of [["position", 3], ["direction", 3], ["tint", 3], ["born", 1]] as const) {
      geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * size).fill(name === "born" ? -99 : 0), size));
    }
    const sky = (after = "") => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
      uniforms: { time: { value: 0 }, pixels: { value: 1 }, ground: { value: ground } },
      vertexShader: /* glsl */ `
        attribute vec3 direction; attribute vec3 tint; attribute float born;
        uniform float time; uniform float pixels; uniform float ground;
        varying vec3 vTint; varying float vAlpha;
        void main() {
          float age = time - born;
          float own = fract(sin(dot(direction, vec3(12.9, 78.2, 37.7))) * 4375.5);
          vec3 at = position;
          float size;
          if (age < 0.0) {
            // On the way up, each spark lags a little, which draws the rocket's tail.
            float k = clamp((age + ${RISE.toFixed(1)} - own * 0.16) / ${RISE.toFixed(1)}, 0.0, 1.0);
            at.y = mix(ground, position.y, 1.0 - (1.0 - k) * (1.0 - k));
            vAlpha = age < -${RISE.toFixed(1)} ? 0.0 : 0.16 * (1.0 - own * 0.7);
            size = 0.09;
          } else {
            float life = age / (${LIFE.toFixed(1)} * (0.65 + 0.35 * own));
            at += direction * (1.0 - exp(-2.6 * age));
            at.y -= 0.32 * age * age;
            vAlpha = (1.0 - smoothstep(0.35, 1.0, life)) * (0.75 + 0.25 * sin(age * 26.0 + own * 40.0));
            size = 0.15 * (1.0 - 0.5 * life);
          }
          ${after}
          vTint = mix(tint, vec3(1.0, 0.96, 0.85), age < 0.0 ? 0.8 : exp(-5.0 * age));
          vec4 seen = modelViewMatrix * vec4(at, 1.0);
          gl_Position = vAlpha <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * seen;
          gl_PointSize = max(1.5, size * pixels / -seen.z);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vTint; varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord * 2.0 - 1.0);
          if (d > 1.0) discard;
          float core = smoothstep(0.45, 0.0, d);
          gl_FragColor = vec4(mix(vTint, vec3(1.0), core * 0.7), vAlpha * (core + 0.55 * (1.0 - d)));
        }
      `,
    });
    return { geometry, material: sky(), water: sky(mirror === undefined ? "" : reflected(mirror.toFixed(3))) };
  }, [sparks, ground, mirror]);
  useDispose(things);

  const launch = (x: number, y: number) => {
    const { geometry } = things;
    const first = next.current.shell * sparks;
    next.current.shell = (next.current.shell + 1) % SHELLS;
    const [one, two] = [0, 0].map(() => new THREE.Color().setStyle(colours[Math.floor(random() * colours.length)]!, THREE.LinearSRGBColorSpace));
    const reach = power * (0.75 + random() * 0.5);
    // Some burst as a clean ring, the rest as a full ball.
    const ring = random() < 0.3;
    const [born, position, direction, tint] = ["born", "position", "direction", "tint"].map((n) => geometry.getAttribute(n) as THREE.BufferAttribute);
    const way = new THREE.Vector3();
    for (let i = first; i < first + sparks; i++) {
      const angle = random() * Math.PI * 2;
      const up = ring ? 0 : random() * 2 - 1;
      const flat = Math.sqrt(1 - up * up);
      way.set(Math.cos(angle) * flat, ring ? Math.sin(angle) : up, ring ? up : Math.sin(angle) * flat).multiplyScalar(reach * (ring ? 1 : 0.55 + 0.45 * Math.cbrt(random())));
      born!.setX(i, time.current + RISE);
      position!.setXYZ(i, x, y, z);
      direction!.setXYZ(i, way.x, way.y, way.z);
      (i % 3 ? one! : two!).toArray(tint!.array, i * 3);
    }
    for (const attribute of [born, position, direction, tint]) attribute!.needsUpdate = true;
  };

  // Water has its own answer to a tap.
  useTap(z, (at) => void ((mirror === undefined || at.y > mirror) && launch(at.x, Math.max(low, at.y))));
  useFrame(({ gl, camera, size }) => {
    for (const { uniforms } of [things.material, things.water]) {
      uniforms.time!.value = time.current;
      uniforms.pixels!.value = (size.height * gl.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov / 2)));
    }
    if (time.current < next.current.at) return;
    launch((random() * 2 - 1) * half, low + random() * (high - low));
    next.current.at = time.current + every * (0.5 + random());
  });
  return (
    <>
      <points geometry={things.geometry} material={things.material} frustumCulled={false} renderOrder={1} />
      {mirror !== undefined && <points geometry={things.geometry} material={things.water} frustumCulled={false} renderOrder={1} />}
    </>
  );
}

/* ---------- Lamps and lights ---------- */

const CLAY = "#b9592f";

function lampGeometry() {
  const profile = [[0, 0], [0.42, 0.01], [0.72, 0.14], [0.98, 0.42], [1, 0.47], [0.9, 0.46], [0.74, 0.34], [0, 0.3]].map(([x, y]) => new THREE.Vector2(x, y));
  const geometry = new THREE.LatheGeometry(profile, 20).toNonIndexed();
  const at = geometry.getAttribute("position");
  const colour = new Float32Array(at.count * 3);
  const [clay, oil] = [new THREE.Color("#ffffff"), new THREE.Color("#ffd98a").multiplyScalar(1.4)];
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    // Pinched into a spout at the front, where the wick rests.
    const front = Math.max(0, z / Math.max(0.01, Math.hypot(x, z))) ** 6;
    at.setXYZ(i, x * (1 - front * 0.1), y + front * 0.06 * Math.hypot(x, z), z * (1 + front * 0.35));
    (Math.hypot(x, z) < 0.76 && y > 0.29 ? oil : clay).toArray(colour, i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colour, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export type Lamp = { at: readonly [number, number, number]; size: number; /** Seconds until it is lit. */ after: number };

/** Clay oil lamps that light one after another. */
export function Lamps({ lamps }: { lamps: readonly Lamp[] }) {
  const things = useMemo(() => ({ clay: lampGeometry(), flame: createFlameMaterial(), glow: createGlowMaterial("#ff9a35") }), []);
  useDispose(things);
  const items = useMemo<Item[]>(() => lamps.map((l) => ({ at: l.at, scale: l.size, colour: CLAY })), [lamps]);
  const flames = useRef<THREE.InstancedMesh>(null);
  const glows = useRef<THREE.InstancedMesh>(null);
  const time = useClock();
  useFrame(() => {
    lamps.forEach(({ at: [x, y, z], size, after }, i) => {
      const age = time.current - after;
      const lit = age < 0 ? 0 : Math.min(1, age / 0.35) * (1 + 0.5 * Math.exp(-3 * age));
      const flicker = 1 + 0.07 * Math.sin(time.current * 11 + i * 2.1) + 0.05 * Math.sin(time.current * 17 + i);
      dummy.rotation.set(0, 0, 0);
      dummy.position.set(x, y + size * 1.05, z + size * 0.95);
      dummy.scale.set(size * 1.5 * lit, size * 1.9 * lit * flicker, 1);
      dummy.updateMatrix();
      flames.current!.setMatrixAt(i, dummy.matrix);
      dummy.scale.set(size * 7 * lit, size * 7 * lit, 0.42 * flicker);
      dummy.updateMatrix();
      glows.current!.setMatrixAt(i, dummy.matrix);
    });
    flames.current!.instanceMatrix.needsUpdate = true;
    glows.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <Many geometry={things.clay} items={items} roughness={0.8} />
      <instancedMesh key={`g${lamps.length}`} ref={glows} args={[undefined, things.glow, lamps.length]} frustumCulled={false} renderOrder={3}><planeGeometry /></instancedMesh>
      <instancedMesh key={`f${lamps.length}`} ref={flames} args={[undefined, things.flame, lamps.length]} frustumCulled={false} renderOrder={4}><planeGeometry /></instancedMesh>
    </>
  );
}

/* ---------- Rangoli ---------- */

/** Coloured powder on the floor, drawn once. `size` is its radius. */
export function Rangoli({ colours, size, points = 12 }: { colours: readonly [string, string, string, string]; size: number; points?: number }) {
  const map = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1024;
    const c = canvas.getContext("2d")!;
    c.translate(512, 512);
    c.lineJoin = "round";
    c.strokeStyle = "#fffaf0";
    const [a, b, d, e] = colours;
    const around = (count: number, draw: (i: number) => void, half = false) => {
      for (let i = 0; i < count; i++) {
        c.save();
        c.rotate(((i + (half ? 0.5 : 0)) / count) * Math.PI * 2);
        draw(i);
        c.restore();
      }
    };
    const petal = (from: number, to: number, width: number, fill: string, line = 7) => {
      const middle = from + (to - from) * 0.45;
      c.beginPath();
      c.moveTo(0, -from);
      c.bezierCurveTo(width, -middle, width * 0.8, -(middle + (to - from) * 0.35), 0, -to);
      c.bezierCurveTo(-width * 0.8, -(middle + (to - from) * 0.35), -width, -middle, 0, -from);
      c.fillStyle = fill;
      c.fill();
      c.lineWidth = line;
      c.stroke();
    };
    const disc = (radius: number, fill: string, line = 7) => {
      c.beginPath();
      c.arc(0, 0, radius, 0, Math.PI * 2);
      c.fillStyle = fill;
      c.fill();
      c.lineWidth = line;
      c.stroke();
    };
    const dots = (count: number, radius: number, size: number, fill: string) =>
      around(count, () => { c.beginPath(); c.arc(0, -radius, size, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); });

    around(points, () => petal(300, 470, 92, a));
    around(points, () => petal(330, 430, 42, d, 5));
    dots(points, 492, 9, "#fffaf0");
    disc(345, b);
    dots(points * 2, 322, 8, "#fffaf0");
    around(points, () => petal(170, 300, 62, e));
    around(points, () => petal(195, 268, 28, a, 4), true);
    disc(190, d);
    around(8, () => petal(40, 178, 58, a));
    around(8, () => petal(70, 150, 26, e, 4));
    disc(52, b);
    dots(8, 32, 6, "#fffaf0");
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  }, [colours, points]);
  useDispose(useMemo(() => ({ map }), [map]));
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={0.01}>
      <planeGeometry args={[size * 2, size * 2]} />
      <meshBasicMaterial map={map} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

/* ---------- Photos on a line ---------- */

export type Line = { half: number; y: number; sag: number; z?: number };
export const lineY = ({ half, y, sag }: Line, x: number) => y + sag * (x / half) ** 2;

/** Photos clipped to a sagging line. When they don't all fit they drift along it, and a swipe pulls them. */
export function PhotoLine({ prints, line, max, colour = "#6d4a35", children }: { prints: readonly Print[]; line: Line; max: [number, number]; colour?: string; children?: ReactNode }) {
  const { half, y, sag, z = 0 } = line;
  const gap = max[0] + 0.3;
  const slides = prints.length * gap > half * 2;
  const shown = slides ? Array.from({ length: prints.length * Math.ceil((half * 2 + gap) / (prints.length * gap)) }, (_, i) => prints[i % prints.length]!) : prints;
  const rope = useMemo(() => {
    const reach = half + 1;
    const points = Array.from({ length: 25 }, (_, i) => (i / 24) * 2 * reach - reach).map((x) => new THREE.Vector3(x, lineY({ half, y, sag }, x), 0));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 48, 0.018, 5);
  }, [half, y, sag]);
  const clip = useMemo(() => new THREE.BoxGeometry(0.07, 0.17, 0.09), []);
  useDispose(useMemo(() => ({ rope, clip }), [rope, clip]));
  const hung = useRef<(THREE.Group | null)[]>([]);
  const drag = useDrag();
  const time = useClock();
  useFrame((_, frame) => {
    const pulled = drag(Math.min(frame, 0.05)) * ((half * 2) / Math.PI);
    const loop = shown.length * gap;
    hung.current.forEach((group, i) => {
      if (!group || i >= shown.length) return;
      let x = (i - (shown.length - 1) / 2) * gap;
      if (slides) x = ((((x - time.current * 0.16 + pulled + loop / 2) % loop) + loop) % loop) - loop / 2;
      group.position.set(x, lineY(line, x), 0.04);
      group.rotation.set(Math.sin(time.current * 0.9 + i) * 0.05, Math.sin(time.current * 0.6 + i * 1.7) * 0.12, Math.sin(time.current * 0.8 + i * 2.3) * 0.035);
      group.visible = Math.abs(x) < half + gap;
    });
  });
  return (
    <group position-z={z}>
      <mesh geometry={rope}><meshStandardMaterial color={colour} roughness={0.9} /></mesh>
      {children}
      {shown.map((print, i) => (
        <group key={i} ref={(g) => void (hung.current[i] = g)}>
          <mesh geometry={clip} position-y={-0.03}><meshStandardMaterial color="#e3b566" roughness={0.6} /></mesh>
          <group position-y={-0.07}><PrintMesh print={print} max={max} gap={0.012} hang /></group>
        </group>
      ))}
    </group>
  );
}

const alongLine = (half: number, spacing: number) => {
  const count = Math.ceil((half + 0.6) / spacing);
  return Array.from({ length: count * 2 + 1 }, (_, i) => (i - count) * spacing);
};

/** Marigolds threaded along a line, with mango leaves hanging behind if wanted. */
export function Garland({ line, colours, leaves = false }: { line: Line; colours: readonly string[]; leaves?: boolean }) {
  const things = useMemo(() => ({ flower: flowerGeometry(3, 8), leaf: leafGeometry(MANGO_LEAF, 0.12) }), []);
  useDispose(things);
  const { half, y, sag } = line;
  const flowers = useMemo<Item[]>(
    () => alongLine(half, 0.15).map((x, i) => ({ at: [x, lineY({ half, y, sag }, x) + 0.02, 0.05], scale: 0.115, colour: colours[i % colours.length], up: new THREE.Vector3(((i % 3) - 1) * 0.3, 0.25, 1).normalize(), spin: i })),
    [half, y, sag, colours],
  );
  const hanging = useMemo<Item[]>(
    () => alongLine(half, 0.17).map((x, i) => ({ at: [x, lineY({ half, y, sag }, x), -0.06 - (i % 2) * 0.03], scale: [0.85, 0.62 + (i % 2) * 0.1, 0.8], colour: ["#3f8f3a", "#5aa845", "#2f7a35"][i % 3], up: new THREE.Vector3((i % 2 ? 1 : -1) * 0.1, 1, 0).normalize() })),
    [half, y, sag],
  );
  return (
    <>
      <Many geometry={things.flower} items={flowers} roughness={0.75} twoSided />
      {leaves && <Many geometry={things.leaf} items={hanging} roughness={0.5} painted={false} twoSided />}
    </>
  );
}

/** Fairy lights along a line. */
export function Bulbs({ line: { half, y, sag }, colours }: { line: Line; colours: readonly string[] }) {
  const things = useMemo(() => ({ ball: new THREE.SphereGeometry(0.045, 10, 8), glow: createGlowMaterial("#ffc56b") }), []);
  useDispose(things);
  const spots = useMemo(() => alongLine(half, 0.32).map((x) => [x + 0.16, lineY({ half, y, sag }, x + 0.16) - 0.05] as const), [half, y, sag]);
  const balls = useRef<THREE.InstancedMesh>(null);
  const glows = useRef<THREE.InstancedMesh>(null);
  const time = useClock();
  useLayoutEffect(() => {
    const paint = new THREE.Color();
    spots.forEach(([x, at], i) => {
      dummy.position.set(x, at, 0.05);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      balls.current!.setMatrixAt(i, dummy.matrix);
      balls.current!.setColorAt(i, paint.set(colours[i % colours.length]!));
    });
    balls.current!.instanceMatrix.needsUpdate = true;
    balls.current!.instanceColor!.needsUpdate = true;
  }, [spots, colours]);
  useFrame(() => {
    spots.forEach(([x, at], i) => {
      dummy.position.set(x, at, 0.06);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.5, 0.5, 0.4 + 0.3 * Math.sin(time.current * 1.8 + i * 1.9));
      dummy.updateMatrix();
      glows.current!.setMatrixAt(i, dummy.matrix);
    });
    glows.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh key={`b${spots.length}`} ref={balls} args={[things.ball, undefined, spots.length]} frustumCulled={false}><meshBasicMaterial toneMapped={false} /></instancedMesh>
      <instancedMesh key={`g${spots.length}`} ref={glows} args={[undefined, things.glow, spots.length]} frustumCulled={false} renderOrder={2}><planeGeometry /></instancedMesh>
    </>
  );
}

/** Rows of photos with a slight stagger. Two across on a phone, more on a laptop, never more than two rows. */
export function useRows(count: number, half: number, { centre, across, down }: { centre: number; across: number; down: number }) {
  return useMemo(() => {
    const columns = Math.min(count, Math.max(1, Math.floor((half * 2) / across)));
    const total = Math.min(count, columns * 2);
    const rows = Math.ceil(total / columns);
    const top = Math.ceil(total / rows);
    return Array.from({ length: total }, (_, i) => {
      const row = i < top ? 0 : 1;
      const inRow = row ? total - top : top;
      const column = i - row * top;
      return { x: (column - (inRow - 1) / 2) * across, y: centre + (rows === 1 ? 0 : (row ? -0.5 : 0.5) * down) + (column % 2 ? 0.12 : -0.06), phase: i * 1.7 };
    });
  }, [count, half, centre, across, down]);
}

/** Joins shapes into one, so they cost a single draw. Frees the originals. */
export function joined(parts: THREE.BufferGeometry[]) {
  const whole = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
  parts.forEach((p) => p.dispose());
  return whole;
}

/** Gives a shape one flat colour, so differently coloured shapes can be joined. */
export function painted(geometry: THREE.BufferGeometry, colour: string) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const { r, g, b } = new THREE.Color(colour);
  const count = flat.getAttribute("position").count;
  flat.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [r, g, b]).flat(), 3));
  return flat;
}

export const lathe = (profile: readonly (readonly [number, number])[], segments: number) =>
  new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), segments);
