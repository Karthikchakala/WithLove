import type { ComponentType } from "react";
import type { SceneProps } from "./registry";

type LoadScene = () => Promise<{ default: ComponentType<SceneProps> }>;

/** Each template's 3D code by its id, fetched only when it's shown. Import this from client components only. */
export const SCENES: Readonly<Record<string, LoadScene>> = {
  "balloon-sky": () => import("./BalloonSky"),
  "carousel": () => import("./Carousel"),
  "lantern-lake": () => import("./LanternLake"),
  "pop-up-book": () => import("./PopUpBook"),
  "snow-globe": () => import("./SnowGlobe"),
  "neon-arcade": () => import("./NeonArcade"),
  "tiny-planet": () => import("./TinyPlanet"),
  "record-room": () => import("./RecordRoom"),
  "firework-harbour": () => import("./FireworkHarbour"),
  "secret-garden": () => import("./SecretGarden"),
  "gift-box": () => import("./GiftBox"),
  "golden-rings": () => import("./GoldenRings"),
  "midnight-fireworks": () => import("./MidnightFireworks"),
  "kite-festival": () => import("./KiteFestival"),
  "mango-doorway": () => import("./MangoDoorway"),
  "flower-tower": () => import("./FlowerTower"),
  "festival-of-lights": () => import("./FestivalOfLights"),
};
