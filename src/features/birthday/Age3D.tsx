"use client";

import type { ComponentProps } from "react";
import Stage3D from "@/features/stage/Stage3D";
import { AgeScene } from "./CakeScene";

type Props = Omit<ComponentProps<typeof Stage3D>, "children"> & ComponentProps<typeof AgeScene>;

/** Just the balloons, for the last step. */
export default function Age3D({ quality, age, ...stage }: Props) {
  return <Stage3D quality={quality} {...stage}><AgeScene quality={quality} age={age} /></Stage3D>;
}
