import type { ComponentType } from "react";
import type { EventKind } from "@/features/events/schema";
import type { GiftPhoto } from "@/features/gift/Gallery";
import type { QualitySettings } from "@/features/stage/quality";

/** What every template scene receives. Scenes render inside the shared canvas and never create their own. */
export type SceneProps = {
  quality: QualitySettings;
  photos: readonly GiftPhoto[];
  /** Their name, or something else to spell out such as the new year. */
  spell?: string | null;
};

export type Template = {
  /** Saved on cards. Never rename or delete one that has been used. */
  id: string;
  name: string;
  concept: string;
  kinds: readonly EventKind[];
  photos: readonly [min: number, max: number];
  /** Hard ceilings for the scene at high quality. */
  budget: { drawCalls: number; triangles: number };
  /** Shown under the scene when there is something to do. */
  hint?: string;
  /** The sky behind the scene, as CSS: free to draw, and still there if 3D can't run. */
  sky?: { background: string; text: "light" | "dark" };
  /** Colours of the doors it opens behind: paint, then pattern. */
  doors?: readonly [paint: string, pattern: string];
  /** Loads only this scene's code. */
  load?: () => Promise<{ default: ComponentType<SceneProps> }>;
};

const budget = { drawCalls: 50, triangles: 100_000 };

