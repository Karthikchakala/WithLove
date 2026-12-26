"use client";

import { useFrame } from "@react-three/fiber";
import { useCallback, useMemo, useRef } from "react";
import * as THREE from "three";
import { createGlowMaterial } from "@/features/stage/billboards";
import { seeded, Studio } from "@/features/stage/parts";
import { joined, painted, useClock, useHalfWidth, useTap } from "./festive";
import { fitText, Glow, PrintMesh, siteFont, useDispose, useDrawing, useDrag, useFraming, usePrints, type Print } from "./kit";
import type { SceneProps } from "./registry";

/** Seconds before the screen wakes, and how long each level shows. */
const BOOT = 1.5;
const LEVEL = 4.2;
const PINK = "#ff3d9a";
const CYAN = "#35e6ff";
const GOLD = "#ffd84d";
const { clamp, damp } = THREE.MathUtils;

export default function NeonArcade({ photos, quality, spell }: SceneProps) {
  useFraming({ fov: 30, halfWidth: 1.85, halfHeight: 3.5, centre: 0, raise: 0.35 });
  const half = useHalfWidth(1.85, 3.5);
  const prints = usePrints(photos, 3, quality.tier === "high" ? 768 : 512, 9);
  const time = useClock();
  const drag = useDrag();
  /** The level on screen, and when it began. */
  const level = useRef({ at: 0, began: BOOT });
  const cabinet = useRef<THREE.Group>(null);
  const next = () => {
    if (time.current - level.current.began > 0.7) level.current = { at: level.current.at + 1, began: time.current };
  };
  useTap(0, () => void (time.current > BOOT + 0.8 && next()));
  useFrame((_, frame) => {
    if (time.current - level.current.began > LEVEL) next();
    cabinet.current!.rotation.y = Math.sin(drag(Math.min(frame, 0.05)) * 0.8) * 0.5 + Math.sin(time.current * 0.4) * 0.09;
  });
  // On a laptop, unlocked levels also light up in frames on either side.
  const spots = useMemo(() => (half < 3.6 ? [] : [[-1, 0], [1, 0], [-1, 1], [1, 1], ...(half > 5.2 ? [[-2, 0], [2, 0], [-2, 1], [2, 1]] : [])]
    .slice(0, prints.length).map(([side, row]) => ({ x: Math.sign(side!) * (Math.abs(side!) === 1 ? 2.55 : 4.35), y: row ? -1.35 : 0.55, z: Math.abs(side!) * -0.35, turn: side! * -0.16 }))), [half, prints.length]);
  return (
    <>
      <Studio />
      <directionalLight position={[-2, 5, 6]} intensity={0.55} color="#c9b8ff" />
      <Floor />
      <group ref={cabinet} position={[0, -0.42, 0]}>
        <Cabinet name={spell ?? ""} />
        <Screen prints={prints} level={level} />
        <Controls level={level} />
      </group>
      {spots.map((spot, i) => <Unlocked key={i} {...spot} index={i} print={prints[i]!} level={level} />)}
      <Pixels count={Math.round(46 * quality.particles) + 12} half={half} />
    </>
  );
}

type Level = { current: { at: number; began: number } };

function neon(points: readonly (readonly [number, number, number])[], closed = false) {
  const path = new THREE.CurvePath<THREE.Vector3>();
  const at = points.map((p) => new THREE.Vector3(...p));
  (closed ? [...at, at[0]!] : at).reduce((a, b) => (path.add(new THREE.LineCurve3(a, b)), b));
  return joined(path.curves.map((line) => new THREE.TubeGeometry(line as THREE.LineCurve3, 1, 0.022, 6)));
}

