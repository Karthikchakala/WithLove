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
      {active.length > 0 ? <PeopleRows people={active} /> : (
        <Empty>{paused.length > 0 ? "Everyone is paused." : "No one here yet. Add a friend once, then link any number of events to them."}</Empty>
      )}
      {paused.length > 0 && (
        <section className="mt-10">
          <SectionTitle>Paused</SectionTitle>
          <p className="-mt-1 mb-3 text-muted">No reminders, no new events, and their links don't open. Everything is kept for when you resume them.</p>
          <PeopleRows people={paused} />
        </section>
      )}
    </>
  );
}

function PeopleRows({ people }: { people: Awaited<ReturnType<typeof listPeople>> }) {
  return (
    <ul className="border-t border-line">
      {people.map((p) => (
        <li key={p.id} className="row flex flex-wrap items-center gap-x-6 border-b border-line px-2 py-1.5">
          <Link href={`/admin/people/${p.id}`} className="grid min-w-0 flex-1 basis-60 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-6 py-1 hover:text-rose sm:grid-cols-[minmax(0,2fr)_5rem_minmax(0,2fr)_6rem]">
            <span className="truncate font-bold">{p.name}</span>
            <span className="text-right text-sm text-muted tabular-nums sm:text-left">{p.key}</span>
            <span className="truncate text-muted">{p.phone ?? `@${p.instagram}`}</span>
            <span className="text-right text-muted sm:text-left">{p.events === 0 ? "No events" : p.events === 1 ? "1 event" : `${p.events} events`}</span>
          </Link>
          {/* The same width for Pause and Resume, so the columns line up. */}
          <div className="flex flex-wrap items-center gap-x-5 sm:min-w-44">
            <Link href={`/admin/people/${p.id}/edit`} className="btn-text" aria-label={`Edit ${p.name}`}>Edit</Link>
            <PersonActions person={{ id: p.id, name: p.name, paused: p.paused }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
