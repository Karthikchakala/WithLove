import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { MemoryList } from "@/features/events/MemoryList";
import { CardList } from "@/components/CardList";
import { Empty, KindIcon, PageTitle, SectionTitle } from "@/components/ui";
import { cardsForPerson, listMemories, prepareNextYear } from "@/features/events/data";
import { EVENT_KINDS } from "@/features/events/schema";
import { getPerson, listNotes } from "@/features/people/data";
import { ContactDetails, Notes, PersonActions } from "@/features/people/ProfileParts";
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
  const [notes, everything, memories] = await Promise.all([listNotes(db, id), cardsForPerson(db, id), listMemories(db, id)]);
  // Festivals are for everyone, so they live on the home page. Memories have their own list below.
  const cards = everything.filter((c) => c.kind !== "festival" && c.kind !== "memory");
  const upcoming = cards.filter((c) => !c.occursOn || c.occursOn >= now).reverse();
  const past = cards.filter((c) => c.occursOn && c.occursOn < now);
  const hasBirthday = cards.some((c) => c.kind === "birthday");

  return (
    <>
      <PageTitle action={<Link href={`/admin/people/${id}/edit`} className="btn-quiet">Edit details</Link>}>{person.name}</PageTitle>
      {(person.nickname || person.paused) && (
        <p className="-mt-4 mb-8 text-muted">
          {person.nickname && <>You call them {person.nickname}. </>}
          {person.paused && <>Paused, so they get no reminders and their links don't open.</>}
        </p>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-10">
          {!person.paused && (
            <section>
              <SectionTitle>Add an event</SectionTitle>
              <ul className="flex flex-wrap gap-2">
                {EVENT_KINDS.filter((k) => k.id !== "festival" && (k.id !== "birthday" || !hasBirthday)).map((kind) => (
                  <li key={kind.id}>
                    <Link href={`/admin/events/${kind.id}?person=${id}`} className="panel flex items-center gap-2.5 py-1.5 pr-4 pl-1.5 font-semibold hover:border-rose">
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
          {memories.length > 0 && (
            <section>
              <SectionTitle>Memories</SectionTitle>
              <MemoryList memories={memories} />
            </section>
          )}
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
          <PersonActions person={{ id, name: person.name, paused: person.paused }} />
        </aside>
      </div>
    </>
  );
}
