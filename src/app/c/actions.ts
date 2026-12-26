"use server";

import { recordOpened } from "@/features/birthday/load";
import { database } from "@/lib/db";

/** Called on the first tap, not on page load, because chat apps load links to draw previews. */
export async function markOpened(token: string) {
  if (typeof token === "string") await recordOpened(await database(), token);
}
