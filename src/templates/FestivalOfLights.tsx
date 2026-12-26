"use client";

import { useMemo } from "react";
import { Studio } from "@/features/stage/parts";
import { Bulbs, Fireworks, Lamps, PhotoLine, Rangoli, useHalfWidth, type Lamp, type Line } from "./festive";
import { useFraming, usePrints } from "./kit";
import type { SceneProps } from "./registry";

const COLOURS = ["#ffb52e", "#ff5d73", "#7fe0ff", "#c58bff", "#8dff9e"];
const BULBS = ["#ffe29a", "#ffb6a3", "#bfe6ff"];
const POWDER = ["#e8317a", "#4b1a8c", "#ffb21f", "#0f9d8c"] as const;
/** The floor leans towards the viewer, as if seen from standing height. */
const LEAN = 0.5;
const RING = 1.62;

export default function FestivalOfLights({ photos, quality }: SceneProps) {
  useFraming({ fov: 30, halfWidth: 1.85, halfHeight: 3.5, centre: 0, raise: 0.35 });
  const half = useHalfWidth(1.85, 3.5);
  const prints = usePrints(photos, 0, quality.tier === "high" ? 768 : 512, 12);
  const line = useMemo<Line>(() => ({ half, y: 1.9, sag: 0.3 }), [half]);
  const lamps = useMemo<Lamp[]>(() => {
    const ring = (count: number, radius: number, size: number, from: number) =>
      Array.from({ length: count }, (_, i) => {
        const angle = Math.PI / 2 - (i / count) * Math.PI * 2;
        return { at: [Math.cos(angle) * radius, 0, Math.sin(angle) * radius] as const, size, after: from + i * 0.16 };
      });
    const sides = half > 3.2 ? [-1, 1].flatMap((side) => [0, 1, 2].map((i) => ({ at: [side * (2.6 + i * 0.85), 0, 0.5 - i * 0.35] as const, size: 0.2, after: 3.6 + i * 0.25 }))) : [];
    return [...ring(14, RING, 0.15, 0.9), { at: [0, 0, 0], size: 0.3, after: 3.3 }, ...sides];
  }, [half]);
  return (
    <>
      <Studio />
      <directionalLight position={[0, 3, 5]} intensity={0.6} color="#ffb070" />
      <Fireworks quality={quality} colours={COLOURS} half={half * 1.2} low={1.6} high={4.4} z={-4} ground={-4.5} />
      {prints.length > 0 && <PhotoLine prints={prints} line={line} max={[1.4, 1.55]}><Bulbs line={line} colours={BULBS} /></PhotoLine>}
      <group position-y={prints.length ? -1.35 : -0.7} rotation-x={LEAN} scale={prints.length ? 1 : 1.12}>
        <Rangoli colours={POWDER} size={1.42} />
        <Lamps lamps={lamps} />
      </group>
    </>
  );
}
