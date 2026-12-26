"use client";

import { lazy, Suspense, type ComponentProps } from "react";
import Stage3D from "@/features/stage/Stage3D";
import { TEMPLATES, type SceneProps } from "./registry";

const SCENES = Object.fromEntries(TEMPLATES.flatMap((t) => (t.load ? [[t.id, lazy(t.load)]] : [])));

type Props = Omit<ComponentProps<typeof Stage3D>, "children"> & SceneProps & { templateId: string };

/** Loaded on demand. Each template's own code arrives separately, so friends only download theirs. */
export default function Gift3D({ templateId, photos, spell, quality, ...stage }: Props) {
  const Scene = SCENES[templateId];
  return (
    <Stage3D quality={quality} {...stage}>
      <Suspense fallback={null}>{Scene && <Scene quality={quality} photos={photos} spell={spell} />}</Suspense>
    </Stage3D>
  );
}
