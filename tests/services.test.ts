import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { draftInput, draftRequest, saveDrafts } from "@/features/drafts/data";
import { draftBody, inRightLetters, readDrafts } from "@/features/drafts/gemini";
import { cleanUpPhotos } from "@/features/events/cleanUp";
import * as events from "@/features/events/data";
import { eventInput } from "@/features/events/schema";
import { addNote, addPerson, clearDeleted, deletePerson, getPerson, listDeleted, listNotes, listPeople, removeForGood, restorePerson, setPaused, updateNote, updatePerson } from "@/features/people/data";
import { personInput } from "@/features/people/schema";
import { matchesPerson } from "@/features/people/search";
import { loadPreview, loadPublicCard, recordOpened } from "@/features/gift/load";
import { openedEmail } from "@/features/reminders/email";
import { makeBackup, restoreBackup } from "@/features/setup/backup";
import { recentReminders, runReminders, slotAt } from "@/features/reminders/data";
import { checkSetup } from "@/features/setup/checks";
import type { Db } from "@/lib/db";
import { prepare, readSchema, wrapPglite } from "@/lib/db-local";
import type { Mail } from "@/lib/mail";

vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn(async () => new Headers({ host: "localhost:3000" })) }));

let db: Db;
const SITE = "https://example.test";
const at = (date: string, time: string) => new Date(`${date}T${time}:00+05:30`);
let phones = 9_000_000_000;
const person = (name: string, extra: object = {}) => addPerson(db, personInput.parse({ name, phone: String(++phones), ...extra }));
/** What a birthday needs before it can be shared. */
const complete = async () => ({
  message: "Hi",
  photoIds: [await events.addMedia(db, { path: `${crypto.randomUUID()}.webp`, width: 40, height: 30 })],
  track: { id: 1, title: "T", artist: "A", artwork: "https://is1-ssl.mzstatic.com/a.jpg", preview: "https://audio-ssl.itunes.apple.com/a.m4a" },
});
const birthday = async (personId: string, extra: object = {}) =>
  (await events.createEvent(db, eventInput.parse({ kind: "birthday", personIds: [personId], date: { month: 3, day: 14, year: 1999 }, ...extra }), "2027-01-01"))[0]!;

beforeAll(async () => {
  db = wrapPglite(await prepare(new PGlite(), await readSchema()));
});
beforeEach(() => db.query("delete from friends"));

