import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CardList } from "@/components/CardList";
import { PageTitle, SectionTitle } from "@/components/ui";
import { cardsOfKind } from "@/features/events/data";
import { EventForm } from "@/features/events/EventForm";
import { isEventKind, kindInfo } from "@/features/events/schema";
import { listPeople } from "@/features/people/data";
import { aiIsSetUp } from "@/features/drafts/gemini";
import { requireOwner } from "@/lib/auth";
import { driveIsSetUp } from "@/lib/drive";
import { today } from "@/lib/dates";
import { database } from "@/lib/db";
import { availableTemplates } from "@/templates/registry";

type Props = { params: Promise<{ kind: string }>; searchParams: Promise<{ person?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { kind } = await params;
  return { title: isEventKind(kind) ? kindInfo(kind).label : "Not found" };
}

export default async function Page({ params, searchParams }: Props) {
  await requireOwner();
  const { kind } = await params;
  if (!isEventKind(kind)) notFound();
  const db = await database();
  const [people, saved] = await Promise.all([listPeople(db), cardsOfKind(db, kind)]);
  const { person } = await searchParams;
  const withBirthday = new Set(kind === "birthday" ? saved.map((c) => c.personId) : []);
  const info = kindInfo(kind);

  return (
    <>
      <PageTitle action={saved.length > 0 && <a href="#saved" className="btn-text">See saved {info.label.toLowerCase()}</a>}>
        New {info.one.toLowerCase()}
      </PageTitle>
      <div className="max-w-2xl">
        <EventForm
          key={kind}
          kind={kind}
          people={people.filter((p) => !withBirthday.has(p.id)).map(({ id, name, tier }) => ({ id, name, tier }))}
          startWith={people.some((p) => p.id === person) ? person : undefined}
          templates={availableTemplates(kind, [])}
          services={{ ai: aiIsSetUp(), drive: driveIsSetUp() }}
          today={today()}
        />
      </div>
      {saved.length > 0 && (
        <section id="saved" className="mt-14 scroll-mt-6">
          <SectionTitle>Saved {info.label.toLowerCase()}</SectionTitle>
          <CardList cards={saved} today={today()} />
        </section>
      )}
    </>
  );
}
