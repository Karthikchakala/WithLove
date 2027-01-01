"use client";

import { useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect } from "react";
import * as THREE from "three";
import { Studio } from "@/features/stage/parts";
import type { QualitySettings } from "@/features/stage/quality";
import Stage3D from "@/features/stage/Stage3D";
import { GoldCard, Present, Scroll, SweetHeap, type Wrapping } from "@/templates/Present";

/** Where a box stands, in the canvas's own pixels: the middle of its floor, and the room it has. */
export type Spot = { x: number; y: number; width: number };
type Props = {
  gifts: readonly { id: "blessing" | "sweets" | "scratch"; wrapping: Wrapping; open: boolean }[];
  spots: readonly Spot[];
  quality: QualitySettings;
  onReady: () => void;
  onGiveUp: (reason: string) => void;
};

const INSIDE = { blessing: Scroll, sweets: SweetHeap, scratch: GoldCard };
const FOV = 20;
/** Pixels to one unit at the depth the boxes stand. */
const UNIT = 100;

/** The three gifts as real boxes, drawn exactly over the buttons that open them. */
export default function Gifts3D({ gifts, spots, quality, onReady, onGiveUp }: Props) {
  return (
    <Stage3D quality={quality} measure={false} onGiveUp={onGiveUp}>
      <Camera />
      <Studio />
      <directionalLight position={[-3.5, 8, 6]} intensity={1.5} color="#fff2e0" castShadow shadow-mapSize={quality.tier === "high" ? [2048, 2048] : [1024, 1024]} shadow-radius={4} shadow-bias={-0.0006} shadow-normalBias={0.02}
        shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={5} shadow-camera-bottom={-5} />
      <Boxes gifts={gifts} spots={spots} sparkles={Math.round(34 * quality.particles) + 8} />
      <Arrived then={onReady} />
    </Stage3D>
  );
}

function Arrived({ then }: { then: () => void }) {
  useEffect(() => then(), []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

function Camera() {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  useLayoutEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera) || size.height === 0) return;
    camera.fov = FOV;
    camera.far = 80;
    camera.position.set(0, 0, size.height / UNIT / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
    camera.updateProjectionMatrix();
  }, [camera, size]);
  return null;
}

function Boxes({ gifts, spots, sparkles }: Pick<Props, "gifts" | "spots"> & { sparkles: number }) {
  const size = useThree((s) => s.size);
  return gifts.map(({ id, wrapping, open }, i) => {
    const spot = spots[i];
    if (!spot) return null;
    const Inside = INSIDE[id];
    return (
      // Tipped forward, so you look down into each box a little.
      <group key={id} position={[(spot.x - size.width / 2) / UNIT, (size.height / 2 - spot.y) / UNIT, 0]} rotation-x={0.44} scale={spot.width / UNIT / 3.1}>
        <group rotation-y={0.5}><Present wrapping={wrapping} open={open} drop={0.2 + i * 0.28} sparkles={sparkles}><Inside /></Present></group>
      </group>
    );
  });
}
