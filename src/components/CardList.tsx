import Link from "next/link";
import type { CardSummary } from "@/features/events/data";
import { describeCard } from "@/features/events/describe";
import { formatDate, fromNow } from "@/lib/dates";
import { KindIcon, StatusBadge } from "./ui";

/** `showPerson` is off on a person's own profile, where the name would only repeat. */
export function CardList({ cards, today, showPerson = true }: { cards: CardSummary[]; today: string; showPerson?: boolean }) {
  return (
    <ul className="panel divide-y divide-line overflow-hidden">
      {cards.map((card) => (
        <li key={card.id}>
          <Link href={`/admin/cards/${card.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-paper sm:gap-4 sm:px-5">
            <KindIcon kind={card.kind} />
            <span className="min-w-0 flex-1">
              <span className="flex items-center justify-between gap-2">
                <span className="truncate font-bold">{showPerson ? card.personName : describeCard(card)}</span>
                <span className="shrink-0 sm:hidden"><StatusBadge status={card.status} /></span>
              </span>
              {showPerson && <span className="block truncate text-muted">{describeCard(card)}</span>}
              <span className="block text-muted sm:hidden">{when(card, today)}</span>
            </span>
            <span className="hidden text-right text-muted sm:block">{when(card, today)}</span>
            <span className="hidden shrink-0 sm:block"><StatusBadge status={card.status} /></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

const when = (card: CardSummary, today: string) =>
  card.occursOn ? `${formatDate(card.occursOn)} · ${fromNow(card.occursOn, today).toLowerCase().replaceAll(" ", "\u00a0")}` : "No date set";
