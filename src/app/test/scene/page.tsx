import type { Metadata } from "next";
import { GiftPage } from "@/features/gift/GiftPage";
import { toSceneCard } from "@/features/celebration/card";
import { isEventKind } from "@/features/events/schema";
import { samplePhotos } from "../samplePhotos";

export const metadata: Metadata = { title: "Scene test" };

/** Try any festival or occasion without a database: /test/scene?kind=festival&title=Diwali&photos=5&template=gift-box */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const text = (key: string, fallback: string) => {
    const value = query[key];
    return typeof value === "string" ? value.slice(0, 120) : fallback;
  };
  const kind = text("kind", "festival");
  const year = new Date().getFullYear() + 1;
  const card = toSceneCard({
    kind: isEventKind(kind) ? kind : "festival",
    title: text("title", "Diwali"),
    year,
    occursOn: `${year}-02-03`,
    templateId: text("template", "") || null,
    partnerName: text("partner", "") || null,
    content: { from: text("from", "") || null, message: text("message", "") || null, surprise: text("surprise", "") || null },
    friend: { name: text("name", "Asha"), nickname: null },
    event: { month: 2, day: 3, year: 2020 },
  });
  card.photos = samplePhotos(text("photos", "0"));
  return <GiftPage card={{ kind: "scene", ...card }} />;
}
