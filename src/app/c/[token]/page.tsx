import { notFound } from "next/navigation";
import { BirthdayExperience } from "@/features/birthday/BirthdayExperience";
import { loadPublicCard } from "@/features/birthday/load";
import { startOfDay } from "@/lib/dates";
import { database } from "@/lib/db";
import { markOpened } from "../actions";
import { Countdown } from "../Countdown";

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const found = await loadPublicCard(await database(), token);
  if (!found) notFound();
  if (found.state === "locked") return <Countdown name={found.name} opensAt={startOfDay(found.opensOn).getTime()} />;
  return <BirthdayExperience card={found.card} onBegin={markOpened.bind(null, token)} />;
}
