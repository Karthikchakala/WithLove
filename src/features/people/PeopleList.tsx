"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { removeForGoodAction, restorePersonAction } from "@/app/admin/actions";
import { Empty, SectionTitle } from "@/components/ui";
import { formatDate } from "@/lib/dates";
import { reach } from "@/lib/reach";
import type { DeletedPerson, Person } from "./data";
import { PersonActions } from "./ProfileParts";
import { matchesPerson } from "./search";

type Row = Person & { events: number };

/** Everyone, with a search that looks through all three lists. */
export function PeopleList({ active, paused, deleted }: { active: Row[]; paused: Row[]; deleted: DeletedPerson[] }) {
  const [search, setSearch] = useState("");
  const found = { active: active.filter((p) => matchesPerson(p, search)), paused: paused.filter((p) => matchesPerson(p, search)), deleted: deleted.filter((p) => matchesPerson(p, search)) };
  const searching = search.trim() !== "";
  const total = found.active.length + found.paused.length + found.deleted.length;
  return (
    <>
      {active.length + paused.length + deleted.length > 0 && (
        <div className="mb-4 sm:max-w-xs">
          <input type="search" aria-label="Search people" placeholder="Search name, number or key" autoComplete="off" className="input" value={search} onChange={(e) => setSearch(e.target.value)} />
          <p role="status" className="sr-only">{searching && `${total} found`}</p>
        </div>
      )}
      {found.active.length > 0 ? <PeopleRows people={found.active} /> : searching ? total === 0 && <Empty>No one matches "{search.trim()}".</Empty> : (
        <Empty>{paused.length > 0 ? "Everyone is paused." : "No one here yet. Add a friend once, then link any number of events to them."}</Empty>
      )}
      {found.paused.length > 0 && (
        <section className="mt-10">
          <SectionTitle>Paused</SectionTitle>
          <p className="-mt-1 mb-3 text-muted">No reminders, no new events, and their links don't open. Everything is kept for when you resume them.</p>
          <PeopleRows people={found.paused} />
        </section>
      )}
      {found.deleted.length > 0 && (
        <section className="mt-10">
          <SectionTitle>Deleted</SectionTitle>
          <p className="-mt-1 mb-3 text-muted">Kept for 30 days in case you change your mind.</p>
          <ul className="border-t border-line">{found.deleted.map((p) => <DeletedRow key={p.id} person={p} />)}</ul>
        </section>
      )}
    </>
  );
}

function PeopleRows({ people }: { people: Row[] }) {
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

function DeletedRow({ person }: { person: DeletedPerson }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const run = (action: () => Promise<void>) =>
    start(async () => {
      const reply = await reach(action);
      setError("failed" in reply ? reply.failed : null);
    });
  return (
    <li className="row flex flex-wrap items-center gap-x-6 border-b border-line px-2 py-1.5">
      <span className="min-w-0 flex-1 basis-60 truncate py-1"><b>{person.name}</b> <span className="text-sm text-muted">{person.key}</span></span>
      <span className="text-muted">Gone for good on {formatDate(person.goneOn)}</span>
      {asking ? (
        <div className="reveal basis-full space-y-3 py-2">
          <p>Delete {person.name} now, with their notes, their pages and any memory that's only with them? This can't be undone.</p>
          <div className="flex flex-wrap gap-2">
            <button className="btn bg-red-700 text-white hover:bg-red-800" disabled={busy} onClick={() => run(() => removeForGoodAction(person.id))}>{busy ? "Deleting…" : "Delete for good"}</button>
            <button className="btn-quiet" autoFocus disabled={busy} onClick={() => setAsking(false)}>Keep for now</button>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-x-5">
          <button className="btn-text" disabled={busy} aria-label={`Restore ${person.name}`} onClick={() => run(() => restorePersonAction(person.id))}>Restore</button>
          <button className="compact min-h-11 font-semibold text-danger hover:underline" disabled={busy} aria-label={`Delete ${person.name} for good`} onClick={() => setAsking(true)}>Delete for good</button>
        </div>
      )}
      {error && <p role="alert" className="basis-full text-danger">{error}</p>}
    </li>
  );
}
