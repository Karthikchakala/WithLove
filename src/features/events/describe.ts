import type { Person } from "@/features/people/data";
import type { CardSummary } from "./data";
import { kindInfo } from "./schema";

/** "Birthday, turns 22" or "Diwali (festival)". */
export function describeCard(card: Pick<CardSummary, "kind" | "title" | "turning">): string {
  if (card.kind === "birthday") return card.turning ? `Birthday, turns ${card.turning}` : "Birthday";
  if (card.kind === "anniversary") return card.turning ? `${card.title}, ${card.turning} years` : card.title;
  return `${card.title} (${kindInfo(card.kind).one.toLowerCase()})`;
}

/** Places to pass the link on by hand. Opening one never sends anything. */
export function contactLinks(person: Pick<Person, "phone" | "instagram" | "email">, link: string) {
  const text = encodeURIComponent(link);
  return [
    person.phone && { name: "WhatsApp", href: `https://wa.me/${person.phone.slice(1)}?text=${text}` },
    person.instagram && { name: "Instagram", href: `https://ig.me/m/${person.instagram}` },
    person.email && { name: "Email", href: `mailto:${person.email}?body=${text}` },
  ].filter((app) => app !== null && app !== "");
}