function Cabinet({ name }: { name: string }) {
  const things = useMemo(() => {
    // The side of the machine, seen from the left, pushed out to its full width.
    const side = new THREE.Shape(([[-0.75, -1.75], [0.55, -1.75], [0.55, -0.62], [0.92, -0.42], [0.9, -0.27], [0.42, -0.12], [0.16, 1.32], [0.62, 1.44], [0.62, 1.98], [-0.75, 1.98]] as const).map(([x, y]) => new THREE.Vector2(x, y)));
    const wall = (x: number) => new THREE.ExtrudeGeometry(side, { depth: 0.1, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(x + 0.05, 0, 0);
    const body = joined([
      painted(wall(-1.2), "#38207a"), painted(wall(1.2), "#38207a"),
      painted(new THREE.BoxGeometry(2.32, 1.14, 0.1).translate(0, -1.19, 0.44), "#24145a"),
      painted(new THREE.BoxGeometry(2.32, 3.7, 0.1).translate(0, 0.1, -0.66), "#1b0f46"),
      painted(new THREE.BoxGeometry(2.32, 0.1, 1.3).translate(0, 1.93, -0.06), "#24145a"),
      painted(new THREE.PlaneGeometry(2.32, 0.52).rotateX(-1.27).translate(0, -0.27, 0.66), "#2e1a6b"),
      painted(new THREE.BoxGeometry(2.32, 0.18, 0.06).translate(0, -0.4, 0.86), "#24145a"),
      painted(new THREE.PlaneGeometry(2.32, 1.56).rotateX(-0.178).translate(0, 0.6, 0.24), "#0a0720"),
      painted(new THREE.PlaneGeometry(2.32, 0.5).rotateX(Math.PI / 2 - 0.25).translate(0, 1.38, 0.4), "#160c3c"),
      // The coin door.
      painted(new THREE.BoxGeometry(0.62, 0.62, 0.02).translate(0, -1.22, 0.5), "#120a33"),
      painted(new THREE.BoxGeometry(0.05, 0.16, 0.03).translate(-0.13, -1.14, 0.505), "#ffd84d"),
      painted(new THREE.BoxGeometry(0.05, 0.16, 0.03).translate(0.13, -1.14, 0.505), "#ffd84d"),
    ]);
    const edge = (x: number) => neon([[x, -1.72, 0.57], [x, -0.62, 0.57], [x, -0.42, 0.94], [x, -0.26, 0.92], [x, -0.11, 0.44], [x, 1.31, 0.18], [x, 1.43, 0.64], [x, 1.98, 0.64]]);
    return { body, pink: joined([edge(-1.2), edge(1.2)]), cyan: neon([[-1.08, 1.49, 0.66], [1.08, 1.49, 0.66], [1.08, 1.93, 0.66], [-1.08, 1.93, 0.66]], true), sign: new THREE.PlaneGeometry(2.1, 0.4), glow: createGlowMaterial(PINK), blue: createGlowMaterial(CYAN) };
  }, []);
  useDispose(things);
  const words = useCallback((c: CanvasRenderingContext2D, w: number, h: number) => {
    const text = name.toUpperCase();
    const font = siteFont("body");
    c.textAlign = "center";
    c.textBaseline = "middle";
    fitText(c, text, font, w * 0.86, h * 0.62);
    c.font = `800 ${c.font}`;
    // Bold letters are wider than the ones just measured.
    const wide = c.measureText(text).width;
    c.translate(w / 2, h / 2 + h * 0.03);
    if (wide > w * 0.9) c.scale((w * 0.9) / wide, 1);
    c.shadowColor = GOLD;
    c.shadowBlur = 26;
    c.fillStyle = "#fff3b8";
    c.fillText(text, 0, 0);
    c.fillText(text, 0, 0);
  }, [name]);
  const map = useDrawing(1024, 196, words);
  const sign = useRef<THREE.MeshBasicMaterial>(null);
  const time = useClock();
  useFrame(() => {
    const t = time.current;
    // A tube catching, then a steady light.
    sign.current!.opacity = t < 0.5 ? 0.05 : t < 1.3 ? (Math.sin(t * 60) > 0 ? 1 : 0.15) : 1;
  });
  return (
    <>
      <group position={[0, 1.7, -0.3]}><Glow material={things.glow} size={[4.6, 2.6]} strength={0.38} /></group>
      <group position={[0, 0.2, -0.8]}><Glow material={things.blue} size={[6.2, 6]} strength={0.24} /></group>
      <mesh geometry={things.body}><meshStandardMaterial vertexColors roughness={0.75} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={things.pink}><meshBasicMaterial color={PINK} toneMapped={false} /></mesh>
      <mesh geometry={things.cyan}><meshBasicMaterial color={CYAN} toneMapped={false} /></mesh>
      <mesh geometry={things.sign} position={[0, 1.71, 0.65]}><meshBasicMaterial ref={sign} map={map} transparent toneMapped={false} /></mesh>
    </>
  );
}

const SCORE = { w: 1024, h: 120 };

function Screen({ prints, level }: { prints: readonly Print[]; level: Level }) {
  const shown = useRef<(THREE.Group | null)[]>([]);
  const flash = useRef<THREE.MeshBasicMaterial>(null);
  const lines = useMemo(() => ({
    flat: new THREE.PlaneGeometry(1, 1),
    scan: new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { time: { value: 0 }, on: { value: 0 } },
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: /* glsl */ `
        uniform float time; uniform float on; varying vec2 vUv;
        void main() {
          float line = 0.5 + 0.5 * sin(vUv.y * 420.0);
          float roll = smoothstep(0.1, 0.0, abs(fract(vUv.y + time * 0.12) - 0.5));
          vec2 edge = smoothstep(0.0, 0.05, vUv) * smoothstep(0.0, 0.05, 1.0 - vUv);
          float dark = line * 0.1 + (1.0 - edge.x * edge.y) * 0.45;
          gl_FragColor = vec4(vec3(0.55, 0.85, 1.0) * roll, mix(1.0, dark * (1.0 - roll) + roll * 0.06, on));
        }
      `,
    }),
  }), []);
  useDispose(lines);
  const count = prints.length;
  // Every level's caption on one sheet, so changing level only slides the picture.
  const captions = useCallback((c: CanvasRenderingContext2D, w: number, h: number) => {
    const row = h / count;
    c.textBaseline = "middle";
    c.font = `800 ${row * 0.52}px ${siteFont("body")}`;
    for (let i = 0; i < count; i++) {
      const y = row * (i + 0.5);
      c.textAlign = "left";
      c.fillStyle = CYAN;
      c.fillText(`LEVEL ${i + 1}`, w * 0.03, y);
      c.textAlign = "right";
      c.fillStyle = GOLD;
      c.fillText(i === count - 1 ? "ALL UNLOCKED" : "UNLOCKED", w * 0.97, y);
    }
  }, [count]);
  const map = useDrawing(SCORE.w, SCORE.h * count, captions);
  const caption = useRef<THREE.Mesh>(null);
  const time = useClock();
  useFrame(() => {
    const t = time.current;
    const { at, began } = level.current;
    const age = t - began;
    const now = at % count;
    shown.current.forEach((group, i) => {
      if (!group) return;
      group.visible = age > 0 && i === now;
      // Opens from a bright line, like an old television.
      const p = clamp(age / 0.28, 0, 1);
      group.scale.set(clamp(p * 2, 0.02, 1), clamp(p * 2 - 1, 0.015, 1), 1);
    });
    flash.current!.opacity = age < 0 ? 0 : 0.85 * Math.exp(-6 * age);
    lines.scan.uniforms.time!.value = t;
    lines.scan.uniforms.on!.value = clamp((t - BOOT + 0.3) / 0.3, 0, 1);
    map.repeat.set(1, 1 / count);
    map.offset.y = 1 - (now + 1) / count;
    caption.current!.visible = age > 0.3 && (age > 1 || Math.sin(age * 28) > 0);
  });
  return (
    <group position={[0, 0.6, 0.262]} rotation-x={-0.178}>
      {prints.map((print, i) => <group key={i} ref={(g) => void (shown.current[i] = g)} position={[0, -0.1, 0.01]} visible={false}><PrintMesh print={print} max={[1.98, 1.2]} gap={0.004} /></group>)}
      <mesh ref={caption} geometry={lines.flat} position={[0, 0.62, 0.02]} scale={[1.95, 0.2, 1]} visible={false}><meshBasicMaterial map={map} transparent toneMapped={false} /></mesh>
      <mesh geometry={lines.flat} position={[0, 0, 0.03]} scale={[2.24, 1.5, 1]}><meshBasicMaterial ref={flash} color="#d9f6ff" transparent opacity={0} depthWrite={false} toneMapped={false} /></mesh>
      <mesh geometry={lines.flat} material={lines.scan} position={[0, 0, 0.04]} scale={[2.28, 1.54, 1]} />
    </group>
  );
}

