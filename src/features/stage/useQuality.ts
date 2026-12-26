"use client";

import { useCallback, useEffect, useState } from "react";
import { chooseTier, QUALITY, readDevice, type QualityTier } from "./quality";

/** Picks how much this device can handle. `settings` is null without 3D; `ready` is false until we know. */
export function useQuality() {
  const [tier, setTier] = useState<QualityTier | null>(null);
  useEffect(() => {
    const forced = new URLSearchParams(location.search).get("quality");
    setTier(forced && forced in QUALITY ? (forced as QualityTier) : chooseTier(readDevice()));
  }, []);
  const giveUp = useCallback(() => setTier("2d"), []);
  return { ready: tier !== null, settings: tier && tier !== "2d" ? QUALITY[tier] : null, giveUp };
}
