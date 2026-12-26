import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { loadPreview, loadPublicCard, publicPhotoPath, recordOpened } from "@/features/gift/load";
import * as events from "@/features/events/data";
import { cardEdit, eventInput } from "@/features/events/schema";
import { addPerson, listPeople, setArchived } from "@/features/people/data";
import { personInput } from "@/features/people/schema";
import { nextOccurrence, startOfDay, today } from "@/lib/dates";
import type { Db } from "@/lib/db";
import { prepare, wrapPglite } from "@/lib/db-local";

/** Runs in memory by default. Set TEST_DATABASE_URL to an EMPTY database to use a real Postgres server. */
let db: Db;
const TODAY = "2026-12-26";
const indiaNoon = (date: string) => new Date(`${date}T12:00:00+05:30`);

// Links close as time passes, so without this the tests would fail once their dates had gone by.
afterAll(() => vi.useRealTimers());
beforeAll(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: indiaNoon(TODAY) });
  const schema = await readFile("supabase/migrations/0001_init.sql", "utf8");
  if (process.env.TEST_DATABASE_URL) {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
    db = await (await import("@/lib/db")).database();
    await db.query(`create role anon; create role authenticated; ${schema}`);
  } else db = wrapPglite(await prepare(new PGlite(), schema));
});

const person = (name: string, tier = 1) => addPerson(db, personInput.parse({ name, phone: "9876543210", tier }));
const create = (input: object, now = TODAY) => events.createEvent(db, eventInput.parse(input), now);
const problem = (field: string) => expect.objectContaining({ field });
const editOf = (card: events.CardDetail, change: object) =>
  cardEdit.parse({
    title: card.title, partnerName: card.partnerName, message: card.content.message, photoIds: card.photoIds,
    date: card.month ? { month: card.month, day: card.day, year: card.startYear } : null, ...change,
  });

describe("one person, many events", () => {
  it("keeps every event on the person's timeline", async () => {
    const asha = await person("Asha");
    await create({ kind: "birthday", personIds: [asha], date: { month: 3, day: 14, year: 1999 } });
    await create({ kind: "letter", personIds: [asha], title: "One", message: "Hi" });
    await create({ kind: "letter", personIds: [asha], title: "Two", message: "Hi" });
    await create({ kind: "festival", personIds: [asha], title: "Holi", date: { month: 3, day: 22, year: 2027 } });
    const cards = await events.cardsForPerson(db, asha);
    expect(cards.map((c) => c.title).sort()).toEqual(["Birthday", "Holi", "One", "Two"]);
    expect(cards.find((c) => c.kind === "birthday")).toMatchObject({ occursOn: "2027-03-14", turning: 28, status: "unfinished" });
    expect((await listPeople(db)).find((p) => p.id === asha)?.events).toBe(4);
  });
  it("saves memories and anniversaries", async () => {
    const p = await person("Kinds");
    const photo = await events.addMedia(db, { path: "goa.webp", width: 10, height: 10 });
    const past = { month: 6, day: 5, year: 2025 };
    const [memory] = await create({ kind: "memory", personIds: [p], title: "Goa", happenedOn: past, photoIds: [photo] });
    const [anniversary] = await create({ kind: "anniversary", personIds: [p], partnerName: "Meera", date: { month: 2, day: 3, year: 2020 } });
    expect(await events.getCard(db, memory!)).toMatchObject({ occursOn: null, photoIds: [photo] });
    expect(await events.getCard(db, anniversary!)).toMatchObject({ occursOn: "2027-02-03", turning: 7, partnerName: "Meera" });
  });
  it("refuses a second birthday, and undoes the whole save", async () => {
    const ravi = await person("Ravi");
    await create({ kind: "birthday", personIds: [ravi], date: { month: 1, day: 1, year: null } });
    await expect(create({ kind: "birthday", personIds: [ravi], date: { month: 2, day: 2, year: null } })).rejects.toEqual(problem("personIds"));

    const before = (await listPeople(db)).length;
    const newPerson = { name: "Ghost", phone: "9876543210" };
    await expect(create({ kind: "festival", newPerson, title: "Old", date: { month: 1, day: 1, year: 2020 } })).rejects.toEqual(problem("date.year"));
    expect((await listPeople(db)).length).toBe(before);
  });
  it("gives each person at a festival their own link", async () => {
    const ids = await create({
      kind: "festival", personIds: [await person("P1"), await person("P2")], newPerson: { name: "P3", instagram: "p3" },
      title: "Sankranti", message: "Hello", date: { month: 1, day: 15, year: 2027 },
    });
    const cards = await Promise.all(ids.map((i) => events.getCard(db, i)));
    expect(new Set(cards.map((c) => c!.token)).size).toBe(3);
    expect(cards.every((c) => c!.sharedWith === 3 && c!.content.message === "Hello")).toBe(true);
  });
});

