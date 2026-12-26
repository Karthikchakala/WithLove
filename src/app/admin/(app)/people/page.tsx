import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageTitle, SectionTitle } from "@/components/ui";
import { listPeople } from "@/features/people/data";
import { PersonActions } from "@/features/people/ProfileParts";
import { requireOwner } from "@/lib/auth";
import { database } from "@/lib/db";

export const metadata: Metadata = { title: "People" };

export default async function Page() {
  await requireOwner();
  const db = await database();
  const [active, paused] = await Promise.all([listPeople(db), listPeople(db, true)]);
  return (
    <>
      <PageTitle action={<Link href="/admin/people/new" className="btn-primary">Add person</Link>}>People</PageTitle>
      {active.length > 0 ? <PeopleGrid people={active} /> : (
        <Empty>{paused.length > 0 ? "Everyone is paused." : "No one here yet. Add a friend once, then link any number of events to them."}</Empty>
      )}
      {paused.length > 0 && (
        <section className="mt-10">
          <SectionTitle>Paused</SectionTitle>
          <p className="-mt-2 mb-3 text-muted">No reminders, no new events, and their links don't open. Everything is kept for when you resume them.</p>
          <PeopleGrid people={paused} />
        </section>
      )}
    </>
  );
}

function PeopleGrid({ people }: { people: Awaited<ReturnType<typeof listPeople>> }) {
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {people.map((p) => (
        <li key={p.id} className="panel min-w-0 px-5 pt-4 pb-2">
          <Link href={`/admin/people/${p.id}`} className="block hover:text-rose">
            <span className="block truncate text-lg font-bold">{p.name}</span>
            <span className="block truncate text-muted">{p.phone ?? `@${p.instagram}`}</span>
            <span className="block text-muted">{p.events === 0 ? "No events yet" : p.events === 1 ? "1 event" : `${p.events} events`}</span>
          </Link>
          <PersonActions person={{ id: p.id, name: p.name, paused: p.paused }} />
        </li>
      ))}
    </ul>
  );
}
