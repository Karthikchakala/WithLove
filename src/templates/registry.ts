import type { ComponentType } from "react";
import type { EventKind } from "@/features/events/schema";
import type { GiftPhoto } from "@/features/gift/Gallery";
import type { QualitySettings } from "@/features/stage/quality";

/** What every template scene receives. Scenes render inside the shared canvas and never create their own. */
export type SceneProps = {
  quality: QualitySettings;
  photos: readonly GiftPhoto[];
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
  /** Loads only this scene's code. Absent until the scene is built. */
  load?: () => Promise<{ default: ComponentType<SceneProps> }>;
};

const budget = { drawCalls: 50, triangles: 100_000 };

/** The 10 birthday-first 3D templates. Letters and memories get their own designs: an envelope and a scrapbook. */
export const TEMPLATES: readonly Template[] = [
  {
    id: "balloon-sky",
    name: "Balloon Sky",
    concept: "Hot-air balloons drift up through morning clouds, carrying your photos.",
    kinds: ["birthday"],
    photos: [3, 8],
    budget,
    sky: { background: "linear-gradient(#7fc0ef, #c5dff5 38%, #ffdbe6 72%, #ffe8c9)", text: "dark" },
    load: () => import("./BalloonSky"),
  },
  {
    id: "carousel",
    name: "Memory Carousel",
    concept: "A fairground carousel turns slowly, with photos in place of horses.",
    kinds: ["birthday", "anniversary"],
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
    kinds: ["birthday", "anniversary", "festival", "other"],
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
  },
  {
    id: "snow-globe",
    name: "Snow Globe",
    concept: "A tiny party inside a glass globe; swipe or drag to shake up the confetti.",
    kinds: ["birthday"],
    photos: [1, 4],
    budget,
  },
  {
    id: "neon-arcade",
    name: "Neon Arcade",
    concept: "An arcade cabinet boots up, and photos appear as unlocked levels.",
    kinds: ["birthday"],
    photos: [3, 9],
    budget,
  },
  {
    id: "tiny-planet",
    name: "Tiny Planet",
    concept: "A little planet you spin with a finger; each landmark is a shared memory.",
    kinds: ["birthday"],
    photos: [3, 8],
    budget,
  },
  {
    id: "record-room",
    name: "Record Room",
    concept: "A turntable plays their song while photo sleeves flip past in a crate.",
    kinds: ["birthday", "anniversary"],
    photos: [2, 8],
    budget,
  },
  {
    id: "firework-harbour",
    name: "Firework Harbour",
    concept: "Fireworks over a low-poly harbour spell out their name.",
    kinds: ["birthday", "festival", "other"],
    photos: [1, 6],
    budget,
  },
  {
    id: "secret-garden",
    name: "Secret Garden",
    concept: "Flowers bloom wherever they tap, uncovering photos among the leaves.",
    kinds: ["birthday", "anniversary", "other"],
    photos: [2, 8],
    budget,
  },
];

/** Categories whose page shows templates so far. */
const USES_TEMPLATES: readonly EventKind[] = ["birthday"];

/** What the dashboard needs to offer a template. */
export type TemplateChoice = Pick<Template, "id" | "name" | "concept" | "photos">;

/** Templates that fit this event and haven't been used for this friend before. */
export function availableTemplates(kind: EventKind, usedIds: readonly string[]): TemplateChoice[] {
  if (!USES_TEMPLATES.includes(kind)) return [];
  return TEMPLATES.filter((t) => t.load && t.kinds.includes(kind) && !usedIds.includes(t.id)).map(
    ({ id, name, concept, photos }) => ({ id, name, concept, photos }),
  );
}
