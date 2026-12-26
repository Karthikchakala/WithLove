import Link from "next/link";
import { CardList } from "@/components/CardList";
import { Empty, KindIcon, PageTitle, SectionTitle } from "@/components/ui";
import { comingUp, countsByKind, prepareNextYear, waitingToSend } from "@/features/events/data";
import { EVENT_KINDS } from "@/features/events/schema";
import { requireOwner } from "@/lib/auth";
import { today } from "@/lib/dates";
import { database } from "@/lib/db";

export default async function Page() {
  await requireOwner();
  const db = await database();
  const now = today();
  await prepareNextYear(db, now);
  const [upcoming, waiting, counts] = await Promise.all([comingUp(db, now), waitingToSend(db), countsByKind(db)]);

  return (
    <>
      <PageTitle>Coming up</PageTitle>
      {upcoming.length > 0 ? (
        <CardList cards={upcoming} today={now} />
      ) : (
        <Empty>Nothing coming up yet. Choose a category below to add your first event.</Empty>
      )}

      {waiting.length > 0 && (
        <section className="mt-10">
          <SectionTitle>Waiting for you to send</SectionTitle>
          <CardList cards={waiting} today={now} />
        </section>
      )}

      <section className="mt-10">
        <SectionTitle>Add an event</SectionTitle>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {EVENT_KINDS.map((kind) => (
            <li key={kind.id}>
              <Link href={`/admin/events/${kind.id}`} className="panel flex h-full items-start gap-4 p-4 transition-colors hover:border-berry sm:p-5">
                <KindIcon kind={kind.id} large />
                <span className="min-w-0">
                  <span className="block text-lg font-bold">
                    {kind.label}
                    {counts[kind.id] ? <span className="ml-2 font-normal text-muted">{counts[kind.id]}</span> : null}
                  </span>
                  <span className="block text-muted">{kind.hint}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
