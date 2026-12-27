import { timingSafeEqual } from "node:crypto";
import { cleanUpPhotos } from "@/features/events/cleanUp";
import { clearDeleted } from "@/features/people/data";
import { runReminders } from "@/features/reminders/data";
import { setting } from "@/lib/config";
import { database } from "@/lib/db";
import { emailOwner } from "@/lib/mail";
import { siteUrl } from "@/lib/site";

/** Vercel calls this on the schedule in vercel.json, with CRON_SECRET to prove who is asking. */
export async function GET(request: Request) {
  const secret = setting("CRON_SECRET");
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (!secret || secret.length < 16 || given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return new Response(null, { status: 404 });
  }
  const db = await database();
  const run = await runReminders(db, await siteUrl(), emailOwner);
  if (run.error) console.error("Reminder email failed:", run.error);
  // Tidying up must never stop a reminder, so it goes last and may fail by itself.
  await clearDeleted(db).catch((error) => console.error("Clearing deleted people failed:", error));
  const removed = await cleanUpPhotos(db).catch((error) => (console.error("Photo clean-up failed:", error), 0));
  return Response.json({ due: run.due, sent: run.sent, removedPhotos: removed }, { status: run.error ? 500 : 200 });
}
