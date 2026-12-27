"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createEvent, deleteEvent, getCard, setAllReady, setExpiry, setStatus, updateCard } from "@/features/events/data";
import { cardEdit, eventInput } from "@/features/events/schema";
import { chooseDraft, draftInput, draftRequest, saveDrafts } from "@/features/drafts/data";
import { aiIsSetUp, writeDrafts } from "@/features/drafts/gemini";
import type { Draft } from "@/features/drafts/options";
import { addNote, addPerson, deleteNote, deletePerson, removeForGood, restorePerson, setPaused, shareNote, updateNote, updatePerson } from "@/features/people/data";
import { noteInput, personInput } from "@/features/people/schema";
import { nextCard, runReminders, type ReminderRun } from "@/features/reminders/data";
import { reminderEmail } from "@/features/reminders/email";
import { authClient, requireOwner } from "@/lib/auth";
import { LOCAL_TEST_MODE } from "@/lib/config";
import { today } from "@/lib/dates";
import { database } from "@/lib/db";
import { errorsFrom, FormProblem, type FormErrors } from "@/lib/forms";
import { emailOwner, mailIsSetUp } from "@/lib/mail";
import { siteUrl } from "@/lib/site";

type Saved<T> = { value: T } | { errors: FormErrors };

/** Turns expected problems into field messages. Anything else is logged and kept vague. */
async function attempt<T>(run: () => Promise<T>): Promise<Saved<T>> {
  try {
    return { value: await run() };
  } catch (error) {
    if (error instanceof FormProblem) return { errors: { [error.field]: error.message } };
    if (error instanceof z.ZodError) return { errors: errorsFrom(error) };
    console.error(error);
    return { errors: { form: "That didn't save. Check your connection and try again." } };
  }
}

const id = z.uuid();
const refreshAll = () => revalidatePath("/admin", "layout");

export async function saveEventAction(input: unknown): Promise<{ errors: FormErrors }> {
  await requireOwner();
  const saved = await attempt(async () => createEvent(await database(), eventInput.parse(input), today()));
  if ("errors" in saved) return saved;
  refreshAll();
  const [first] = saved.value;
  redirect(saved.value.length === 1 || (input as { kind?: string }).kind === "memory" ? `/admin/cards/${first}` : `/admin/cards/${first}?people=${saved.value.length}`);
}

export async function updateCardAction(cardId: string, input: unknown): Promise<{ errors: FormErrors } | { ok: true }> {
  await requireOwner();
  const saved = await attempt(async () => updateCard(await database(), id.parse(cardId), cardEdit.parse(input), today()));
  if ("errors" in saved) return saved;
  refreshAll();
  // Untagging someone from a memory removes their copy, which may be the one that was open.
  if (saved.value !== cardId) redirect(`/admin/cards/${saved.value}`);
  if ((await getCard(await database(), cardId))?.kind === "birthday") redirect(`/admin/people?saved=${cardId}`);
  return { ok: true };
}

export async function setStatusAction(cardId: string, status: "draft" | "ready" | "forwarded"): Promise<FormErrors | null> {
  await requireOwner();
  const saved = await attempt(async () =>
    setStatus(await database(), id.parse(cardId), z.enum(["draft", "ready", "forwarded"]).parse(status)),
  );
  refreshAll();
  return "errors" in saved ? saved.errors : null;
}

/** Switches on every unfinished link of a shared event, such as a festival. */
export async function setAllReadyAction(cardId: string): Promise<FormErrors | null> {
  await requireOwner();
  const saved = await attempt(async () => setAllReady(await database(), id.parse(cardId)));
  refreshAll();
  return "errors" in saved ? saved.errors : null;
}

export async function setExpiryAction(cardId: string, expiry: "reopen" | "never" | "usual"): Promise<FormErrors | null> {
  await requireOwner();
  const saved = await attempt(async () => setExpiry(await database(), id.parse(cardId), z.enum(["reopen", "never", "usual"]).parse(expiry)));
  refreshAll();
  return "errors" in saved ? saved.errors : null;
}

export async function deleteEventAction(cardId: string): Promise<void> {
  await requireOwner();
  const db = await database();
  const card = await getCard(db, id.parse(cardId));
  if (card) await deleteEvent(db, card.eventId);
  refreshAll();
  if (card?.kind === "memory") redirect("/admin/events/memory");
  redirect(card ? `/admin/people/${card.personId}` : "/admin");
}

export async function savePersonAction(personId: string | null, input: unknown): Promise<{ errors: FormErrors }> {
  await requireOwner();
  const saved = await attempt(async () => {
    const db = await database();
    const person = personInput.parse(input);
    if (!personId) return db.transaction((tx) => addPerson(tx, person));
    await updatePerson(db, id.parse(personId), person);
    return personId;
  });
  if ("errors" in saved) return saved;
  refreshAll();
  redirect(`/admin/people/${saved.value}`);
}

