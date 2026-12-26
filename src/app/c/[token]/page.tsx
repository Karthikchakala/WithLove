import { notFound } from "next/navigation";
import { BirthdayExperience } from "@/features/birthday/BirthdayExperience";
import { loadBirthdayCard } from "@/features/birthday/load";

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const card = await loadBirthdayCard((await params).token);
  if (!card) notFound();
  return <BirthdayExperience card={card} />;
}
