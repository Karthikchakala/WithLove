import { nextCard } from "@/features/reminders/data";
import { reminderEmail } from "@/features/reminders/email";
import { isOwnerRequest } from "@/lib/auth";
import { today } from "@/lib/dates";
import { database } from "@/lib/db";
import { siteUrl } from "@/lib/site";

/** Shows the reminder email for the next event, exactly as it would be sent. */
export async function GET() {
  if (!(await isOwnerRequest())) return new Response(null, { status: 404 });
  const card = await nextCard(await database(), today());
  if (!card) return new Response("Add an event with a date first, then its reminder can be shown here.", { status: 404 });
  return new Response(reminderEmail([card], 1, await siteUrl()).html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
