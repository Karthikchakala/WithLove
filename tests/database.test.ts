import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

/** Runs the real migration in an in-memory Postgres and checks the rules it promises. */
const db = new PGlite();
const token = () => crypto.randomUUID();
const id = async (sql: string, values: unknown[] = []) =>
  (await db.query<{ id: string }>(`${sql} returning id`, values)).rows[0]!.id;

let friend: string;
let birthday: string;

const card = (event: string, year: number, template: string | null, extra = { kind: "birthday", status: "draft" }) =>
  id(
    `insert into cards (event_id, event_kind, friend_id, year, occurs_on, template_id, token, status)
     values ($1, $2, $3, $4::int, make_date($4::int, 2, 28), $5, $6, $7)`,
    [event, extra.kind, friend, year, template, token(), extra.status],
  );

type Event = Partial<Record<"month" | "day" | "year" | "friend_id" | "partner_name" | "repeats_yearly" | "remind_days_before", unknown>>;
const event = (kind: string, fields: Event) => {
  const row = { kind, title: "T", repeats_yearly: false, ...fields };
  const names = Object.keys(row);
  return id(`insert into events (${names}) values (${names.map((_, i) => `$${i + 1}`)})`, Object.values(row));
};

beforeAll(async () => {
  await db.exec("create role anon; create role authenticated;");
  await db.exec(await readFile("supabase/migrations/0001_init.sql", "utf8"));
  friend = await id("insert into friends (name) values ('Test Friend')");
  birthday = await event("birthday", { month: 2, day: 29, repeats_yearly: true, friend_id: friend });
});

describe("events", () => {
  it("accepts all seven kinds", async () => {
    await event("letter", { friend_id: friend });
    await event("memory", {});
    await event("special_day", { friend_id: friend, month: 6, day: 1, repeats_yearly: true });
    await event("festival", { month: 10, day: 29, year: 2027 });
    await event("anniversary", { friend_id: friend, month: 5, day: 9, year: 2020, repeats_yearly: true, partner_name: "Asha" });
    await event("other", { month: 7, day: 4, year: 2027 });
  });
  it("allows one birthday per friend", async () => {
    await expect(event("birthday", { month: 3, day: 1, repeats_yearly: true, friend_id: friend })).rejects.toThrow(/one_birthday_per_friend/);
  });
  it.each<[string, string, Event, RegExp]>([
    ["a birthday without a person", "birthday", { month: 3, day: 1, repeats_yearly: true }, /events_fields_match_kind/],
    ["a festival that repeats on a fixed date", "festival", { month: 3, day: 1, repeats_yearly: true }, /events_fields_match_kind/],
    ["a partner on a memory", "memory", { partner_name: "Asha" }, /events_fields_match_kind/],
    ["a festival without a year", "festival", { month: 3, day: 1 }, /events_date_present/],
    ["a festival without a date", "festival", {}, /events_date_present/],
    ["a month without a day", "memory", { month: 3, year: 2027 }, /events_real_date/],
    ["29 February in a normal year", "other", { month: 2, day: 29, year: 2027 }, /events_real_date/],
    ["an odd reminder", "memory", { remind_days_before: [5] }, /remind_days_before/],
  ])("rejects %s", async (_, kind, fields, error) => {
    await expect(event(kind, fields)).rejects.toThrow(error);
  });
});

describe("cards", () => {
  it("never repeats a birthday template for the same friend", async () => {
    await card(birthday, 2027, "balloon-sky");
    await expect(card(birthday, 2028, "balloon-sky")).rejects.toThrow(/birthday_template_never_repeats/);
    await card(birthday, 2028, "carousel");
  });
  it("allows one card per person per year", async () => {
    await expect(card(birthday, 2027, "snow-globe")).rejects.toThrow(/one_card_per_person/);
  });
  it("can't mislabel the event kind to dodge the rule", async () => {
    await expect(
      card(birthday, 2029, "balloon-sky", { kind: "festival", status: "draft" }),
    ).rejects.toThrow(/foreign key/);
  });
  it("needs a template before it is ready", async () => {
    await expect(
      card(birthday, 2030, null, { kind: "birthday", status: "ready" }),
    ).rejects.toThrow(/cards_template_before_ready/);
  });
});

describe("reminders", () => {
  it("can't be recorded twice for the same card and day", async () => {
    const cardId = await card(birthday, 2031, "tiny-planet");
    const remind = () => db.query("insert into reminders (card_id, days_before) values ($1, 1)", [cardId]);
    await remind();
    await expect(remind()).rejects.toThrow(/duplicate key/);
  });
});

describe("recipient page query", () => {
  it("relies on foreign key names that exist", async () => {
    const { rows } = await db.query<{ conname: string }>(
      "select conname from pg_constraint where conrelid = 'cards'::regclass and contype = 'f'",
    );
    expect(rows.map((r) => r.conname).sort()).toEqual(["cards_event_id_event_kind_fkey", "cards_friend_id_fkey"]);
  });
});

describe("access", () => {
  it("has RLS on every table and nothing granted to browsers", async () => {
    const open = await db.query("select tablename from pg_tables where schemaname = 'public' and not rowsecurity");
    expect(open.rows).toEqual([]);
    await db.exec("set role anon");
    await expect(db.query("select * from friends")).rejects.toThrow(/permission denied/);
    await db.exec("reset role");
  });
});