describe("reminders", () => {
  it("belong to 8 PM the day before and 8 AM on the day, even when run late", () => {
    expect(slotAt(at("2027-03-13", "20:00"))).toEqual({ daysBefore: 1, date: "2027-03-14" });
    expect(slotAt(at("2027-03-13", "23:59"))).toEqual({ daysBefore: 1, date: "2027-03-14" });
    expect(slotAt(at("2027-03-14", "07:59"))).toEqual({ daysBefore: 1, date: "2027-03-14" });
    expect(slotAt(at("2027-03-14", "08:00"))).toEqual({ daysBefore: 0, date: "2027-03-14" });
    expect(slotAt(at("2027-03-14", "19:59"))).toEqual({ daysBefore: 0, date: "2027-03-14" });
    expect(slotAt(at("2026-12-31", "20:15"))).toEqual({ daysBefore: 1, date: "2027-01-01" });
  });

  const inbox = () => {
    const mails: Mail[] = [];
    return { mails, send: async (mail: Mail) => void mails.push(mail) };
  };

  it("send one email for everyone due, once", async () => {
    const [a, b] = [await person("Asha"), await person("Bala")];
    const [first, second] = [await birthday(a, await complete()), await birthday(b)];
    await events.setStatus(db, first, "ready");
    const { mails, send } = inbox();
    const evening = at("2027-03-13", "20:05");
    expect(await runReminders(db, SITE, send, evening)).toEqual({ due: 2, sent: 2, error: null });
    expect(await runReminders(db, SITE, send, evening)).toEqual({ due: 2, sent: 0, error: null });
    expect(mails).toHaveLength(1);
    expect(mails[0]!.subject).toBe("Tomorrow: Asha's birthday and 1 more");
    const token = (await events.getCard(db, first))!.token;
    expect(mails[0]!.html).toContain(`${SITE}/c/${token}`);
    expect(mails[0]!.html).toContain("Finish the page");
    expect(mails[0]!.html).not.toContain((await events.getCard(db, second))!.token);
    await runReminders(db, SITE, send, at("2027-03-14", "08:00"));
    expect(mails.map((m) => m.subject)[1]).toMatch(/^Today: /);
  });

  it("send once when two runs overlap", async () => {
    await birthday(await person("Asha"));
    const { mails, send } = inbox();
    await Promise.all([1, 2, 3].map(() => runReminders(db, SITE, send, at("2027-03-13", "20:00"))));
    expect(mails).toHaveLength(1);
  });

  it("try again after a failure, but not for ever", async () => {
    await birthday(await person("Asha"));
    const broken = vi.fn(async () => { throw new Error("Gmail is down"); });
    const evening = at("2027-03-13", "20:00");
    for (let i = 0; i < 7; i++) await runReminders(db, SITE, broken, evening);
    expect(broken).toHaveBeenCalledTimes(5);
    expect((await recentReminders(db))[0]).toMatchObject({ sent: false, error: "Gmail is down" });
  });

  it("recover after a run that stopped halfway", async () => {
    const card = await birthday(await person("Asha"));
    const { mails, send } = inbox();
    await db.query("insert into reminders (card_id, days_before) values ($1, 1)", [card]);
    await runReminders(db, SITE, send, at("2027-03-13", "20:00"));
    expect(mails).toHaveLength(0);
    await db.query("update reminders set created_at = now() - interval '11 minutes'");
    await runReminders(db, SITE, send, at("2027-03-13", "20:30"));
    expect(mails).toHaveLength(1);
  });

  it("leave out forwarded pages, paused people and switched-off times", async () => {
    const [sent, paused, eveningOff] = [await person("Sent"), await person("Paused"), await person("Off")];
    await events.setStatus(db, await birthday(sent, await complete()), "forwarded");
    await birthday(paused);
    await setPaused(db, paused, true);
    await birthday(eveningOff, { remindDaysBefore: [0] });
    const { mails, send } = inbox();
    expect((await runReminders(db, SITE, send, at("2027-03-13", "20:00"))).due).toBe(0);
    expect((await runReminders(db, SITE, send, at("2027-03-14", "09:00"))).due).toBe(1);
    expect(mails).toHaveLength(1);
  });

  it("make next year's page even if the dashboard is never opened", async () => {
    await birthday(await person("Asha"));
    const { mails, send } = inbox();
    await runReminders(db, SITE, send, at("2028-03-13", "20:00"));
    expect(mails).toHaveLength(1);
    expect(mails[0]!.html).toContain("turns 29");
  });

  it("can't be broken by what's typed into a name", async () => {
    await birthday(await person(`<img src=x onerror=alert(1)>"&`));
    const { mails, send } = inbox();
    await runReminders(db, SITE, send, at("2027-03-13", "20:00"));
    expect(mails[0]!.html).not.toContain("<img");
  });
});

describe("the schedule's address", () => {
  it("answers only with the right secret", async () => {
    const { GET } = await import("@/app/api/reminders/route");
    const ask = async (header?: string) => (await GET(new Request("http://x/api/reminders", { headers: header ? { authorization: header } : {} }))).status;
    delete process.env.CRON_SECRET;
    expect(await ask("Bearer null")).toBe(404);
    expect(await ask("Bearer ")).toBe(404);
    process.env.CRON_SECRET = "short";
    expect(await ask("Bearer short")).toBe(404);
    process.env.CRON_SECRET = "a-long-enough-secret";
    expect(await ask()).toBe(404);
    expect(await ask("Bearer a-long-enough-secreT")).toBe(404);
    delete process.env.CRON_SECRET;
  });
});

