"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { seeded, Studio } from "@/features/stage/parts";
import { panelled, PrintMesh, useDispose, useDrag, useFraming, usePrints } from "./kit";
import type { SceneProps } from "./registry";

const HALF_HEIGHT = 3.6;
/** Balloon, ropes and photo together. */
const TALL = 4.3;
const COLOURS = ["#ee4f7b", "#f7a53b", "#8f6be0", "#2fae9f", "#e8623f", "#4a90e2", "#d94fa6", "#e9b93a"];
const ENVELOPE = [[0, 1.02], [0.36, 0.95], [0.68, 0.74], [0.9, 0.42], [1, 0.04], [0.97, -0.34], [0.84, -0.7], [0.62, -1.04], [0.4, -1.32], [0.24, -1.52]] as const;
const MOUTH = -1.52;
const HANG = -1.98;

const dummy = new THREE.Object3D();

export default function BalloonSky({ photos, quality }: SceneProps) {
  useFraming({ fov: 32, halfWidth: 1.75, halfHeight: HALF_HEIGHT, centre: 0 });
  const prints = usePrints(photos, photos.length ? 0 : 4, quality.tier === "high" ? 768 : 512);
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  const balloons = useMemo(() => launch(prints.length, aspect), [prints.length, aspect]);

  const shapes = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(ENVELOPE.map(([r, y]) => new THREE.Vector3(r, y, 0)));
    const outline = curve.getPoints(24).map((p) => [Math.max(0, p.x), p.y] as const);
    return {
      bright: panelled(outline, 12, { puff: 0.035, only: 0 }),
      cream: panelled(outline, 12, { puff: 0.035, only: 1 }),
      ropes: ropeGeometry(),
      basket: new THREE.CylinderGeometry(0.26, 0.2, 0.34, 12),
    };
  }, []);
  useDispose(shapes);

  const bright = useRef<THREE.InstancedMesh>(null);
  const cream = useRef<THREE.InstancedMesh>(null);
  const ropes = useRef<THREE.InstancedMesh>(null);
  const baskets = useRef<THREE.InstancedMesh>(null);
  const cards = useRef<(THREE.Group | null)[]>([]);
  const sky = useRef<THREE.Group>(null);
  const drag = useDrag();
  const time = useRef(0);

  useLayoutEffect(() => {
    const colour = new THREE.Color();
    balloons.forEach((b, i) => bright.current!.setColorAt(i, colour.set(b.colour)));
    bright.current!.instanceColor!.needsUpdate = true;
  }, [balloons]);

  useFrame((_, frame) => {
    const delta = Math.min(frame, 0.05);
    time.current += delta;
    const t = time.current;
    sky.current!.rotation.y = Math.sin(drag(delta) * 0.6) * 0.3;
    balloons.forEach((b, i) => {
      dummy.position.set(b.x + Math.sin(t * 0.35 + b.phase) * 0.12, ((b.start + t * b.speed) % b.loop) - b.loop / 2, b.z);
      dummy.rotation.set(0, Math.sin(t * 0.25 + b.phase) * 0.25, Math.sin(t * 0.6 + b.phase) * 0.035);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      for (const mesh of [bright, cream, ropes]) mesh.current!.setMatrixAt(i, dummy.matrix);
      cards.current[i]?.position.copy(dummy.position);
      cards.current[i]?.quaternion.copy(dummy.quaternion);
      dummy.translateY(HANG - 0.12);
      dummy.scale.setScalar(b.photo === null ? 1 : 0);
      dummy.updateMatrix();
      baskets.current!.setMatrixAt(i, dummy.matrix);
    });
    for (const mesh of [bright, cream, ropes, baskets]) mesh.current!.instanceMatrix.needsUpdate = true;
  });

  const count = balloons.length;
  return (
    <>
      <Studio />
      <directionalLight position={[-4, 5, 6]} intensity={1.3} color="#fff0dc" />
      <group ref={sky}>
        <instancedMesh key={`a${count}`} ref={bright} args={[shapes.bright, undefined, count]} frustumCulled={false}>
          <meshStandardMaterial roughness={0.6} side={THREE.DoubleSide} />
        </instancedMesh>
        <instancedMesh key={`b${count}`} ref={cream} args={[shapes.cream, undefined, count]} frustumCulled={false}>
          <meshStandardMaterial color="#fff4e4" roughness={0.6} side={THREE.DoubleSide} />
        </instancedMesh>
        <instancedMesh key={`c${count}`} ref={ropes} args={[shapes.ropes, undefined, count]} frustumCulled={false}>
          <meshBasicMaterial color="#9a7358" />
        </instancedMesh>
        <instancedMesh key={`d${count}`} ref={baskets} args={[shapes.basket, undefined, count]} frustumCulled={false}>
          <meshStandardMaterial color="#b9824f" roughness={0.8} />
        </instancedMesh>
        {balloons.map((b, i) =>
          b.photo === null ? null : (
            <group key={i} ref={(g) => void (cards.current[i] = g)}>
              <group position-y={HANG}>
                <PrintMesh print={prints[b.photo]!} max={[1.75, 1.55]} gap={0.012} hang />
              </group>
            </group>
          ),
        )}
        <Clouds puffs={quality.tier === "low" ? 5 : 8} />
      </group>
    </>
  );
}