/** Birthday scenes come first, then those made for one festival or occasion. */
export const TEMPLATES: readonly Template[] = [
  {
    id: "balloon-sky",
    name: "Balloon Sky",
    concept: "Hot-air balloons drift up through morning clouds, carrying your photos.",
    kinds: ["birthday", "memory", "other"],
    doors: ["#2f6ea8", "#ffe2a8"],
    photos: [3, 8],
    budget,
    sky: { background: "linear-gradient(#7fc0ef, #c5dff5 38%, #ffdbe6 72%, #ffe8c9)", text: "dark" },
    load: () => import("./BalloonSky"),
  },
  {
    id: "carousel",
    name: "Memory Carousel",
    concept: "A fairground carousel turns slowly, with photos in place of horses.",
    kinds: ["birthday", "anniversary", "memory", "other"],
    doors: ["#4a2f78", "#ffc98f"],
    photos: [4, 10],
    budget,
    hint: "Swipe to spin it",
    sky: { background: "linear-gradient(#3d2a6b, #8a4b94 40%, #ec8a9f 72%, #ffc59b)", text: "light" },
    load: () => import("./Carousel"),
  },
  {
    id: "lantern-lake",
    name: "Lantern Lake",
    concept: "Paper lanterns lift off a still lake at night, glowing around your photos.",
    kinds: ["birthday", "anniversary", "memory", "festival", "other"],
    doors: ["#1b1d55", "#ffb765"],
    photos: [1, 6],
    budget,
    sky: { background: "linear-gradient(#0c1033, #232058 45%, #5a3a78 62%, #14143a 66%, #0a0c26)", text: "light" },
    load: () => import("./LanternLake"),
  },
  {
    id: "pop-up-book",
    name: "Pop-up Book",
    concept: "A storybook opens and paper scenes fold up from every page.",
    kinds: ["birthday"],
    photos: [3, 6],
    budget,
    hint: "Tap to turn the page",
    sky: { background: "linear-gradient(#ffd9a8, #ffe9c9 45%, #f9cfc0)", text: "dark" },
    doors: ["#a4243f", "#ffd36b"],
    load: () => import("./PopUpBook"),
  },
  {
    id: "snow-globe",
    name: "Snow Globe",
    concept: "A tiny party inside a glass globe; swipe or drag to shake up the confetti.",
    kinds: ["birthday"],
    photos: [1, 4],
    budget,
    hint: "Swipe to shake it",
    sky: { background: "linear-gradient(#8fb8f0, #c6c3f2 48%, #f6cfe0)", text: "dark" },
    doors: ["#3d4f9f", "#ffffff"],
    load: () => import("./SnowGlobe"),
  },
  {
    id: "neon-arcade",
    name: "Neon Arcade",
    concept: "An arcade cabinet boots up, and photos appear as unlocked levels.",
    kinds: ["birthday"],
    photos: [3, 9],
    budget,
    hint: "Tap for the next level",
    sky: { background: "linear-gradient(#0b0626, #24104f 55%, #4a1466 80%, #160a3a)", text: "light" },
    doors: ["#1d0f4a", "#ff3d9a"],
    load: () => import("./NeonArcade"),
  },
  {
    id: "tiny-planet",
    name: "Tiny Planet",
    concept: "A little planet you spin with a finger; each landmark is a shared memory.",
    kinds: ["birthday"],
    photos: [3, 8],
    budget,
    hint: "Swipe to spin the planet",
    sky: { background: "radial-gradient(110% 70% at 50% 70%, #3b57a8, #1c2660 60%, #0c1238)", text: "light" },
    doors: ["#1b2a6b", "#8fd3ff"],
    load: () => import("./TinyPlanet"),
  },
  {
    id: "record-room",
    name: "Record Room",
    concept: "A turntable plays their song while photo sleeves flip past in a crate.",
    kinds: ["birthday", "anniversary"],
    photos: [2, 8],
    budget,
    hint: "Swipe to look through them",
    sky: { background: "linear-gradient(#3a1f2d, #7a3b34 55%, #b8643f)", text: "light" },
    doors: ["#5a2a22", "#ffb45e"],
    load: () => import("./RecordRoom"),
  },
  {
    id: "firework-harbour",
    name: "Firework Harbour",
    concept: "Fireworks over a low-poly harbour spell out their name.",
    kinds: ["birthday", "festival", "other"],
    photos: [1, 6],
    budget,
    hint: "Tap the sky for fireworks",
    sky: { background: "linear-gradient(#080a2c, #1d1c58 45%, #4c3183 68%, #7a4a8f)", text: "light" },
    doors: ["#15194f", "#ffd166"],
    load: () => import("./FireworkHarbour"),
  },
  {
    id: "secret-garden",
    name: "Secret Garden",
    concept: "Flowers bloom wherever they tap, uncovering photos among the leaves.",
    kinds: ["birthday", "anniversary", "other"],
    photos: [2, 8],
    budget,
    hint: "Tap the leaves to grow flowers",
    sky: { background: "linear-gradient(#2f7a45, #27663b 45%, #1d4c2d)", text: "light" },
    doors: ["#245c3a", "#ffc1d3"],
    load: () => import("./SecretGarden"),
  },
  {
    id: "gift-box",
    name: "Gift Box",
    concept: "A ribboned box bursts open and your photos float out with the confetti.",
    kinds: ["birthday", "memory", "festival", "other"],
    photos: [1, 8],
    budget,
    hint: "Tap for more confetti",
    sky: { background: "linear-gradient(#ffc2d1, #ffdfd6 45%, #fff0d2)", text: "dark" },
    doors: ["#b81f5c", "#ffd36b"],
    load: () => import("./GiftBox"),
  },
  {
    id: "golden-rings",
    name: "Golden Rings",
    concept: "Two gold rings turn together under falling rose petals, with your photos circling them.",
    kinds: ["anniversary"],
    photos: [2, 10],
    budget,
    hint: "Swipe to turn",
    sky: { background: "radial-gradient(90% 55% at 50% 52%, #c95a6d, #7c2444 60%, #471530)", text: "light" },
    doors: ["#6b1836", "#f0c070"],
    load: () => import("./GoldenRings"),
  },
  {
    id: "midnight-fireworks",
    name: "Midnight Fireworks",
    concept: "New Year fireworks over a city, with the year in gold balloons and photos on a string of lights.",
    kinds: ["festival", "other"],
    photos: [1, 10],
    budget,
    hint: "Tap the sky for fireworks",
    sky: { background: "linear-gradient(#070b2a, #1c1a52 50%, #54307a 78%, #a0527d)", text: "light" },
    doors: ["#14184a", "#f3c766"],
    load: () => import("./MidnightFireworks"),
  },
  {
    id: "kite-festival",
    name: "Kite Festival",
    concept: "Kites carry your photos over the harvest fields, above a boiling Sankranti pot.",
    kinds: ["festival"],
    photos: [1, 7],
    budget,
    hint: "Swipe to pull the strings",
    sky: { background: "linear-gradient(#3f9fdc, #9bd3ee 42%, #ffe9b0 66%, #ffc870)", text: "dark" },
    doors: ["#b2481a", "#ffe08a"],
    load: () => import("./KiteFestival"),
  },
  {
    id: "mango-doorway",
    name: "Mango Leaf Doorway",
    concept: "Mango leaves and marigolds across the door, a brass kalasham below, and photos hung between.",
    kinds: ["festival", "other"],
    photos: [1, 10],
    budget,
    hint: "Swipe to move the photos",
    sky: { background: "linear-gradient(#f9e7a0, #fdf3cf 50%, #d9ecb4)", text: "dark" },
    doors: ["#2f6b34", "#ffd35c"],
    load: () => import("./MangoDoorway"),
  },
  {
    id: "flower-tower",
    name: "Bathukamma",
    concept: "A tower of marigolds and celosia turns slowly while golden jammi leaves fall.",
    kinds: ["festival"],
    photos: [1, 10],
    budget,
    hint: "Swipe to turn it",
    sky: { background: "linear-gradient(#7a1f4d, #c8443f 48%, #f39a3d 82%, #ffc96b)", text: "light" },
    doors: ["#8c1d3a", "#ffc24a"],
    load: () => import("./FlowerTower"),
  },
  {
    id: "festival-of-lights",
    name: "Festival of Lights",
    concept: "Clay lamps light one by one around a rangoli, with fireworks behind your photos.",
    kinds: ["festival"],
    photos: [1, 10],
    budget,
    hint: "Tap the sky for fireworks",
    sky: { background: "linear-gradient(#0d0a2c, #2a1450 45%, #5c2359 75%, #7d3350)", text: "light" },
    doors: ["#4b1660", "#ffb84d"],
    load: () => import("./FestivalOfLights"),
  },
];

/** What the dashboard needs to offer a template. */
export type TemplateChoice = Pick<Template, "id" | "name" | "concept" | "photos">;

/** Templates that fit this event and haven't been used for this friend before. */
export function availableTemplates(kind: EventKind, usedIds: readonly string[]): TemplateChoice[] {
  return TEMPLATES.filter((t) => t.load && t.kinds.includes(kind) && !usedIds.includes(t.id)).map(
    ({ id, name, concept, photos }) => ({ id, name, concept, photos }),
  );
}
