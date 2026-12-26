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
    `insert into cards (event_id, event_kind, friend_id, year, template_id, token, status)
     values ($1, $2, $3, $4, $5, $6, $7)`,
    [event, extra.kind, friend, year, template, token(), extra.status],
  );

beforeAll(async () => {
  await db.exec("create role anon; create role authenticated;");
  await db.exec(await readFile("supabase/migrations/0001_init.sql", "utf8"));
  friend = await id("insert into friends (name) values ('Test Friend')");
  birthday = await id(
    "insert into events (kind, title, month, day, repeats_yearly, friend_id) values ('birthday', 'B', 2, 29, true, $1)",
    [friend],
  );
});

describe("events", () => {
  it("allows one birthday per friend", async () => {
    await expect(
      id("insert into events (kind, title, month, day, repeats_yearly, friend_id) values ('birthday', 'B', 3, 1, true, $1)", [friend]),
    ).rejects.toThrow(/one_birthday_per_friend/);
  });
  it("requires the fields of the chosen kind", async () => {
    await expect(
      id("insert into events (kind, title, month, day, repeats_yearly) values ('birthday', 'B', 3, 1, true)"),
    ).rejects.toThrow(/events_fields_match_kind/);
    await expect(
      id("insert into events (kind, function_type, title, month, day, repeats_yearly) values ('function', 'festival', 'Holi', 3, 1, false)"),
    ).rejects.toThrow(/events_fields_match_kind/);
  });
  it("rejects dates that don't exist", async () => {
    await expect(
      id("insert into events (kind, function_type, title, month, day, year, repeats_yearly) values ('function', 'other', 'X', 2, 29, 2027, false)"),
    ).rejects.toThrow(/events_real_date/);
  });
  it("accepts an anniversary", async () => {
    await id(
      "insert into events (kind, title, month, day, year, repeats_yearly, friend_id, partner_name) values ('anniversary', 'A', 5, 9, 2020, true, $1, 'Asha')",
      [friend],
    );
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
      card(birthday, 2029, "balloon-sky", { kind: "function", status: "draft" }),
    ).rejects.toThrow(/foreign key/);
  });
  it("needs a template before it is ready", async () => {
    await expect(
      card(birthday, 2030, null, { kind: "birthday", status: "ready" }),
    ).rejects.toThrow(/cards_template_before_ready/);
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