export async function addNoteAction(personId: string, input: unknown): Promise<FormErrors | null> {
  await requireOwner();
  const saved = await attempt(async () => addNote(await database(), id.parse(personId), noteInput.parse(input)));
  if ("errors" in saved) return saved.errors;
  refreshAll();
  return null;
}

export async function updateNoteAction(personId: string, noteId: string, input: unknown): Promise<FormErrors | null> {
  await requireOwner();
  const saved = await attempt(async () => updateNote(await database(), id.parse(personId), id.parse(noteId), noteInput.omit({ aiAllowed: true }).parse(input)));
  if ("errors" in saved) return saved.errors;
  refreshAll();
  return null;
}

export async function deleteNoteAction(personId: string, noteId: string): Promise<void> {
  await requireOwner();
  await deleteNote(await database(), id.parse(personId), id.parse(noteId));
  refreshAll();
}

export async function setPausedAction(personId: string, paused: boolean): Promise<void> {
  await requireOwner();
  await setPaused(await database(), id.parse(personId), z.boolean().parse(paused));
  refreshAll();
}

export async function shareNoteAction(personId: string, noteId: string, allowed: boolean): Promise<void> {
  await requireOwner();
  await shareNote(await database(), id.parse(personId), id.parse(noteId), z.boolean().parse(allowed));
  refreshAll();
}

export async function deletePersonAction(personId: string): Promise<void> {
  await requireOwner();
  await deletePerson(await database(), id.parse(personId));
  refreshAll();
  redirect("/admin/people");
}

export async function restorePersonAction(personId: string): Promise<void> {
  await requireOwner();
  await restorePerson(await database(), id.parse(personId));
  refreshAll();
}

export async function removeForGoodAction(personId: string): Promise<void> {
  await requireOwner();
  await removeForGood(await database(), id.parse(personId));
  refreshAll();
}

export async function writeDraftsAction(input: unknown): Promise<{ drafts: Draft[] } | { error: string }> {
  await requireOwner();
  if (!aiIsSetUp()) return { error: "Writing help isn't set up yet." };
  const written = await attempt(async () => {
    const db = await database();
    const wanted = draftInput.parse(input);
    const request = await draftRequest(db, wanted);
    return saveDrafts(db, wanted.cardId, wanted.tone, await writeDrafts(request));
  });
  return "errors" in written ? { error: Object.values(written.errors)[0]! } : { drafts: written.value };
}

export async function chooseDraftAction(draftId: string): Promise<void> {
  await requireOwner();
  await chooseDraft(await database(), id.parse(draftId));
}

const mailProblem = (error: unknown) => {
  console.error(error);
  return "Gmail didn't accept it. Look at Reminder emails in the list above.";
};

/** Sends the next event's reminder to the owner, whatever its date. */
export async function sendTestEmailAction(): Promise<string> {
  await requireOwner();
  if (!mailIsSetUp()) return "Add GMAIL_APP_PASSWORD and ADMIN_EMAIL first.";
  const card = await nextCard(await database(), today());
  if (!card) return "Add an event with a date first, then try again.";
  try {
    const mail = reminderEmail([card], 1, await siteUrl());
    await emailOwner({ ...mail, subject: `Test. ${mail.subject}` });
    return "Sent. Check your inbox.";
  } catch (error) {
    return mailProblem(error);
  }
}

/** The same work the schedule does, for testing before the site is live. */
export async function runRemindersAction(): Promise<string> {
  await requireOwner();
  if (!mailIsSetUp()) return "Add GMAIL_APP_PASSWORD and ADMIN_EMAIL first.";
  let run: ReminderRun;
  try {
    run = await runReminders(await database(), await siteUrl(), emailOwner);
  } catch (error) {
    console.error(error);
    return "That didn't run. Check the database in the list above.";
  }
  refreshAll();
  if (run.error) return mailProblem(run.error);
  if (run.sent > 0) return `Sent one email covering ${run.sent} ${run.sent === 1 ? "event" : "events"}.`;
  return run.due > 0 ? "Everything due now was already sent." : "Nothing is due right now.";
}

/* Signing in and out are the only actions open to everyone. */

export async function signInAction(): Promise<void> {
  if (LOCAL_TEST_MODE) redirect("/admin");
  const { data, error } = await (await authClient()).auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${await siteUrl()}/auth/callback`, queryParams: { prompt: "select_account" } },
  });
  if (error || !data.url) redirect("/admin/login?failed=1");
  redirect(data.url);
}

export async function signOutAction(): Promise<void> {
  if (!LOCAL_TEST_MODE) await (await authClient()).auth.signOut();
  redirect("/admin/login");
}