describe("editing", () => {
  it("saves photos in order and moves the date", async () => {
    const photos = await Promise.all([1, 2, 3].map((n) => events.addMedia(db, { path: `${n}.webp`, width: 10, height: 10 })));
    const [id] = await create({ kind: "birthday", personIds: [await person("Edit")], photoIds: photos, date: { month: 5, day: 1, year: null } });
    const reversed = [...photos].reverse();
    const card = (await events.getCard(db, id!))!;
    expect(card.photoIds).toEqual(photos);
    await events.updateCard(db, id!, editOf(card, { photoIds: reversed, message: "New", remindDaysBefore: [0], date: { month: 6, day: 2, year: 1998 } }), TODAY);
    expect(await events.getCard(db, id!)).toMatchObject({
      photoIds: reversed, occursOn: "2027-06-02", turning: 29, remindDaysBefore: [0], content: { message: "New" },
    });
  });
  it("won't let an edit empty a letter", async () => {
    const [id] = await create({ kind: "letter", personIds: [await person("Blank")], title: "L", message: "Hi" });
    await expect(events.updateCard(db, id!, editOf((await events.getCard(db, id!))!, { message: "" }), TODAY)).rejects.toEqual(problem("message"));
  });
  it("lets a dated letter lose its date, but not a birthday", async () => {
    const p = await person("Dates");
    const [letter] = await create({ kind: "letter", personIds: [p], title: "L", message: "Hi", date: { month: 2, day: 1, year: 2027 } });
    await events.updateCard(db, letter!, editOf((await events.getCard(db, letter!))!, { date: null }), TODAY);
    expect((await events.getCard(db, letter!))!.occursOn).toBeNull();
    const [birthday] = await create({ kind: "birthday", personIds: [p], date: { month: 2, day: 1, year: null } });
    await expect(events.updateCard(db, birthday!, editOf((await events.getCard(db, birthday!))!, { date: null }), TODAY)).rejects.toEqual(problem("date.day"));
    await expect(events.updateCard(db, birthday!, editOf((await events.getCard(db, birthday!))!, { date: { month: 6, day: 1, year: 2031 } }), TODAY)).rejects.toEqual(problem("date.year"));
  });
});

