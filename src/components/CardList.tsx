import Link from "next/link";
import type { CardSummary } from "@/features/events/data";
import { kindInfo } from "@/features/events/schema";
import { formatDate, fromNow } from "@/lib/dates";
import { KindIcon, StatusBadge } from "./ui";

/** "Birthday, turns 22" or "Diwali". */
export function describeCard(card: CardSummary): string {
  if (card.kind === "birthday") return card.turning ? `Birthday, turns ${card.turning}` : "Birthday";
  if (card.kind === "anniversary") return card.turning ? `${card.title}, ${card.turning} years` : card.title;
  return `${card.title} (${kindInfo(card.kind).one.toLowerCase()})`;
}

/** `showPerson` is off on a person's own profile, where the name would only repeat. */
export function CardList({ cards, today, showPerson = true }: { cards: CardSummary[]; today: string; showPerson?: boolean }) {
  return (
    <ul className="panel divide-y divide-line overflow-hidden">
      {cards.map((card) => (
        <li key={card.id}>
          <Link href={`/admin/cards/${card.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-paper sm:gap-4 sm:px-5">
            <KindIcon kind={card.kind} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold">{showPerson ? card.personName : describeCard(card)}</span>
              {showPerson && <span className="block truncate text-muted">{describeCard(card)}</span>}
              <span className="block text-muted sm:hidden">{when(card, today)}</span>
            </span>
            <span className="hidden text-right text-muted sm:block">{when(card, today)}</span>
            <StatusBadge status={card.status} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

const when = (card: CardSummary, today: string) =>
  card.occursOn ? `${formatDate(card.occursOn)} · ${fromNow(card.occursOn, today).toLowerCase().replaceAll(" ", "\u00a0")}` : "No date set";