describe("writing help", () => {
  const wanted = (extra: object) => draftInput.parse({ kind: "birthday", title: null, partnerName: null, cardId: null, personId: null, newName: null, turning: 28, mention: null, tone: "warm", language: "English", ...extra });

  it("shares only a first name and the notes that are allowed", async () => {
    const id = await person("Asha Reddy", { phone: "9876543210", email: "asha@example.com", instagram: "asha.r" });
    await addNote(db, id, { kind: "joke", body: "burnt the maggi", aiAllowed: true });
    await addNote(db, id, { kind: "memory", body: "kept private", aiAllowed: false });
    await addNote(db, id, { kind: "avoid", body: "her exam result", aiAllowed: true });
    const sent = JSON.stringify(draftBody(await draftRequest(db, wanted({ personId: id }))));
    expect(sent).toContain("Asha");
    expect(sent).toContain("burnt the maggi");
    for (const secret of ["Reddy", "kept private", "exam", "9876543210", "asha@", "asha.r"]) expect(sent).not.toContain(secret);
  });
  it("names the alphabet, so Telugu and Hindi don't come back in English", async () => {
    const id = await person("Asha");
    const sent = async (language: string) => draftBody(await draftRequest(db, wanted({ personId: id, language }))).contents[0]!.parts[0]!.text;
    expect(await sent("Telugu")).toMatch(/Write all three versions in Telugu, in Telugu script/);
    expect(await sent("Hindi")).toMatch(/Write all three versions in Hindi, in Devanagari script/);
    expect(await sent("English")).not.toContain("Write all three");
    expect(inRightLetters(["Meeru, పుట్టినరోజు శుభాకాంక్షలు"], "Telugu")).toBe(true);
    expect(inRightLetters(["Meeru, पच्चीस साल मुबारक", "Pachees saal ke hone par badhai"], "Hindi")).toBe(false);
    expect(inRightLetters(["Pachees saal"], "Hindi written in English letters")).toBe(true);
  });
  it("asks who a letter is for, but allows a festival for several people", async () => {
    await expect(draftRequest(db, wanted({ kind: "letter" }))).rejects.toMatchObject({ field: "form" });
    expect((await draftRequest(db, wanted({ kind: "festival", title: "Diwali" }))).notes).toEqual([]);
  });
  it("writes festival greetings without a name, even for one person", async () => {
    const id = await person("Asha");
    await addNote(db, id, { kind: "joke", body: "burnt the maggi", aiAllowed: true });
    for (const who of [{ personId: id }, { newName: "Asha" }]) {
      const sent = JSON.stringify(draftBody(await draftRequest(db, wanted({ kind: "festival", title: "Diwali", ...who }))));
      expect(sent).toContain("don't use a name");
      for (const private_ of ["Asha", "maggi"]) expect(sent).not.toContain(private_);
    }
  });
  it("shows earlier messages, but not the one being written", async () => {
    const id = await person("Asha");
    const card = await birthday(id, { message: "This year's words" });
    expect((await draftRequest(db, wanted({ personId: id, cardId: card }))).earlier).toEqual([]);
    expect((await draftRequest(db, wanted({ personId: id }))).earlier).toEqual(["This year's words"]);
    expect(await saveDrafts(db, card, "warm", ["a", "b"])).toHaveLength(2);
    expect(await saveDrafts(db, null, "warm", ["a"])).toEqual([{ id: null, text: "a" }]);
  });
  it("copes with odd replies", () => {
    const reply = (text: string) => ({ candidates: [{ content: { parts: [{ thought: true, text: "hmm" }, { text }] } }] });
    expect(readDrafts(reply('{"drafts":["one","two","three","four"]}'))).toEqual(["one", "two", "three"]);
    for (const bad of [{}, { candidates: [] }, reply("not json"), reply('{"drafts":[]}'), { promptFeedback: { blockReason: "SAFETY" } }]) {
      expect(() => readDrafts(bad)).toThrow(/Gemini/);
    }
  });
});

