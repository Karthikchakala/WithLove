import type { Metadata } from "next";
import { CelebrationExperience } from "@/features/celebration/CelebrationExperience";
import { toSceneCard } from "@/features/celebration/card";
import { isEventKind } from "@/features/events/schema";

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
    content: { from: text("from", "") || null, message: text("message", "") || null },
    friend: { name: text("name", "Asha"), nickname: null },
    event: { month: 2, day: 3, year: 2020 },
  });
  // Drawn on the spot, so nothing personal is needed to try a scene.
  card.photos = Array.from({ length: Math.min(12, Number(text("photos", "0")) || 0) }, (_, i) => {
    const [width, height] = ([[1200, 800], [800, 1100], [1000, 1000]] as const)[i % 3]!;
    const hue = (i * 67 + 200) % 360;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="hsl(${hue} 65% 70%)"/><circle cx="70%" cy="28%" r="90" fill="#fff2b0"/><path d="M0 ${height}V${height * 0.75}L${width * 0.35} ${height * 0.45}L${width * 0.6} ${height * 0.72}L${width * 0.8} ${height * 0.55}L${width} ${height * 0.75}V${height}Z" fill="hsl(${hue} 45% 35%)"/></svg>`;
    return { src: `data:image/svg+xml,${encodeURIComponent(svg)}`, width, height };
  });
  return <CelebrationExperience card={card} />;
}