/** Balloons with photos rise in front; plain ones drift behind them, smaller with distance. */
function launch(photos: number, aspect: number) {
  const random = seeded(23);
  const halfWidth = Math.max(1.75, HALF_HEIGHT * aspect);
  // Always odd, so stepping two lanes at a time visits every lane.
  const lanes = halfWidth > 5 ? 5 : halfWidth > 2.8 ? 3 : 1;
  // Long enough that they leave the top before returning at the bottom, and never catch each other up.
  const loop = Math.max(HALF_HEIGHT * 2 + TALL + 2, (photos * TALL) / lanes);
  const front = Array.from({ length: photos }, (_, i) => ({
    photo: i as number | null,
    x: lanes === 1 ? (i % 2 ? 0.4 : -0.4) : (((i * 2) % lanes) - (lanes - 1) / 2) * ((halfWidth * 2 - 1.6) / lanes) + (random() - 0.5) * 0.3,
    z: 0.4 * random(),
    start: loop * (0.5 + i / photos),
    speed: 0.32,
    loop,
    phase: random() * 6,
    colour: COLOURS[i % COLOURS.length]!,
  }));
  const BEHIND = 9;
  const back = Array.from({ length: BEHIND }, (_, i) => ({
    photo: null,
    x: ((((i * 4) % BEHIND) + 0.5) / BEHIND - 0.5) * 22 + random(),
    z: -7 - random() * 5,
    start: (i / BEHIND) * 22,
    speed: 0.2 + random() * 0.1,
    loop: 22,
    phase: random() * 6,
    colour: COLOURS[(i * 3 + 2) % COLOURS.length]!,
  }));
  return [...front, ...back];
}

/** Four thin ropes from the balloon's mouth down to whatever it carries. */
function ropeGeometry() {
  const position: number[] = [];
  const WIDTH = 0.009;
  for (const [sx, sz] of [[-1, 0.12], [-0.35, 0.12], [0.35, 0.12], [1, 0.12]] as const) {
    const [topX, bottomX] = [sx * 0.2, sx * 0.26];
    position.push(topX - WIDTH, MOUTH, sz, bottomX - WIDTH, HANG - 0.03, 0.02, topX + WIDTH, MOUTH, sz);
    position.push(topX + WIDTH, MOUTH, sz, bottomX - WIDTH, HANG - 0.03, 0.02, bottomX + WIDTH, HANG - 0.03, 0.02);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  return geometry;
}

const CLOUDS = 13;

function Clouds({ puffs }: { puffs: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const time = useRef(0);
  const count = CLOUDS * puffs;
  const clouds = useMemo(() => {
    const random = seeded(5);
    return Array.from({ length: CLOUDS }, (_, i) => {
      // The first few make a bank along the bottom; the rest float further back.
      const low = i < 6;
      return {
        x: low ? (i - 2.5) * 3.4 + random() : (random() - 0.5) * 26,
        y: low ? -4.6 - random() * 0.5 : -2.5 + random() * 7,
        z: low ? -3 - random() * 2 : -8 - random() * 5,
        speed: 0.05 + random() * 0.1,
        puffs: Array.from({ length: puffs }, (_, p) => {
          const across = (p / (puffs - 1)) * 2 - 1;
          return { x: across * 1.7 + random() * 0.3, y: (1 - across * across) * 0.5 * random(), z: (random() - 0.5) * 0.7, size: 0.5 + (1 - across * across) * 0.55 + random() * 0.15 };
        }),
      };
    });
  }, [puffs]);

  useFrame((_, delta) => {
    time.current += Math.min(delta, 0.05);
    let n = 0;
    for (const cloud of clouds) {
      const x = ((((cloud.x + time.current * cloud.speed + 14) % 28) + 28) % 28) - 14;
      for (const puff of cloud.puffs) {
        dummy.position.set(x + puff.x, cloud.y + puff.y, cloud.z + puff.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(puff.size, puff.size * 0.82, puff.size);
        dummy.updateMatrix();
        ref.current!.setMatrixAt(n++, dummy.matrix);
      }
    }
    ref.current!.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh key={count} ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 3]} />
      <meshStandardMaterial color="#ffffff" emissive="#ffd3dd" emissiveIntensity={0.35} roughness={1} />
    </instancedMesh>
  );
}
