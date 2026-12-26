import type { Metadata } from "next";
import { BirthdayExperience } from "@/features/birthday/BirthdayExperience";
import { toBirthdayCard } from "@/features/birthday/card";
import { samplePhotos } from "../samplePhotos";

export const metadata: Metadata = { title: "Birthday test" };

const SAMPLE_STEPS = {
  loves: ["The way you laugh at your own jokes", "You always pick up the phone", "How you make strangers feel at home"],
  story: ["There's no single memory I need to point to. What I value most is the steady ease of our friendship, the kind where we can pick up after any gap and simply carry on.", "Then came the trip where everything went wrong, and it's still the one we talk about most.", "And here we are, a whole year later."],
  wishes: ["A year full of good food and easy laughter", "More trips together", "Mornings without alarms"],
  places: [{ name: "Goa", note: "The sunrise we nearly missed" }, { name: "College canteen", note: null }, { name: "Hampi", note: "Forty kilometres on one bicycle" }],
  keep: { title: "Dinner, just us", date: { year: new Date().getFullYear() + 1, month: 1, day: 16 } },
};

/** Try any friend without a database: /test/blow?name=Asha&dob=1999-03-14&from=Karthik&template=carousel&photos=5&full=1 */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const text = (key: string, fallback: string) => {
    const value = query[key];
    return typeof value === "string" ? value.slice(0, 60) : fallback;
  };
  const dob = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.exec(text("dob", "2004-11-01"));
  const card = toBirthdayCard({
    year: new Date().getFullYear(),
    content: { from: text("from", ""), ...(query.full && { steps: SAMPLE_STEPS }) },
    friend: { name: text("name", "Karthik"), nickname: null },
    event: { month: Number(dob?.[2] ?? 1), day: Number(dob?.[3] ?? 1), year: dob ? Number(dob[1]) : null },
  });
  card.templateId = text("template", "") || null;
  card.photos = samplePhotos(text("photos", "0"));
  if (query.full) card.track = { id: 1, title: "Sample song", artist: "No sound in this test", artwork: samplePhotos("1")[0]!.src, preview: "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=" };
  return <BirthdayExperience card={card} testing />;
}
