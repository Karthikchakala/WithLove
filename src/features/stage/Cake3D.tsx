"use client";

import type { ComponentProps } from "react";
import { CakeScene } from "./CakeScene";
import Stage3D from "./Stage3D";

type Props = Omit<ComponentProps<typeof Stage3D>, "children"> & ComponentProps<typeof CakeScene>;

/** Loaded on demand so Three.js never delays the first screen. */
export default function Cake3D({ quality, lit, celebrate, onCandle, ...stage }: Props) {
  return (
    <Stage3D quality={quality} {...stage}>
      <CakeScene quality={quality} lit={lit} celebrate={celebrate} onCandle={onCandle} />
    </Stage3D>
  );
}
