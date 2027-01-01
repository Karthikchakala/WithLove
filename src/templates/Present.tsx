"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { createGlowMaterial } from "@/features/stage/billboards";
import { seeded } from "@/features/stage/parts";
import { joined, painted, useClock } from "./festive";
import { useDispose } from "./kit";

/** A wrapped box that is really hollow: a lined inside, tissue paper, and a lid that comes off and leans on its side. */

const [W, H, WALL] = [1.5, 1.1, 0.045];
/** The lid sits a little wider than the box and covers its rim. */
const [LID, RIM] = [1.62, 0.3];
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const glowing = new THREE.Matrix4();
const at = (size: [number, number, number], x: number, y: number, z: number) => new RoundedBoxGeometry(...size, 2, 0.014).translate(x, y, z);

export type Wrapping = { box: string; lid: string; ribbon: string; pattern: "dots" | "stars" | "stripes" };
type Props = {
  wrapping: Wrapping;
  /** Opens by itself, this many seconds in. */
  openAt: number;
};

function wrappingPaper(colour: string, pattern: Wrapping["pattern"]) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const c = canvas.getContext("2d")!;
  c.fillStyle = colour;
  c.fillRect(0, 0, 512, 512);
  c.fillStyle = c.strokeStyle = "rgb(255 255 255 / 0.28)";
  if (pattern === "stripes") {
    for (let x = -512; x < 512; x += 64) {
      c.beginPath();
      c.moveTo(x, 512);
      c.lineTo(x + 512, 0);
      c.lineWidth = x % 128 ? 5 : 16;
      c.stroke();
    }
  } else {
    for (let row = 0; row < 8; row++) for (let column = 0; column < 8; column++) {
      const [x, y] = [(column + (row % 2 ? 0.75 : 0.25)) * 64, (row + 0.5) * 64];
      c.beginPath();
      if (pattern === "dots") c.arc(x, y, 9, 0, 7);
      else for (let i = 0; i < 10; i++) c.lineTo(x + Math.sin((i * Math.PI) / 5) * (i % 2 ? 6 : 15), y - Math.cos((i * Math.PI) / 5) * (i % 2 ? 6 : 15));
      c.fill();
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/** Satin ribbon along a path, cupped across its width, and cut to a V if it is a loose end. */
function satin(path: THREE.Vector3[], width: (t: number) => number, notch = 0) {
  const points = new THREE.CatmullRomCurve3(path).getPoints(28);
  const [COLS, position, index] = [4, [] as number[], [] as number[]];
  const across = new THREE.Vector3(0, 0, 1);
  points.forEach((p, i) => {
    const t = i / (points.length - 1);
    const along = (points[i + 1] ?? p).clone().sub(points[i - 1] ?? p).normalize();
    const out = along.clone().cross(across);
    for (let k = 0; k <= COLS; k++) {
      const side = (k / COLS) * 2 - 1;
      const cup = (1 - side * side) * 0.025;
      const cut = i === points.length - 1 ? notch * (1 - Math.abs(side)) : 0;
      position.push(p.x + out.x * cup - along.x * cut, p.y + out.y * cup - along.y * cut, side * width(t));
      if (i < points.length - 1 && k < COLS) {
        const a = i * (COLS + 1) + k;
        index.push(a, a + COLS + 1, a + 1, a + 1, a + COLS + 1, a + COLS + 2);
      }
    }
  });
  const ribbon = new THREE.BufferGeometry();
  ribbon.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  ribbon.setIndex(index);
  ribbon.computeVertexNormals();
  return ribbon;
}

function bow() {
  const v = (x: number, y: number) => new THREE.Vector3(x, y, 0);
  const pinched = (t: number) => 0.035 + 0.115 * Math.max(0, Math.sin(Math.PI * t)) ** 0.6;
  const parts: THREE.BufferGeometry[] = [];
  const turns: [number, number, number][] = [[0, 1, 0], [Math.PI, 1, 0], [0.95, 0.72, 0.06], [Math.PI + 0.95, 0.72, 0.06], [-0.95, 0.72, 0.06], [Math.PI - 0.95, 0.72, 0.06]];
  for (const [turn, size, lift] of turns) parts.push(satin([v(0.02, 0.03), v(0.2, 0.21), v(0.44, 0.3), v(0.58, 0.19), v(0.45, 0.06), v(0.2, 0.03), v(0.02, 0.03)], pinched).scale(size, size, size).translate(0, lift, 0).rotateY(turn));
  for (const turn of [0.5, Math.PI + 0.42]) parts.push(satin([v(0.02, 0.05), v(0.25, 0.08), v(0.48, 0.03), v(0.72, 0.05)], (t) => 0.05 + 0.06 * t, 0.1).rotateY(turn));
  const knot = new THREE.SphereGeometry(0.1, 16, 12).scale(1, 0.8, 1.15).translate(0, 0.08, 0);
  knot.deleteAttribute("uv");
  return joined([...parts, knot]);
}

/** Crumpled sheets standing up around the inside of the rim. */
function tissue() {
  const random = seeded(19);
  const sheets: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 14; i++) {
    const sheet = new THREE.PlaneGeometry(0.62, 0.8, 5, 6);
    const spot = sheet.getAttribute("position");
    for (let k = 0; k < spot.count; k++) {
      const up = Math.max(0, spot.getY(k) / 0.8 + 0.5);
      // Pointed at the top, folded everywhere.
      const narrow = 1 - 0.62 * up ** 1.6;
      spot.setXYZ(k, spot.getX(k) * narrow + (random() - 0.5) * 0.07, up * 0.8 + (random() - 0.5) * 0.07, (random() - 0.5) * 0.13 + up * up * 0.16);
    }
    const angle = (i / 14) * Math.PI * 2;
    const reach = (i % 2 ? 0.5 : 0.36) * (1 + 0.22 * Math.abs(Math.sin(angle * 2)));
    sheet.rotateY(Math.PI / 2 - angle + (random() - 0.5) * 0.5).translate(Math.cos(angle) * reach, 0.5 - random() * 0.12, Math.sin(angle) * reach);
    sheets.push(sheet);
  }
  const all = joined(sheets);
  all.computeVertexNormals();
  return all;
}

/** Plain card inside, darker towards the bottom where less light reaches. */
function lining() {
  const inner = W / 2 - WALL - 0.002;
  const sides = [0, 1, 2, 3].map((i) => new THREE.PlaneGeometry(inner * 2, H - 0.05).rotateY(Math.PI).translate(0, (H + 0.05) / 2 - 0.02, inner).rotateY((i * Math.PI) / 2));
  const all = joined([...sides, new THREE.PlaneGeometry(inner * 2, inner * 2).rotateX(-Math.PI / 2).translate(0, 0.05, 0)]);
  const spot = all.getAttribute("position");
  const shade = Array.from({ length: spot.count }, (_, i) => lerp(0.35, 1, spot.getY(i) / H));
  all.setAttribute("color", new THREE.Float32BufferAttribute(shade.flatMap((s) => [s, s * 0.95, s * 0.88]), 3));
  return all;
}

export function Present({ wrapping, openAt }: Props) {
  const { box: boxColour, lid: lidColour, ribbon, pattern } = wrapping;
  const shapes = useMemo(() => {
    const [b, l, w] = [W / 2 - WALL / 2, LID / 2 - WALL / 2, 0.24];
    return {
      box: joined([at([W, H, WALL], 0, H / 2, b), at([W, H, WALL], 0, H / 2, -b), at([WALL, H, W], b, H / 2, 0), at([WALL, H, W], -b, H / 2, 0), at([W, WALL, W], 0, WALL / 2, 0)]),
      lid: joined([at([LID, RIM, WALL], 0, RIM / 2, l), at([LID, RIM, WALL], 0, RIM / 2, -l), at([WALL, RIM, LID], l, RIM / 2, 0), at([WALL, RIM, LID], -l, RIM / 2, 0), at([LID, WALL, LID], 0, RIM, 0)]),
      under: new THREE.PlaneGeometry(LID - WALL * 2, LID - WALL * 2).rotateX(Math.PI / 2).translate(0, RIM - WALL / 2 - 0.003, 0),
      bands: joined([W / 2, -W / 2].flatMap((side) => [at([w, H - 0.01, 0.016], 0, H / 2, side), at([0.016, H - 0.01, w], side, H / 2, 0)])),
      cross: joined([...[LID / 2, -LID / 2].flatMap((side) => [at([w, RIM + 0.03, 0.016], 0, RIM / 2 + 0.012, side), at([0.016, RIM + 0.03, w], side, RIM / 2 + 0.012, 0)]), at([w, 0.016, LID], 0, RIM + WALL / 2 + 0.004, 0), at([LID, 0.016, w], 0, RIM + WALL / 2 + 0.006, 0)]),
      bow: bow().translate(0, RIM + WALL / 2, 0),
      tissue: tissue(),
      lining: lining(),
      floor: new THREE.PlaneGeometry(3.2, 2.5).rotateX(-Math.PI / 2).translate(0.25, 0, 0.15),
    };
  }, []);
  useDispose(shapes);
  const looks = useMemo(() => {
    const [boxPaper, lidPaper] = [wrappingPaper(boxColour, pattern), wrappingPaper(lidColour, pattern)];
    return {
      boxPaper, lidPaper,
      box: new THREE.MeshStandardMaterial({ map: boxPaper, roughness: 0.36, metalness: 0.08 }),
      lid: new THREE.MeshStandardMaterial({ map: lidPaper, roughness: 0.36, metalness: 0.08 }),
      satin: new THREE.MeshStandardMaterial({ color: ribbon, roughness: 0.3, metalness: 0.3, side: THREE.DoubleSide }),
      tissue: new THREE.MeshStandardMaterial({ color: new THREE.Color(ribbon).lerp(new THREE.Color("#ffffff"), 0.72), roughness: 0.85, flatShading: true, side: THREE.DoubleSide }),
      glow: createGlowMaterial("#fff0b8"),
    };
  }, [boxColour, lidColour, ribbon, pattern]);
  useDispose(looks);

  const [whole, lid, paper, light] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null), useRef<THREE.Mesh>(null), useRef<THREE.InstancedMesh>(null)];
  const time = useClock();
  useFrame(() => {
    const now = time.current;
    const t = now - openAt;
    // Shakes now and then until it opens, and gives a little as it does.
    const beat = now % 1.4;
    const restless = t < 0 && beat < 0.6 ? Math.sin(beat * 42) * Math.sin((beat / 0.6) * Math.PI) : 0;
    const squash = t > 0 && t < 0.3 ? Math.sin((t / 0.3) * Math.PI) * 0.07 : 0;
    const aside = smoothstep(t, 0.5, 1.3);
    whole.current!.position.x = -0.42 * aside;
    whole.current!.rotation.z = restless * 0.035;
    whole.current!.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);

    // Straight up off the rim first, then over to the side, where it comes to rest against the box.
    const lift = smoothstep(t, 0.2, 0.7);
    const rock = t > 1.25 ? Math.exp(-6 * (t - 1.25)) * Math.sin((t - 1.25) * 20) * 0.1 : 0;
    lid.current!.position.set(aside * 1.1, lerp(H - 0.25, 0.68, aside) + lift * (1 - aside) * 0.75 + Math.sin(aside * Math.PI) * 0.4 + Math.abs(restless) * 0.03, 0);
    lid.current!.rotation.z = -0.995 * aside + rock + restless * 0.02 + lift * (1 - aside) * 0.08;

    const out = smoothstep(t, 0.35, 1);
    paper.current!.scale.set(0.9 + out * 0.1, lerp(0.72, 1, out), 0.9 + out * 0.1);
    light.current!.visible = out > 0;
    light.current!.setMatrixAt(0, glowing.makeScale(2.9, 2.7, Math.max(0.001, out * (0.4 + 0.5 * Math.exp(-1.6 * Math.max(0, t - 0.5))))));
    light.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <mesh geometry={shapes.floor} receiveShadow><shadowMaterial transparent opacity={0.3} depthWrite={false} /></mesh>
      <group ref={whole}>
        <mesh geometry={shapes.box} material={looks.box} castShadow receiveShadow />
        <mesh geometry={shapes.lining}><meshStandardMaterial color="#fff6e8" vertexColors roughness={0.95} /></mesh>
        <mesh geometry={shapes.bands} material={looks.satin} receiveShadow />
        <mesh ref={paper} geometry={shapes.tissue} material={looks.tissue} receiveShadow />
        <instancedMesh ref={light} args={[undefined, looks.glow, 1]} position-y={H + 0.1} frustumCulled={false} visible={false} renderOrder={1}><planeGeometry /></instancedMesh>
        <group ref={lid}>
          <mesh geometry={shapes.lid} material={looks.lid} castShadow receiveShadow />
          <mesh geometry={shapes.under}><meshStandardMaterial color="#efe2cf" roughness={0.95} /></mesh>
          <mesh geometry={shapes.cross} material={looks.satin} receiveShadow />
          <mesh geometry={shapes.bow} material={looks.satin} castShadow receiveShadow />
        </group>
      </group>
    </>
  );
}
