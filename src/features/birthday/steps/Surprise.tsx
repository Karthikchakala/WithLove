"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import type { GiftPhoto } from "@/features/gift/Gallery";
import type { QualitySettings } from "@/features/stage/quality";
import type { Template } from "@/templates/registry";
import styles from "./steps.module.css";

const Gift3D = dynamic(() => import("@/templates/Gift3D"), { ssr: false });

/** The 3D scene chosen for them, filling the step. */
export function Surprise({ template, name, photos, quality, onGiveUp }: { template: Template; name: string; photos: GiftPhoto[]; quality: QualitySettings; onGiveUp: (reason: string) => void }) {
  const [settled, setSettled] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // Loading always drops frames; judging speed then would lower quality for nothing.
    const timer = setTimeout(() => setSettled(true), 4000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className={styles.surprise} data-text={template.sky?.text} style={{ background: template.sky?.background }}>
      <div><Gift3D templateId={template.id} photos={photos} spell={name} quality={quality} measure={settled} onGiveUp={onGiveUp} onReady={() => setReady(true)} /></div>
      <h2>For you, {name}</h2>
      <p role="status">{ready ? template.hint : "Setting up your surprise"}</p>
    </div>
  );
}
