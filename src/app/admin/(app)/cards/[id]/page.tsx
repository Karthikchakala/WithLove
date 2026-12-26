import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { KindIcon, PageTitle, SectionTitle, StatusBadge } from "@/components/ui";
import { CardActions, DeleteEventButton } from "@/features/events/CardActions";
import { CardEditForm } from "@/features/events/CardEditForm";
import { getCard, memoryPhotos, wishLinks } from "@/features/events/data";
import { WishLinks } from "@/features/events/WishLinks";
import { describeCard } from "@/features/events/describe";
import { getPerson, listPeople } from "@/features/people/data";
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
  const person = await getPerson(db, card.personId);
  const form = { card, templates: availableTemplates(card.kind), services: { ai: aiIsSetUp(), drive: driveIsSetUp() } };

  if (card.kind === "memory") {
    const [there, active, paused] = await Promise.all([wishLinks(db, id), listPeople(db), listPeople(db, true)]);
    const tagged = there.map((l) => l.personId);
    const people = [...active, ...paused.filter((p) => tagged.includes(p.id))].map(({ id, name, key }) => ({ id, name, key }));
    return (
      <div className="max-w-2xl">
        <PageTitle back={<Link href="/admin/events/memory" className="btn-text">Memories</Link>} action={<a href={`/admin/cards/${id}/preview`} target="_blank" className="btn-quiet">Look back</a>}>{card.title}</PageTitle>
        <p className="-mt-3 mb-8 text-muted">With {there.map((l) => l.personName).join(", ")}. The words stay with you. The photos also show in the photo booth on their birthdays.</p>
        <CardEditForm key={card.id} {...form} tags={{ people, tagged }} />
        <div className="mt-10"><DeleteEventButton cardId={card.id} sharedWith={card.sharedWith} memory /></div>
      </div>
    );
  }

  const links = card.sharedWith > 1 ? await wishLinks(db, id) : [];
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

      {links.length > 1 && (
        <section className="mb-10">
          <SectionTitle>Everyone's links</SectionTitle>
          <WishLinks cardId={card.id} links={links} site={await siteUrl()} />
        </section>
      )}

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <aside className="space-y-10 lg:order-last">
          <section>
            <SectionTitle>{links.length > 1 ? `${card.personName}'s link` : "Their link"}</SectionTitle>
            {person!.paused ? <p className="text-muted">{card.personName} is paused, so this link doesn't open. Resume them on their profile to use it.</p> : <CardActions
              cardId={card.id}
              status={card.status}
              link={`${await siteUrl()}/c/${card.token}`}
              person={person!}
              closes={card.closesAt === null ? null : formatClosing(card.closesAt)}
              lockedUntil={card.lockedUntilDate && card.occursOn && card.occursOn > today() ? formatDate(card.occursOn) : null}
            />}
          </section>
          <section>
            <SectionTitle>Contact</SectionTitle>
            <ContactDetails person={person!} />
          </section>
          <DeleteEventButton cardId={card.id} sharedWith={card.sharedWith} />
        </aside>
        <section>
          <SectionTitle>{links.length > 1 ? `What's on ${card.personName}'s page` : "What's on the page"}</SectionTitle>
          <CardEditForm key={card.id} {...form} memoryPhotos={card.kind === "birthday" ? await memoryPhotos(db, id) : undefined} />
        </section>
      </div>
    </>
  );
}
