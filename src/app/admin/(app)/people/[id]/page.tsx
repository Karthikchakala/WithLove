import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { CardList } from "@/components/CardList";
import { Empty, KindIcon, PageTitle, SectionTitle } from "@/components/ui";
import { cardsForPerson, prepareNextYear } from "@/features/events/data";
import { EVENT_KINDS } from "@/features/events/schema";
import { getPerson, listNotes } from "@/features/people/data";
import { ArchiveButton, ContactDetails, DeletePersonButton, Notes } from "@/features/people/ProfileParts";
import { TIERS } from "@/features/people/schema";
import { requireOwner } from "@/lib/auth";
import { today } from "@/lib/dates";
import { database } from "@/lib/db";

export const metadata: Metadata = { title: "Profile" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireOwner();
  const { id } = await params;
  const db = await database();
  const person = z.uuid().safeParse(id).success ? await getPerson(db, id) : null;
  if (!person) notFound();

  const now = today();
  await prepareNextYear(db, now);
  const [notes, cards] = await Promise.all([listNotes(db, id), cardsForPerson(db, id)]);
  const upcoming = cards.filter((c) => !c.occursOn || c.occursOn >= now).reverse();
  const past = cards.filter((c) => c.occursOn && c.occursOn < now);
  const hasBirthday = cards.some((c) => c.kind === "birthday");
  const tier = TIERS.find((t) => t.id === person.tier)!;

  return (
    <>
      <PageTitle action={<Link href={`/admin/people/${id}/edit`} className="btn-quiet">Edit details</Link>}>{person.name}</PageTitle>
      <p className="-mt-4 mb-8 text-muted">
        {tier.label}, {tier.hint.toLowerCase()}
        {person.nickname && <>. You call them {person.nickname}.</>}
        {person.archived && <>. Archived, so their events don't come up.</>}
      </p>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-10">
          {!person.archived && (
            <section>
              <SectionTitle>Add an event</SectionTitle>
              <ul className="flex flex-wrap gap-2">
                {EVENT_KINDS.filter((k) => k.id !== "birthday" || !hasBirthday).map((kind) => (
                  <li key={kind.id}>
                    <Link href={`/admin/events/${kind.id}?person=${id}`} className="panel flex items-center gap-2.5 py-1.5 pr-4 pl-1.5 font-semibold hover:border-berry">
                      <KindIcon kind={kind.id} /> {kind.id === "other" ? "Other" : kind.one}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section>
            <SectionTitle>Coming up</SectionTitle>
            {upcoming.length ? <CardList cards={upcoming} today={now} showPerson={false} /> : <Empty>Nothing planned for {person.name} yet.</Empty>}
          </section>
          {past.length > 0 && (
            <section>
              <SectionTitle>Past</SectionTitle>
              <CardList cards={past} today={now} showPerson={false} />
            </section>
          )}
        </div>
        <aside className="space-y-10">
          <section>
            <SectionTitle>Contact</SectionTitle>
            <ContactDetails person={person} />
          </section>
          <section>
            <SectionTitle>Notes and memories</SectionTitle>
            <Notes personId={id} notes={notes} />
          </section>
          <ArchiveButton personId={id} archived={person.archived} />
          {person.archived && <DeletePersonButton personId={id} name={person.name} />}
        </aside>
      </div>
    </>
  );
}
