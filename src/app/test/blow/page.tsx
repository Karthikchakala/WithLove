import type { Metadata } from "next";
import { BirthdayExperience } from "@/features/birthday/BirthdayExperience";
import { toBirthdayCard } from "@/features/birthday/card";
import { samplePhotos } from "../samplePhotos";

export const metadata: Metadata = { title: "Birthday test" };

/** Try any friend without a database: /test/blow?name=Asha&dob=1999-03-14&from=Karthik&photos=5&song=1 */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const text = (key: string, fallback: string) => {
    const value = query[key];
    return typeof value === "string" ? value.slice(0, 60) : fallback;
  };
  const dob = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.exec(text("dob", "2004-11-01"));
  const card = toBirthdayCard({
    year: new Date().getFullYear(),
    content: { from: text("from", "") },
    friend: { name: text("name", "Karthik"), nickname: null },
    event: { month: Number(dob?.[2] ?? 1), day: Number(dob?.[3] ?? 1), year: dob ? Number(dob[1]) : null },
  });
  card.photos = samplePhotos(text("photos", "0"));
  if (query.song) card.track = { id: 1, title: "Sample song", artist: "No sound in this test", artwork: samplePhotos("1")[0]!.src, preview: "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=" };
  return <BirthdayExperience card={card} testing />;
}
