import type { Person } from "./data";

type Searchable = Pick<Person, "name" | "key"> & Partial<Pick<Person, "nickname" | "phone" | "instagram" | "email">>;

/** Finds "asha", "WL-004", "@asha.r" and a number typed with or without spaces. */
export function matchesPerson(person: Searchable, search: string): boolean {
  const wanted = search.trim().toLowerCase().replace(/^@/, "");
  if ([person.name, person.key, person.nickname, person.instagram, person.email].some((text) => text?.toLowerCase().includes(wanted))) return true;
  const digits = wanted.replace(/[\s()+-]/g, "");
  return /^\d{3,}$/.test(digits) && Boolean(person.phone?.includes(digits));
}
