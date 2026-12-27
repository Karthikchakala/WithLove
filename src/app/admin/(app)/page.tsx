import Link from "next/link";
import { CardList } from "@/components/CardList";
import { KindIcon, PageTitle, SectionTitle, StatusBadge } from "@/components/ui";
import { comingUp, countsByKind, prepareNextYear, waitingToSend, type CardSummary } from "@/features/events/data";
import { listMonth, readMonth } from "@/features/events/calendar";
import { describeCard } from "@/features/events/describe";
import { Highlights } from "@/features/events/HighlightStories";
import { MonthCalendar } from "@/features/events/MonthCalendar";
import { listHighlights } from "@/features/events/highlights";
import { FESTIVALS, nextFestivalDate } from "@/features/events/festivals";
import { EVENT_KINDS } from "@/features/events/schema";
import { listPeople } from "@/features/people/data";
import { requireOwner } from "@/lib/auth";
import { daysBetween, formatDate, fromNow, today } from "@/lib/dates";
import { database } from "@/lib/db";

/** A finished page only needs sending once its day is close. */
const nextStep = (card: CardSummary, now: string) =>
  card.status === "unfinished" ? "Finish the page" : card.status === "ready" && daysBetween(now, card.occursOn!) <= 1 ? "Send the link" : "Open the page";

export default async function Page({ searchParams }: { searchParams: Promise<{ month?: string | string[] }> }) {
  await requireOwner();
  const db = await database();
  const now = today();
  const month = readMonth((await searchParams).month, now);
  await prepareNextYear(db, now);
  const [upcoming, waiting, counts, people, highlights, inMonth] = await Promise.all([comingUp(db, now), waitingToSend(db), countsByKind(db), listPeople(db), listHighlights(db, now), listMonth(db, month, now)]);
  const [next, ...later] = upcoming;
  const empty = !next && waiting.length === 0;

  return (
    <>
      <PageTitle>{next ? "Coming up" : "Home"}</PageTitle>

      {next && (
        <Link href={`/admin/cards/${next.id}`} className="panel lift mb-3 flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
          <KindIcon kind={next.kind} />
          <span className="min-w-0 flex-1 basis-52">
            <span className="block text-lg leading-snug font-bold break-words">{next.personName}, {fromNow(next.occursOn!, now).toLowerCase()}</span>
            <span className="flex flex-wrap items-center gap-x-3 text-muted">{describeCard(next)} · {formatDate(next.occursOn!)} <StatusBadge status={next.status} /></span>
          </span>
          <span className="btn-primary w-full sm:w-auto">{nextStep(next, now)}</span>
        </Link>
      )}
      {later.length > 0 && <CardList cards={later} today={now} />}

      {empty && <FirstSteps hasPeople={people.length > 0} />}

      <MonthCalendar month={month} items={inMonth} today={now} />

      <section className="mt-10">
        <SectionTitle>Highlights</SectionTitle>
        {highlights.length > 0 ? <Highlights items={highlights} /> : (
          <p className="border-y border-line py-3 text-muted">Birthdays, events and festivals show up here as photo stories once their day comes.</p>
        )}
      </section>

      {waiting.length > 0 && (
        <section className="mt-10">
          <SectionTitle>Waiting for you to send</SectionTitle>
          <CardList cards={waiting} today={now} />
        </section>
      )}

      <Festivals now={now} saved={counts.festival ?? 0} />

      <section className="mt-10">
        <SectionTitle>Add an event</SectionTitle>
        <ul className="grid grid-cols-1 border-t border-line sm:grid-cols-2 sm:gap-x-8">
          {EVENT_KINDS.filter((kind) => kind.id !== "festival").map((kind) => (
            <li key={kind.id} className="border-b border-line">
              <Link href={`/admin/events/${kind.id}`} className="row flex h-full items-center gap-3 px-2 py-2.5">
                <KindIcon kind={kind.id} />
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{kind.label}</span>
                  <span className="block text-sm text-muted">{kind.hint}</span>
                </span>
                {counts[kind.id] ? <span className="text-muted tabular-nums">{counts[kind.id]}</span> : null}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

/** Festivals belong to everyone, so they start here and not on one person's profile. Soonest first. */
function Festivals({ now, saved }: { now: string; saved: number }) {
  const list = FESTIVALS.map((f) => ({ ...f, on: nextFestivalDate(f, now) })).sort((a, b) => (a.on ?? "9999").localeCompare(b.on ?? "9999"));
  return (
    <section className="mt-10">
      <SectionTitle>Festival wishes</SectionTitle>
      <p className="-mt-1 mb-3 text-muted">Pick a festival, then choose who gets a wish. Everyone gets their own link.</p>
      <ul className="grid grid-cols-1 border-t border-line sm:grid-cols-2 sm:gap-x-8 lg:grid-cols-3">
        {list.map((f) => (
          <li key={f.id} className="border-b border-line">
            <Link href={`/admin/events/festival?festival=${f.id}`} className="row compact flex min-h-11 items-center justify-between gap-3 px-2 py-1.5">
              <span className="font-semibold">{f.name}</span>{f.on && <span className="shrink-0 text-sm text-muted tabular-nums">{formatDate(f.on)}</span>}
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex flex-wrap gap-x-5 px-2">
        <Link href="/admin/events/festival" className="btn-text">Another festival</Link>
        {saved > 0 && <Link href="/admin/events/festival#saved" className="btn-text">See saved wishes</Link>}
      </div>
    </section>
  );
}

/** Shown until there's anything to list. */
function FirstSteps({ hasPeople }: { hasPeople: boolean }) {
  const steps = [
    { title: "Add a person", text: "Their name and birthday, plus anything worth remembering." },
    { title: "Add an event", text: "Write the words, choose photos, a song and a 3D scene." },
    { title: "Send the link yourself", text: "You get an email the evening before and on the morning. Forward it when you're ready." },
  ];
  return (
    <div className="border-y border-line py-5">
      <ol className="grid gap-5 sm:grid-cols-3 sm:gap-7">
        {steps.map((step, i) => (
          <li key={step.title} className="flex gap-3 sm:block">
            <span className="text-muted tabular-nums">{i + 1}</span>
            <span className="block sm:mt-1">
              <b className="block">{step.title}</b>
              <span className="text-muted">{step.text}</span>
            </span>
          </li>
        ))}
      </ol>
      <Link href={hasPeople ? "/admin/events/birthday" : "/admin/people/new"} className="btn-primary mt-6">{hasPeople ? "Add a birthday" : "Add your first person"}</Link>
    </div>
  );
}
