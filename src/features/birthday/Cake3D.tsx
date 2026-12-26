"use client";

import type { ComponentProps } from "react";
import Stage3D from "@/features/stage/Stage3D";
import { CakeScene } from "./CakeScene";

type Props = Omit<ComponentProps<typeof Stage3D>, "children"> & ComponentProps<typeof CakeScene>;

/** Loaded on demand so Three.js never delays the first screen. */
export default function Cake3D({ quality, lit, celebrate, onCandle, age, ...stage }: Props) {
  return (
    <Stage3D quality={quality} {...stage}>
      <CakeScene quality={quality} lit={lit} celebrate={celebrate} onCandle={onCandle} age={age} />
    </Stage3D>
  );
}
