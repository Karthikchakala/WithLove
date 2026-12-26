import type { ComponentType } from "react";
import type { EventKind } from "@/features/events/schema";
import type { QualitySettings } from "@/features/stage/quality";

/** What every template scene receives. Scenes render inside the shared canvas and never create their own. */
export type SceneProps = {
  quality: QualitySettings;
  photos: { url: string; width: number; height: number; caption?: string }[];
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
  /** Loads only this scene's code. Absent until the scene is built. */
  load?: () => Promise<{ default: ComponentType<SceneProps> }>;
};

const budget = { drawCalls: 50, triangles: 100_000 };

/** The 10 birthday-first 3D templates. Letters and memories get their own designs: an envelope and a scrapbook. */
export const TEMPLATES: readonly Template[] = [
  {
    id: "balloon-sky",
    name: "Balloon Sky",
    concept: "Hot-air balloons drift up through sunset clouds, each carrying a photo.",
    kinds: ["birthday"],
    photos: [3, 8],
    budget,
  },
  {
    id: "carousel",
    name: "Memory Carousel",
    concept: "A fairground carousel turns slowly, with photos in place of horses.",
    kinds: ["birthday", "anniversary"],
    photos: [4, 10],
    budget,
  },
  {
    id: "lantern-lake",
    name: "Lantern Lake",
    concept: "Paper lanterns lift off a still lake at night and light up the message.",
    kinds: ["birthday", "anniversary", "special_day", "festival", "other"],
    photos: [1, 6],
    budget,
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
    kinds: ["birthday", "anniversary", "special_day", "other"],
    photos: [2, 8],
    budget,
  },
];

/** Templates that fit this event and haven't been used for this friend before. */
export function availableTemplates(kind: EventKind, usedIds: readonly string[]): Template[] {
  return TEMPLATES.filter((t) => t.load && t.kinds.includes(kind) && !usedIds.includes(t.id));
}
