import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { KindIcon, PageTitle, SectionTitle, StatusBadge } from "@/components/ui";
import { CardActions, DeleteEventButton } from "@/features/events/CardActions";
import { CardEditForm } from "@/features/events/CardEditForm";
import { getCard, usedTemplates } from "@/features/events/data";
import { describeCard } from "@/features/events/describe";
import { getPerson } from "@/features/people/data";
import { ContactDetails } from "@/features/people/ProfileParts";
import { aiIsSetUp } from "@/features/drafts/gemini";
import { requireOwner } from "@/lib/auth";
import { driveIsSetUp } from "@/lib/drive";
import { formatClosing, formatDate, fromNow, today } from "@/lib/dates";
import { database } from "@/lib/db";
import { siteUrl } from "@/lib/site";
import { availableTemplates } from "@/templates/registry";

export const metadata: Metadata = { title: "Event" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ people?: string }> };

export default async function Page({ params, searchParams }: Props) {
  await requireOwner();
  const { id } = await params;
  const db = await database();
  const card = z.uuid().safeParse(id).success ? await getCard(db, id) : null;
  if (!card) notFound();
  const [person, used] = await Promise.all([getPerson(db, card.personId), usedTemplates(db, card.personId, card.id)]);
  const justMade = Number((await searchParams).people);

  return (
    <>
      <PageTitle back={<Link href={`/admin/people/${card.personId}`} className="btn-text">{card.personName}</Link>}>
        {describeCard(card)}
      </PageTitle>
      <div className="-mt-3 mb-8 flex flex-wrap items-center gap-3 text-muted">
        <KindIcon kind={card.kind} />
        <StatusBadge status={card.status} />
        <span>{card.occursOn ? `${formatDate(card.occursOn)} · ${fromNow(card.occursOn, today()).toLowerCase()}` : "No date set"}</span>
        {card.firstOpenedAt && (
          <span>
            Opened {new Date(card.firstOpenedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })}
          </span>
        )}
      </div>
      {justMade > 1 && (
        <p role="status" className="mb-8 rounded-xl bg-good/10 px-4 py-3 text-good">
          Saved for {justMade} people. Each has their own page and link; this one is {card.personName}'s.
        </p>
      )}

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <aside className="space-y-10 lg:order-last">
          <section>
            <SectionTitle>Their link</SectionTitle>
            <CardActions
              cardId={card.id}
              status={card.status}
              link={`${await siteUrl()}/c/${card.token}`}
              person={person!}
              closes={card.closesAt === null ? null : formatClosing(card.closesAt)}
              lockedUntil={card.lockedUntilDate && card.occursOn && card.occursOn > today() ? formatDate(card.occursOn) : null}
            />
          </section>
          <section>
            <SectionTitle>Contact</SectionTitle>
            <ContactDetails person={person!} />
          </section>
          <DeleteEventButton cardId={card.id} sharedWith={card.sharedWith} />
        </aside>
        <section>
          <SectionTitle>What's on the page</SectionTitle>
          <CardEditForm
            key={card.id}
            card={card}
            templates={availableTemplates(card.kind, used)}
            services={{ ai: aiIsSetUp(), drive: driveIsSetUp() }}
          />
        </section>
      </div>
    </>
  );
}
