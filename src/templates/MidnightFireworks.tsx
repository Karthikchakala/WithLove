"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { digitGeometry } from "@/features/birthday/geometry";
import { seeded, Studio } from "@/features/stage/parts";
import { Bulbs, Fireworks, PhotoLine, useClock, useHalfWidth, type Line } from "./festive";
import { useDispose, useFraming, usePrints } from "./kit";
import type { SceneProps } from "./registry";

const COLOURS = ["#ffd257", "#ff6f91", "#79d7ff", "#b78cff", "#ffffff"];
const BULBS = ["#fff0b8", "#ffd1a6", "#ffe6f0"];

export default function MidnightFireworks({ photos, quality, spell }: SceneProps) {
  useFraming({ fov: 30, halfWidth: 1.85, halfHeight: 3.5, centre: 0, raise: 0.35 });
  const half = useHalfWidth(1.85, 3.5);
  const prints = usePrints(photos, 0, quality.tier === "high" ? 768 : 512, 12);
  const line = useMemo<Line>(() => ({ half, y: 1.9, sag: 0.3 }), [half]);
  return (
    <>
      <Studio />
      <directionalLight position={[-2, 4, 6]} intensity={1.2} color="#ffe2b0" />
      <Fireworks quality={quality} colours={COLOURS} half={half * 1.3} low={0.4} high={4.6} z={-5} ground={-3.5} every={1} power={2.1} />
      {prints.length > 0 && <PhotoLine prints={prints} line={line} max={[1.4, 1.55]}><Bulbs line={line} colours={BULBS} /></PhotoLine>}
      {spell && /^\d{1,4}$/.test(spell) && <Digits text={spell} y={prints.length ? -0.75 : 0.5} scale={half > 3 ? 1.4 : 1} detail={quality.segments} />}
      <City />
    </>
  );
}

/** Gold foil balloons spelling the year. */
function Digits({ text, y, scale, detail }: { text: string; y: number; scale: number; detail: number }) {
  const group = useRef<THREE.Group>(null);
  const time = useClock();
  const shapes = useMemo(() => Object.fromEntries([...new Set(text)].map((d) => [d, digitGeometry(d, detail)])), [text, detail]);
  useDispose(shapes);
  useFrame(() => {
    group.current!.children.forEach((digit, i) => {
      // They rise into place one after another, then bob.
      const p = THREE.MathUtils.clamp((time.current - 0.8 - i * 0.25) / 1.4, 0, 1);
      digit.position.y = THREE.MathUtils.lerp(-5, 0, 1 - (1 - p) ** 3) + Math.sin(time.current * 1.1 + i * 1.3) * 0.05;
      digit.rotation.set(0, Math.sin(time.current * 0.7 + i) * 0.22, Math.sin(time.current * 0.9 + i * 2) * 0.05);
    });
  });
  return (
    <group ref={group} position={[0, y, 0.4]} scale={scale}>
      {[...text].map((digit, i) => (
        <mesh key={i} geometry={shapes[digit]} position-x={(i - (text.length - 1) / 2) * 0.85} scale={0.88}>
          <meshPhysicalMaterial color="#f2b83b" metalness={0.85} roughness={0.22} clearcoat={0.6} />
        </mesh>
      ))}
    </group>
  );
}

/** A skyline with lit windows, painted once onto each block. */
function City() {
  const things = useMemo(() => {
    const random = seeded(9);
    const canvas = document.createElement("canvas");
    canvas.width = 2048;
    canvas.height = 512;
    const c = canvas.getContext("2d")!;
    for (const [shade, tallest, windows] of [["#2b2160", 430, 0.18], ["#120e33", 300, 0.34]] as const) {
      for (let x = 0; x < 2048; ) {
        const wide = 56 + Math.floor(random() * 5) * 16;
        const tall = tallest * (0.4 + 0.6 * random());
        c.fillStyle = shade;
        c.fillRect(x, 512 - tall, wide + 1, tall);
        if (random() < 0.3) c.fillRect(x + wide / 2 - 2, 512 - tall - 34, 4, 34);
        for (let wx = x + 10; wx < x + wide - 12; wx += 16) {
          for (let wy = 512 - tall + 14; wy < 500; wy += 20) {
            if (random() > windows) continue;
            c.fillStyle = ["#ffd98a", "#ffbf69", "#cfe3ff"][Math.floor(random() * 3)]!;
            c.globalAlpha = 0.5 + random() * 0.5;
            c.fillRect(wx, wy, 7, 10);
            c.globalAlpha = 1;
          }
        }
        x += wide;
      }
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    return { map };
  }, []);
  useDispose(things);
  return (
    <mesh position={[0, -3.1, -3]}>
      <planeGeometry args={[22, 5.5]} />
      <meshBasicMaterial map={things.map} transparent toneMapped={false} />
    </mesh>
  );
}
