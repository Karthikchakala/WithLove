import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CardList } from "@/components/CardList";
import { PageTitle, SectionTitle } from "@/components/ui";
import { cardsOfKind, listMemories } from "@/features/events/data";
import { EventForm } from "@/features/events/EventForm";
import { FESTIVALS } from "@/features/events/festivals";
import { MemoryList } from "@/features/events/MemoryList";
import { isEventKind, kindInfo } from "@/features/events/schema";
import { listPeople } from "@/features/people/data";
import { aiIsSetUp } from "@/features/drafts/gemini";
import { requireOwner } from "@/lib/auth";
import { driveIsSetUp } from "@/lib/drive";
import { today } from "@/lib/dates";
import { database } from "@/lib/db";
import { availableTemplates } from "@/templates/registry";

type Props = { params: Promise<{ kind: string }>; searchParams: Promise<{ person?: string; festival?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { kind } = await params;
  return { title: isEventKind(kind) ? kindInfo(kind).label : "Not found" };
}

export default async function Page({ params, searchParams }: Props) {
  await requireOwner();
  const { kind } = await params;
  if (!isEventKind(kind)) notFound();
  const db = await database();
  const isMemory = kind === "memory";
  const [people, saved, memories] = await Promise.all([listPeople(db), isMemory ? [] : cardsOfKind(db, kind), isMemory ? listMemories(db) : []]);
  const { person, festival } = await searchParams;
  const withBirthday = new Set(kind === "birthday" ? saved.map((c) => c.personId) : []);
  // Everyone has one birthday, so asking to add it again opens the one that's there.
  const theirs = kind === "birthday" && person ? saved.find((c) => c.personId === person) : undefined;
  if (theirs) redirect(`/admin/cards/${theirs.id}`);
  const available = people.filter((p) => !withBirthday.has(p.id));
  const info = kindInfo(kind);

  return (
    <>
      <PageTitle action={saved.length + memories.length > 0 && <a href="#saved" className="btn-text">See saved {info.label.toLowerCase()}</a>}>
        New {info.one.toLowerCase()}
      </PageTitle>
      {isMemory && <p className="-mt-3 mb-6 text-muted">Kept here for you, and never sent. The photos also show in the photo booth on the birthday of everyone you tag.</p>}
      {withBirthday.size > 0 && (
        <p className="-mt-3 mb-6 text-muted">Everyone has one birthday, so people who already have theirs aren't in this list. <a href="#saved" className="font-semibold text-rose hover:underline">Open a saved birthday</a> to change it.</p>
      )}
      <div className="max-w-2xl">
        <EventForm
          key={`${kind} ${festival ?? ""}`}
          kind={kind}
          people={available.map(({ id, name, key }) => ({ id, name, key }))}
          startWith={available.some((p) => p.id === person) ? person : undefined}
          festival={kind === "festival" ? FESTIVALS.find((f) => f.id === festival)?.name : undefined}
          templates={availableTemplates(kind)}
          services={{ ai: aiIsSetUp(), drive: driveIsSetUp() }}
          today={today()}
        />
      </div>
      {saved.length + memories.length > 0 && (
        <section id="saved" className="mt-14 scroll-mt-6">
          <SectionTitle>Saved {info.label.toLowerCase()}</SectionTitle>
          {isMemory ? <MemoryList memories={memories} /> : <CardList cards={saved} today={today()} />}
        </section>
      )}
    </>
  );
}