describe("links", () => {
  it("go from hidden, to locked, to open, to opened", async () => {
    const [id] = await create({ kind: "birthday", personIds: [await person("Link")], date: { month: 1, day: 10, year: 2000 } });
    const { token } = (await events.getCard(db, id!))!;
    const onTheDay = indiaNoon("2027-01-10");
    const status = async () => (await events.getCard(db, id!, onTheDay))!.status;

    expect(await loadPublicCard(db, token, onTheDay)).toBeNull();
    await events.setStatus(db, id!, "ready");
    expect(await loadPublicCard(db, token, indiaNoon("2027-01-09"))).toEqual({ state: "locked", name: "Link", opensOn: "2027-01-10" });
    await recordOpened(db, token, indiaNoon("2027-01-09"));
    expect(await status()).toBe("ready");
    // One minute past midnight in India is still the day before in UTC.
    expect(await loadPublicCard(db, token, new Date("2027-01-09T18:31:00Z"))).toMatchObject({ state: "open", card: { age: 27 } });

    await events.setStatus(db, id!, "forwarded");
    expect(await status()).toBe("forwarded");
    await recordOpened(db, token, onTheDay);
    expect(await status()).toBe("opened");
    expect(await loadPublicCard(db, "x".repeat(24), onTheDay)).toBeNull();
  });
  it("show their own photos and song, and only while the page is open", async () => {
    const photo = (path: string) => events.addMedia(db, { path, width: 40, height: 30 });
    const [first, second, other] = [await photo("first.webp"), await photo("second.webp"), await photo("other.webp")];
    const track = { id: 1, title: "T", artist: "A", artwork: "https://is1-ssl.mzstatic.com/a.jpg", preview: "https://audio-ssl.itunes.apple.com/a.m4a" };
    const [id] = await create({ kind: "birthday", personIds: [await person("Photos")], photoIds: [second, first], track, date: { month: 1, day: 10, year: null } });
    await create({ kind: "birthday", personIds: [await person("Else")], photoIds: [other], date: { month: 1, day: 10, year: null } });
    const { token } = (await events.getCard(db, id!))!;
    const [before, onTheDay] = [indiaNoon("2027-01-09"), indiaNoon("2027-01-10")];

    expect(await publicPhotoPath(db, token, first, onTheDay)).toBeNull();
    await events.setStatus(db, id!, "ready");
    expect(await publicPhotoPath(db, token, first, before)).toBeNull();
    expect(await publicPhotoPath(db, token, first, onTheDay)).toEqual({ path: "first.webp", closesAt: startOfDay("2027-01-11").getTime() });
    expect(await publicPhotoPath(db, token, other, onTheDay)).toBeNull();
    expect(await publicPhotoPath(db, token, "nonsense", onTheDay)).toBeNull();
    expect(await loadPublicCard(db, token, onTheDay)).toMatchObject({
      card: { track, photos: [{ src: `/c/${token}/photos/${second}`, width: 40, height: 30 }, { src: `/c/${token}/photos/${first}` }] },
    });
    expect((await loadPreview(db, id!))!.photos[0]!.src).toBe(`/admin/api/photos/${second}`);
  });
  it("carry the chosen birthday template, or just the cake", async () => {
    const date = { month: 1, day: 10, year: null };
    const [id] = await create({ kind: "birthday", personIds: [await person("Scene")], templateId: "carousel", date });
    const [plain] = await create({ kind: "birthday", personIds: [await person("Plain")], date });
    await events.setStatus(db, id!, "ready");
    const { token } = (await events.getCard(db, id!))!;
    expect(await loadPublicCard(db, token, indiaNoon("2027-01-10"))).toMatchObject({ card: { templateId: "carousel" } });
    expect(await loadPreview(db, plain!)).toMatchObject({ templateId: null });
  });
  it("open a letter any time if it has no date, and keep a dated one shut", async () => {
    const p = await person("Reader");
    const [id] = await create({ kind: "letter", personIds: [p], title: "For you", message: "Line one\n\nLine two", from: "Me" });
    const { token } = (await events.getCard(db, id!))!;
    expect(await loadPublicCard(db, token)).toBeNull();
    await events.setStatus(db, id!, "ready");
    expect(await loadPublicCard(db, token)).toEqual({
      state: "open",
      closesAt: indiaNoon("2026-12-27").getTime(),
      card: { kind: "letter", name: "Reader", title: "For you", message: "Line one\n\nLine two", from: "Me", photos: [], track: null },
    });
    await recordOpened(db, token);
    expect((await events.getCard(db, id!))!.status).toBe("opened");

    const [dated] = await create({ kind: "letter", personIds: [p], title: "Secret title", message: "Hi", date: { month: 1, day: 10, year: 2027 } });
    await events.setStatus(db, dated!, "ready");
    const link = (await events.getCard(db, dated!))!.token;
    // The countdown must not give the letter away.
    expect(await loadPublicCard(db, link, indiaNoon("2027-01-09"))).toEqual({ state: "locked", name: "Reader", opensOn: "2027-01-10" });
    expect(await loadPublicCard(db, link, indiaNoon("2027-01-10"))).toMatchObject({ state: "open" });
  });
  it("open a memory with its photos and the day it happened, which changes for everyone", async () => {
    const photo = await events.addMedia(db, { path: "trip.webp", width: 40, height: 30 });
    const [one, two] = await create({
      kind: "memory", personIds: [await person("M1"), await person("M2")], title: "Goa", message: "Again soon",
      happenedOn: { month: 7, day: 14, year: 2025 }, photoIds: [photo],
    });
    await events.setStatus(db, one!, "ready");
    const first = (await events.getCard(db, one!))!;
    expect(await loadPublicCard(db, first.token)).toEqual({
      state: "open",
      closesAt: indiaNoon("2026-12-27").getTime(),
      card: {
        kind: "memory", name: "M1", title: "Goa", happenedOn: "2025-07-14", message: "Again soon", from: null, track: null,
        photos: [{ src: `/c/${first.token}/photos/${photo}`, width: 40, height: 30 }],
      },
    });

    await events.updateCard(db, one!, editOf(first, { message: "Only M1", happenedOn: { month: 7, day: 15, year: 2025 } }), TODAY);
    expect(await loadPreview(db, one!)).toMatchObject({ happenedOn: "2025-07-15", message: "Only M1" });
    expect(await loadPreview(db, two!)).toMatchObject({ happenedOn: "2025-07-15", message: "Again soon" });
    await events.updateCard(db, one!, editOf(first, { happenedOn: null }), TODAY);
    expect(await loadPreview(db, two!)).toMatchObject({ happenedOn: null });
  });
  it("open festivals, anniversaries and other occasions on their day", async () => {
    const p = await person("Party");
    const open = async (input: object, day: string) => {
      const [id] = await create({ personIds: [p], ...input });
      await events.setStatus(db, id!, "ready");
      const { token } = (await events.getCard(db, id!))!;
      expect(await loadPublicCard(db, token, new Date(indiaNoon(day).getTime() - 86_400_000))).toEqual({ state: "locked", name: "Party", opensOn: day });
      return (await loadPublicCard(db, token, indiaNoon(day))) as { card: object };
    };
    const [festival, anniversary, other] = [
      await open({ kind: "festival", title: "New Year", message: "Cheers", date: { month: 1, day: 1, year: 2027 } }, "2027-01-01"),
      await open({ kind: "anniversary", partnerName: "Meera", date: { month: 2, day: 3, year: 2020 } }, "2027-02-03"),
      await open({ kind: "other", title: "Farewell", repeatsYearly: false, templateId: "balloon-sky", date: { month: 5, day: 2, year: 2027 } }, "2027-05-02"),
    ];
    expect(festival.card).toMatchObject({ kind: "scene", heading: "Happy New Year, Party", spell: "2027", message: "Cheers", templateId: "midnight-fireworks" });
    expect(anniversary.card).toMatchObject({ kind: "scene", heading: "Happy 7th anniversary, Party & Meera", templateId: "golden-rings" });
    expect(other.card).toMatchObject({ kind: "scene", heading: "Farewell", notes: [{ text: "For Party" }], templateId: "balloon-sky" });
  });
  it("open a memory in a 3D scene when one was chosen", async () => {
    const photo = await events.addMedia(db, { path: "beach.webp", width: 40, height: 30 });
    const [id] = await create({ kind: "memory", personIds: [await person("Beach")], title: "Goa", templateId: "carousel", photoIds: [photo] });
    expect(await loadPreview(db, id!)).toMatchObject({ kind: "scene", heading: "Goa", templateId: "carousel", photos: [{ width: 40 }] });
  });
});

