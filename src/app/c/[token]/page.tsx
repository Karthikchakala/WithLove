import { notFound } from "next/navigation";
import { GiftPage } from "@/features/gift/GiftPage";
import { loadPublicCard } from "@/features/gift/load";
import { startOfDay } from "@/lib/dates";
import { database } from "@/lib/db";
import { markOpened } from "../actions";
import { CloseOnTime } from "../CloseOnTime";
import { Countdown } from "../Countdown";
import { Expired } from "../Expired";

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const serverNow = Date.now();
  const found = await loadPublicCard(await database(), token);
  if (!found) notFound();
  if (found.state === "expired") return <Expired />;
  if (found.state === "locked") return <Countdown name={found.name} opensAt={startOfDay(found.opensOn).getTime()} serverNow={serverNow} />;
  return (
    <>
      <GiftPage card={found.card} onBegin={markOpened.bind(null, token)} />
      {found.closesAt !== null && <CloseOnTime at={found.closesAt} serverNow={serverNow} />}
    </>
  );
}
