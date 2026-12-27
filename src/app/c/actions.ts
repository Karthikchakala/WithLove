"use server";

import { after } from "next/server";
import { getCard } from "@/features/events/data";
import { recordOpened } from "@/features/gift/load";
import { openedEmail } from "@/features/reminders/email";
import { database } from "@/lib/db";
import { emailOwner, mailIsSetUp } from "@/lib/mail";
import { siteUrl } from "@/lib/site";

/** Called on the first tap, not on page load, because chat apps load links to draw previews. */
export async function markOpened(token: string) {
  if (typeof token !== "string") return;
  const db = await database();
  const id = await recordOpened(db, token);
  if (!id || !mailIsSetUp()) return;
  const site = await siteUrl();
  // Sent once the friend's page has its answer, so email can never slow it down or break it.
  after(async () => {
    try {
      const card = await getCard(db, id);
      if (card) await emailOwner(openedEmail(card, site));
    } catch (error) {
      console.error("Opened email failed:", error);
    }
  });
}
