"use client";

import { lazy, Suspense, useEffect, type ComponentProps } from "react";
import Stage3D from "@/features/stage/Stage3D";
import type { SceneProps } from "./registry";
import { SCENES } from "./scenes";

const LAZY = Object.fromEntries(Object.entries(SCENES).map(([id, load]) => [id, lazy(load)]));

type Props = Omit<ComponentProps<typeof Stage3D>, "children"> & SceneProps & { templateId: string; onReady?: () => void };

/** Shows up at the same moment as the scene, once its code has arrived. */
function Arrived({ then }: { then?: () => void }) {
  useEffect(() => then?.(), []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** Loaded on demand. Each template's own code arrives separately, so friends only download theirs. */
export default function Gift3D({ templateId, photos, spell, quality, onReady, ...stage }: Props) {
  const Scene = LAZY[templateId];
  return (
    <Stage3D quality={quality} {...stage}>
      <Suspense fallback={null}>{Scene && <Scene quality={quality} photos={photos} spell={spell} />}<Arrived then={onReady} /></Suspense>
    </Stage3D>
  );
}