function Controls({ level }: { level: Level }) {
  const things = useMemo(() => ({
    stick: joined([painted(new THREE.CylinderGeometry(0.028, 0.028, 0.3, 10).translate(0, 0.15, 0), "#d8d8e8"), painted(new THREE.SphereGeometry(0.1, 18, 14).translate(0, 0.33, 0), "#ff2f5e")]),
    button: new THREE.CylinderGeometry(0.085, 0.095, 0.06, 20),
  }), []);
  useDispose(things);
  const stick = useRef<THREE.Mesh>(null);
  const buttons = useRef<(THREE.Mesh | null)[]>([]);
  const time = useClock();
  useFrame((_, delta) => {
    const age = time.current - level.current.began;
    const push = age > 0 && age < 0.25 ? 0.4 : Math.sin(time.current * 1.4) * 0.06;
    stick.current!.rotation.z = damp(stick.current!.rotation.z, -push, 14, Math.min(delta, 0.05));
    buttons.current.forEach((b, i) => {
      if (!b) return;
      const lit = 0.55 + 0.45 * Math.sin(time.current * 3 - i * 0.9);
      b.position.y = age > 0 && age < 0.2 && i === level.current.at % 4 ? 0 : 0.03;
      (b.material as THREE.MeshStandardMaterial).emissiveIntensity = lit;
    });
  });
  return (
    <group position={[0, -0.25, 0.67]} rotation-x={0.3}>
      <mesh ref={stick} geometry={things.stick} position-x={-0.62} scale={0.72}><meshStandardMaterial vertexColors roughness={0.25} /></mesh>
      {[GOLD, CYAN, PINK, "#7dff9a"].map((colour, i) => (
        <mesh key={colour} ref={(m) => void (buttons.current[i] = m)} geometry={things.button} position={[0.12 + i * 0.25, 0.03, i % 2 ? -0.07 : 0.06]}><meshStandardMaterial color={colour} emissive={colour} roughness={0.35} /></mesh>
      ))}
    </group>
  );
}