describe("tidying up", () => {
  it("deletes only photos that no page has used for a day", async () => {
    await db.query("delete from media");
    const [used, fresh, old] = await Promise.all(["used", "fresh", "old"].map((path) => events.addMedia(db, { path, width: 1, height: 1 })));
    await birthday(await person("Asha"), { photoIds: [used] });
    await db.query("update media set created_at = now() - interval '2 days' where id <> $1", [fresh]);
    const removed: string[] = [];
    expect(await cleanUpPhotos(db, async (paths) => void removed.push(...paths))).toBe(1);
    expect(removed).toEqual(["old"]);
    expect(await events.mediaPath(db, old!)).toBeNull();
    expect(await events.mediaPath(db, used!)).toBe("used");
  });
  it("keeps the record if the file couldn't be removed", async () => {
    await db.query("delete from media");
    const old = await events.addMedia(db, { path: "stuck", width: 1, height: 1 });
    await db.query("update media set created_at = now() - interval '2 days'");
    await expect(cleanUpPhotos(db, async () => { throw new Error("offline"); })).rejects.toThrow();
    expect(await events.mediaPath(db, old)).toBe("stuck");
  });
  it("saves everyone once, each with a number of their own", async () => {
    const add = (extra: object) => addPerson(db, personInput.parse({ name: "Someone", phone: "9111111111", ...extra }));
    const asha = await person("Asha", { phone: "9876543210", instagram: "asha.r", email: "asha@example.com" });
    const same = (field: string) => expect.objectContaining({ field, message: expect.stringMatching(/^Asha \(WL-\d{3,}\) /) });
    await expect(add({ phone: "+91 98765 43210" })).rejects.toEqual(same("phone"));
    await expect(add({ instagram: "@Asha.R" })).rejects.toEqual(same("instagram"));
    await expect(add({ email: "ASHA@example.com" })).rejects.toEqual(same("email"));
    await expect(add({ name: " asha " })).rejects.toEqual(same("name"));
    const other = await add({});
    await expect(updatePerson(db, other, personInput.parse({ name: "Someone", phone: "9876543210" }))).rejects.toEqual(same("phone"));
    await updatePerson(db, asha, personInput.parse({ name: "Asha", phone: "9876543210", nickname: "Ash" }));
    await expect(events.createEvent(db, eventInput.parse({ kind: "letter", title: "Hi", message: "Hi", newPerson: { name: "New", phone: "9876543210" } }), "2027-01-01")).rejects.toEqual(same("newPerson.phone"));
    const keys = (await listPeople(db)).map((p) => p.key);
    expect(new Set(keys).size).toBe(2);
    await deletePerson(db, other);
    await expect(add({})).rejects.toEqual(expect.objectContaining({ field: "phone", message: expect.stringMatching(/deleted\) .*Restore them/) }));
    await removeForGood(db, other);
    await add({});
    expect(keys).not.toContain((await listPeople(db)).find((p) => p.name === "Someone")!.key);
  });
  it("deletes a person for good, paused or not", async () => {
    const [active, paused, kept] = [await person("Active"), await person("Paused"), await person("Kept")];
    await setPaused(db, paused, true);
    await removeForGood(db, kept);
    expect(await getPerson(db, kept)).not.toBeNull();
    for (const id of [active, paused]) {
      await deletePerson(db, id);
      await removeForGood(db, id);
    }
    expect(await listDeleted(db)).toHaveLength(0);
    expect((await listPeople(db)).map((p) => p.id)).toEqual([kept]);
    expect(await listPeople(db, true)).toHaveLength(0);
  });
  it("deletes that person's own events with them, but not ones shared with others", async () => {
    const [asha, ravi] = [await person("Asha"), await person("Ravi")];
    const festival = (title: string, personIds: string[]) =>
      events.createEvent(db, eventInput.parse({ kind: "festival", title, message: "Hi", personIds, date: { day: 9, month: 1, year: 2027 } }), "2026-12-26");
    await festival("Only Asha", [asha]);
    await festival("Both", [asha, ravi]);
    await deletePerson(db, asha);
    await removeForGood(db, asha);
    expect(await db.query("select title from events")).toEqual([{ title: "Both" }]);
    expect(await events.cardsForPerson(db, ravi)).toHaveLength(1);
  });
});