describe("the 24-hour window", () => {
  const DAY = 86_400_000;
  const at = (time: string) => new Date(`${time}+05:30`);
  const dated = { date: { month: 1, day: 10, year: 2027 } };
  const make = async (input: object, readyAt?: Date) => {
    const [id] = await create({ personIds: [await person("Window")], ...input });
    await events.setStatus(db, id!, "ready", readyAt);
    const { token } = (await events.getCard(db, id!))!;
    return { id: id!, token, state: async (when: Date) => (await loadPublicCard(db, token, when))?.state, status: async (when: Date) => (await events.getCard(db, id!, when))!.status };
  };

  it("runs from midnight to 11:59 PM in India for every category", async () => {
    const photoId = await events.addMedia(db, { path: "all.webp", width: 40, height: 30 });
    for (const input of [
      { kind: "birthday", date: { ...dated.date, year: 2000 } }, { kind: "anniversary", date: { ...dated.date, year: 2020 } },
      { kind: "festival", title: "Pongal", ...dated }, { kind: "other", title: "Farewell", repeatsYearly: false, ...dated },
      { kind: "letter", title: "Hi", message: "Secret", ...dated }, { kind: "memory", title: "Goa", photoIds: [photoId], ...dated },
    ]) {
      const page = await make(input);
      const states = [];
      for (const time of ["2027-01-09T23:59:59", "2027-01-10T00:00:00", "2027-01-10T23:59:59", "2027-01-11T00:00:00"]) states.push(await page.state(at(time)));
      expect([input.kind, ...states]).toEqual([input.kind, "locked", "open", "open", "expired"]);
      expect(await page.status(at("2027-01-11T00:00:00"))).toBe("expired");
    }
  });
  it("gives nothing away once closed, keeps everything, and no longer counts as opened", async () => {
    const photoId = await events.addMedia(db, { path: "kept.webp", width: 40, height: 30 });
    const page = await make({ kind: "letter", title: "Hi", message: "Secret", photoIds: [photoId], ...dated });
    const after = at("2027-01-11T09:00:00");
    expect(await loadPublicCard(db, page.token, after)).toEqual({ state: "expired" });
    expect(await publicPhotoPath(db, page.token, photoId, after)).toBeNull();
    await recordOpened(db, page.token, after);
    expect(await events.getCard(db, page.id, after)).toMatchObject({ firstOpenedAt: null, photoIds: [photoId], content: { message: "Secret" } });
    expect(await loadPreview(db, page.id)).toMatchObject({ message: "Secret" });
  });
  it("still ends with the day when the date lock is off", async () => {
    const page = await make({ kind: "festival", title: "Early", lockedUntilDate: false, ...dated });
    expect([await page.state(indiaNoon("2027-01-08")), await page.state(indiaNoon("2027-01-10")), await page.state(at("2027-01-11T00:00:00"))]).toEqual(["open", "open", "expired"]);
  });
  it("lasts 24 hours from being marked ready when there is no day to wait for", async () => {
    const start = indiaNoon("2026-12-28");
    const letter = await make({ kind: "letter", title: "Any time", message: "Hi" }, start);
    await events.setStatus(db, letter.id, "forwarded", new Date(start.getTime() + DAY / 2));
    expect([await letter.state(new Date(start.getTime() + DAY - 1)), await letter.state(new Date(start.getTime() + DAY))]).toEqual(["open", "expired"]);
    const late = indiaNoon("2027-01-20");
    const missed = await make({ kind: "festival", title: "Late", ...dated }, late);
    expect([await missed.state(late), await missed.state(new Date(late.getTime() + DAY))]).toEqual(["open", "expired"]);
  });
  it("can be reopened for 24 hours, or kept open for good", async () => {
    const page = await make({ kind: "festival", title: "Missed", ...dated });
    const later = indiaNoon("2027-02-01");
    expect(await page.state(later)).toBe("expired");
    await events.setExpiry(db, page.id, "reopen", later);
    expect([await page.state(later), await page.status(later), await page.state(new Date(later.getTime() + DAY))]).toEqual(["open", "ready", "expired"]);
    await events.setExpiry(db, page.id, "never", later);
    expect(await loadPublicCard(db, page.token, indiaNoon("2036-01-01"))).toMatchObject({ state: "open", closesAt: null });
    await events.setExpiry(db, page.id, "usual", later);
    expect(await page.state(new Date(later.getTime() + DAY))).toBe("expired");
  });
  it("doesn't open an unfinished page, or let 'never' skip the countdown", async () => {
    const [draft] = await create({ kind: "festival", personIds: [await person("Draft")], title: "Draft", ...dated });
    await expect(events.setExpiry(db, draft!, "reopen")).rejects.toEqual(problem("form"));
    const page = await make({ kind: "festival", title: "Forever", ...dated });
    await events.setExpiry(db, page.id, "never");
    expect(await page.state(indiaNoon("2027-01-09"))).toBe("locked");
  });
  it("moves with the date", async () => {
    const page = await make({ kind: "festival", title: "Moved", ...dated });
    await events.updateCard(db, page.id, editOf((await events.getCard(db, page.id))!, { date: { month: 1, day: 15, year: 2027 } }), TODAY);
    expect([await page.state(indiaNoon("2027-01-15")), await page.state(at("2027-01-16T00:00:00"))]).toEqual(["open", "expired"]);
  });
});