function Unlocked({ x, y, z, turn, index, print, level }: { x: number; y: number; z: number; turn: number; index: number; print: Print; level: Level }) {
  const things = useMemo(() => ({ frame: neon([[-0.76, -0.62, 0], [0.76, -0.62, 0], [0.76, 0.62, 0], [-0.76, 0.62, 0]], true), back: new THREE.PlaneGeometry(1.5, 1.22) }), []);
  useDispose(things);
  const picture = useRef<THREE.Group>(null);
  const tube = useRef<THREE.MeshBasicMaterial>(null);
  const group = useRef<THREE.Group>(null);
  const time = useClock();
  const colour = index % 2 ? CYAN : PINK;
  const paint = useMemo(() => new THREE.Color(colour), [colour]);
  useFrame((_, delta) => {
    const { at, began } = level.current;
    const open = at > index || (at === index && time.current > began + 0.4);
    picture.current!.scale.setScalar(damp(picture.current!.scale.x, open ? 1 : 0.001, 7, Math.min(delta, 0.05)));
    tube.current!.color.copy(paint).multiplyScalar(open ? 1 : 0.28);
    group.current!.position.y = y + Math.sin(time.current * 0.9 + index * 1.7) * 0.05;
  });
  return (
    <group ref={group} position={[x, y, z]} rotation-y={turn}>
      <mesh geometry={things.back} position-z={-0.02}><meshBasicMaterial color="#120a33" transparent opacity={0.75} /></mesh>
      <mesh geometry={things.frame}><meshBasicMaterial ref={tube} toneMapped={false} /></mesh>
      <group ref={picture} scale={0.001}><PrintMesh print={print} max={[1.4, 1.12]} gap={0.004} /></group>
    </group>
  );
}

/** Glowing grid lines running towards you. */
function Floor() {
  const things = useMemo(() => ({
    grid: new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { time: { value: 0 } },
      vertexShader: "varying vec2 vAt; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vAt = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: /* glsl */ `
        uniform float time; varying vec2 vAt;
        void main() {
          vec2 g = vec2(vAt.x, vAt.y - time * 0.5) / 0.8;
          vec2 d = abs(fract(g - 0.5) - 0.5) / fwidth(g);
          float line = 1.0 - min(min(d.x, d.y) / 1.6, 1.0);
          float far = smoothstep(-16.0, 1.0, vAt.y) * smoothstep(9.0, 2.0, abs(vAt.x));
          gl_FragColor = vec4(mix(vec3(0.15, 0.7, 1.0), vec3(1.0, 0.2, 0.65), smoothstep(-12.0, 2.0, vAt.y)), line * far * 0.75);
        }
      `,
    }),
  }), []);
  useDispose(things);
  useFrame((_, delta) => void (things.grid.uniforms.time!.value += Math.min(delta, 0.05)));
  return <mesh material={things.grid} rotation-x={-Math.PI / 2} position={[0, -2.18, -6]}><planeGeometry args={[26, 22]} /></mesh>;
}

function Pixels({ count, half }: { count: number; half: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const bits = useMemo(() => {
    const random = seeded(19);
    return Array.from({ length: count }, (_, i) => ({ x: (random() - 0.5) * half * 2.8, y: random() * 7, z: -1.5 - random() * 3, speed: 0.15 + random() * 0.35, size: 0.03 + random() * 0.05, colour: [PINK, CYAN, GOLD][i % 3]! }));
  }, [count, half]);
  const time = useClock();
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const done = useRef<unknown>(null);
  useFrame(() => {
    bits.forEach((b, i) => {
      dummy.position.set(b.x, ((b.y + time.current * b.speed) % 7) - 3.5, b.z);
      dummy.scale.setScalar(b.size);
      dummy.updateMatrix();
      ref.current!.setMatrixAt(i, dummy.matrix);
      if (done.current !== bits) ref.current!.setColorAt(i, new THREE.Color(b.colour));
    });
    if (done.current !== bits) ref.current!.instanceColor!.needsUpdate = true;
    done.current = bits;
    ref.current!.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh key={count} ref={ref} args={[undefined, undefined, count]} frustumCulled={false}><planeGeometry /><meshBasicMaterial toneMapped={false} /></instancedMesh>;
}