describe("undo for delete", () => {
  it("hides someone everywhere, then brings back everything as it was", async () => {
    const [asha, ravi] = [await person("Asha"), await person("Ravi")];
    await addNote(db, asha, { kind: "joke", body: "Goats", aiAllowed: true });
    const card = await birthday(asha, await complete());
    await events.setStatus(db, card, "ready", at("2027-03-14", "09:00"));
    const { token } = (await events.getCard(db, card))!;
    const { photoIds } = await complete();
    const [memory] = await events.createEvent(db, eventInput.parse({ kind: "memory", title: "Goa", personIds: [asha, ravi], photoIds }), "2027-01-01");
    const open = () => loadPublicCard(db, token, at("2027-03-14", "10:00"));
    expect((await open())?.state).toBe("open");

    await deletePerson(db, asha);
    expect(await open()).toBeNull();
    expect(await loadPreview(db, card)).toBeNull();
    expect(await getPerson(db, asha)).toBeNull();
    expect(await events.getCard(db, card)).toBeNull();
    expect([...await listPeople(db), ...await listPeople(db, true)].map((p) => p.id)).toEqual([ravi]);
    expect(await events.comingUp(db, "2027-01-01")).toHaveLength(0);
    expect((await events.countsByKind(db)).birthday).toBeUndefined();
    expect((await listDeleted(db)).map((p) => p.name)).toEqual(["Asha"]);
    await setPaused(db, asha, false);
    expect(await open()).toBeNull();

    // Editing the shared memory meanwhile must not untag them, and must reach their copy too.
    const [shown] = await events.listMemories(db);
    expect(shown).toMatchObject({ people: "Ravi", title: "Goa" });
    const seen = (await events.getCard(db, shown!.id))!;
    expect(seen.sharedWith).toBe(1);
    const { cardEdit } = await import("@/features/events/schema");
    expect(await events.updateCard(db, seen.id, cardEdit.parse({ title: "Goa trip", message: null, date: null, track: null, photoIds, personIds: [ravi] }), "2027-01-01")).toBe(seen.id);

    await restorePerson(db, asha);
    expect((await open())?.state).toBe("open");
    expect(await listNotes(db, asha)).toMatchObject([{ body: "Goats" }]);
    expect((await events.listMemories(db))[0]).toMatchObject({ people: "Asha, Ravi", title: "Goa trip" });
    expect(memory).toBeDefined();
    expect(await listDeleted(db)).toHaveLength(0);
  });
  it("remembers who was paused", async () => {
    const asha = await person("Asha");
    await setPaused(db, asha, true);
    // No one pauses and deletes within the same millisecond, but a test can, and the two times tell them apart.
    await db.query("update friends set archived_at = archived_at - interval '1 minute' where id = $1", [asha]);
    await deletePerson(db, asha);
    await restorePerson(db, asha);
    expect((await getPerson(db, asha))?.paused).toBe(true);
  });
  it("ends after 30 days", async () => {
    const [old, recent, kept] = [await person("Old"), await person("Recent"), await person("Kept")];
    await deletePerson(db, old);
    await deletePerson(db, recent);
    await db.query("update friends set deleted_at = now() - interval '31 days' where id = $1", [old]);
    expect(await clearDeleted(db)).toBe(1);
    expect((await db.query<{ id: string }>("select id from friends")).map((f) => f.id).sort()).toEqual([recent, kept].sort());
  });
});

describe("notes and search", () => {
  it("corrects a note without touching anyone else's", async () => {
    const [asha, ravi] = [await person("Asha"), await person("Ravi")];
    await addNote(db, asha, { kind: "memory", body: "Goa 2023", aiAllowed: false });
    const [note] = await listNotes(db, asha);
    await updateNote(db, ravi, note!.id, { kind: "joke", body: "Wrong person" });
    expect(await listNotes(db, asha)).toEqual([note]);
    await updateNote(db, asha, note!.id, { kind: "joke", body: "Goa 2024" });
    expect(await listNotes(db, asha)).toEqual([{ ...note, kind: "joke", body: "Goa 2024" }]);
  });
  it("finds people however they're typed", () => {
    const asha = { name: "Asha Rao", key: "WL-004", nickname: "Ash", phone: "+919876543210", instagram: "asha.r", email: null };
    for (const typed of ["", "rao", " ASHA ", "wl-004", "@asha.r", "98765 43210", "+91 98765"]) expect(matchesPerson(asha, typed), typed).toBe(true);
    for (const typed of ["ravi", "12345", "+"]) expect(matchesPerson(asha, typed), typed).toBe(false);
  });
});

