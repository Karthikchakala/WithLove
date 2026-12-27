"use client";

import { useEffect, type ComponentType } from "react";

type CanGiveUp = { onGiveUp: (reason: string) => void };

/**
 * For a 3D part that is fetched when needed. If the download fails, which happens on a weak signal,
 * the page falls back to its drawn version rather than showing an error instead of the gift.
 */
export const orGiveUp = <P extends CanGiveUp>(load: Promise<{ default: ComponentType<P> }>): Promise<{ default: ComponentType<P> }> =>
  load.catch(() => ({ default: Missing }));

function Missing({ onGiveUp }: CanGiveUp) {
  useEffect(() => onGiveUp("didn't download"), [onGiveUp]);
  return null;
}