describe("home screen", () => {
  it("lists events in date order and hides archived people", async () => {
    const near = await person("Near");
    const gone = await person("Gone");
    for (const p of [near, gone]) await create({ kind: "other", personIds: [p], title: "Soon", repeatsYearly: false, date: { month: 12, day: 27, year: 2026 } });
    await setArchived(db, gone, true);
    const cards = await events.comingUp(db, TODAY, 100);
    expect(cards[0]!.personName).toBe("Near");
    expect(cards.map((c) => c.personName)).not.toContain("Gone");
    expect(cards.map((c) => c.occursOn)).toEqual(cards.map((c) => c.occursOn).sort());
  });
  it("saves a birthday's extra steps, shows them on the page, and lets them be edited", async () => {
    const steps = { loves: ["Your laugh"], story: ["We met."], wishes: ["More trips"], places: [{ name: "Goa", note: null }], keep: { title: "Dinner", date: { day: 16, month: 1, year: 2027 } } };
    const [id] = await create({ kind: "birthday", personIds: [await person("Steps")], steps, date: { month: 5, day: 5, year: 2000 } });
    const card = (await events.getCard(db, id!))!;
    expect(card.content.steps).toEqual(steps);
    expect(await loadPreview(db, id!)).toMatchObject({ loves: ["Your laugh"], story: ["We met."], places: steps.places, keep: { title: "Dinner", year: 2027, month: 1, day: 16 } });
    await events.updateCard(db, id!, editOf(card, { steps: { ...steps, places: [], keep: null } }), TODAY);
    expect(await loadPreview(db, id!)).toMatchObject({ places: [], keep: { title: "Your birthday", month: 5, day: 5 } });
  });
  it("prepares one unfinished page for next year, once", async () => {
    const p = await person("Yearly");
    await create({ kind: "birthday", personIds: [p], qualities: ["kind"], message: "2026!", date: { month: 12, day: 26, year: 2000 } });
    await events.prepareNextYear(db, TODAY);
    expect(await events.cardsForPerson(db, p)).toHaveLength(1);
    await Promise.all([events.prepareNextYear(db, "2026-12-27"), events.prepareNextYear(db, "2026-12-27")]);
    const [next, ...rest] = await events.cardsForPerson(db, p);
    expect(rest).toHaveLength(1);
    expect(next).toMatchObject({ occursOn: "2027-12-26", turning: 27, status: "unfinished" });
    expect((await events.getCard(db, next!.id))!.content).toEqual({ from: null, qualities: ["kind"] });
  });
  it("deletes an event with all its pages", async () => {
    const p = await person("Delete");
    const [id] = await create({ kind: "birthday", personIds: [p], date: { month: 8, day: 8, year: null } });
    await events.deleteEvent(db, (await events.getCard(db, id!))!.eventId);
    expect(await events.cardsForPerson(db, p)).toEqual([]);
  });
});

describe("dates", () => {
  it("handles 29 February and the turn of the year", () => {
    expect(nextOccurrence(2, 29, "2026-12-26")).toBe("2027-02-28");
    expect(nextOccurrence(2, 29, "2027-03-01")).toBe("2028-02-29");
    expect(nextOccurrence(12, 26, "2026-12-26")).toBe("2026-12-26");
    expect(today(new Date("2026-12-31T18:30:00Z"))).toBe("2027-01-01");
  });
});