describe("opened emails", () => {
  it("come once, for the first real opening only", async () => {
    const card = await birthday(await person("<b>Asha</b>"), await complete());
    await events.setStatus(db, card, "ready", at("2027-03-14", "00:01"));
    const { token } = (await events.getCard(db, card))!;
    expect(await recordOpened(db, token, at("2027-03-13", "20:00"))).toBeNull();
    expect(await recordOpened(db, token, at("2027-03-14", "09:00"))).toBe(card);
    expect(await recordOpened(db, token, at("2027-03-14", "09:05"))).toBeNull();
    const mail = openedEmail((await events.getCard(db, card))!, SITE, at("2027-03-14", "09:00"));
    expect(mail.subject).toBe("<b>Asha</b> opened their page");
    expect(mail.html).not.toContain("<b>");
    expect(mail.text).toContain("14 Mar 2027, 09:00");
    expect(mail.text).toContain(`${SITE}/admin/cards/${card}`);
    expect(mail.html + mail.text).not.toContain(token);
  });
});

describe("backups", () => {
  it("hold every table, and go back exactly, but only into an empty database", async () => {
    const asha = await person("Asha", { nickname: "Ash" });
    await addNote(db, asha, { kind: "avoid", body: "Exams", aiAllowed: true });
    const card = await birthday(asha, await complete());
    await events.setStatus(db, card, "ready");
    await events.setExpiry(db, card, "never");
    await events.createEvent(db, eventInput.parse({ kind: "festival", title: "Diwali", message: "Hi", personIds: [asha], date: { day: 29, month: 10, year: 2027 } }), "2027-01-01");
    await db.query("insert into reminders (card_id, days_before) values ($1, 1)", [card]);
    await db.query("insert into ai_drafts (card_id, tone, prompt_version, output) values ($1, 'warm', '1', 'Hi')", [card]);
    const file = JSON.parse(JSON.stringify(await makeBackup(db)));

    const saved = (await db.query<{ name: string }>("select tablename as name from pg_tables where schemaname = 'public'")).map((t) => t.name);
    expect(Object.keys(file.tables).sort()).toEqual(saved.sort());
    for (const name of saved) expect(file.tables[name].length, name).toBeGreaterThan(0);

    const empty = wrapPglite(await prepare(new PGlite(), await readSchema()));
    await restoreBackup(empty, file);
    expect((await makeBackup(empty)).tables).toEqual(file.tables);
    const highest = Math.max(...file.tables.friends.map((f: { person_no: number }) => f.person_no));
    const ravi = await addPerson(empty, personInput.parse({ name: "Ravi", phone: "9222222222" }));
    expect(Number((await getPerson(empty, ravi))!.key.slice(3))).toBe(highest + 1);
    await expect(restoreBackup(empty, file)).rejects.toThrow(/already has things/);
    await expect(restoreBackup(db, {} as never)).rejects.toThrow(/isn't a WithLove backup/);
  });
});

describe("setup checks", () => {
  it("name what's missing and never repeat a secret", async () => {
    const all = await checkSetup({});
    expect(all.every((c) => c.state === "off")).toBe(true);
    const checks = await checkSetup({ CRON_SECRET: "tiny-secret", SITE_URL: "https://example.test", DATABASE_URL: "postgres://me:hunter2@127.0.0.1:1/x" });
    expect(checks.find((c) => c.id === "schedule")).toMatchObject({ state: "problem" });
    expect(checks.find((c) => c.id === "database")).toMatchObject({ state: "problem" });
    expect(JSON.stringify(checks)).not.toMatch(/hunter2|tiny-secret/);
  });
});
