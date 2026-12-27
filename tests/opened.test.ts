import { PGlite } from "@electric-sql/pglite";
import { beforeEach, expect, it, vi } from "vitest";
import { markOpened } from "@/app/c/actions";
import * as events from "@/features/events/data";
import { eventInput } from "@/features/events/schema";
import { addPerson } from "@/features/people/data";
import { personInput } from "@/features/people/schema";
import { prepare, readSchema, wrapPglite } from "@/lib/db-local";

const mail = vi.hoisted(() => ({ emailOwner: vi.fn(), mailIsSetUp: vi.fn(() => true) }));
const later = vi.hoisted(() => [] as (() => Promise<void>)[]);
const db = wrapPglite(await prepare(new PGlite(), await readSchema()));
vi.mock("@/lib/mail", () => mail);
vi.mock("@/lib/db", () => ({ database: async () => db }));
vi.mock("next/server", () => ({ after: (run: () => Promise<void>) => later.push(run) }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "localhost:3000" }) }));

let phones = 9_000_000_000;
async function readyLetter() {
  const asha = await addPerson(db, personInput.parse({ name: `Asha ${++phones}`, phone: String(phones) }));
  const [id] = await events.createEvent(db, eventInput.parse({ kind: "letter", title: "Hi", message: "Hi", personIds: [asha] }), "2027-01-01");
  await events.setStatus(db, id!, "ready");
  return { id: id!, token: (await events.getCard(db, id!))!.token };
}
const finish = async () => { for (const run of later.splice(0)) await run(); };
beforeEach(() => { later.length = 0; mail.emailOwner.mockReset(); mail.mailIsSetUp.mockReturnValue(true); });

it("emails the owner once, after the friend's page has its answer", async () => {
  const { id, token } = await readyLetter();
  await markOpened(token);
  expect(mail.emailOwner).not.toHaveBeenCalled();
  await markOpened(token);
  await finish();
  expect(mail.emailOwner).toHaveBeenCalledTimes(1);
  expect(mail.emailOwner.mock.calls[0]![0].text).toContain(`/admin/cards/${id}`);
});
it("still counts as opened when email fails or isn't set up", async () => {
  const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
  mail.emailOwner.mockRejectedValue(new Error("offline"));
  const first = await readyLetter();
  await markOpened(first.token);
  await expect(finish()).resolves.toBeUndefined();
  mail.mailIsSetUp.mockReturnValue(false);
  const second = await readyLetter();
  await markOpened(second.token);
  expect(later).toHaveLength(0);
  for (const { id } of [first, second]) expect((await events.getCard(db, id))?.status).toBe("opened");
  quiet.mockRestore();
});
it("ignores made-up links", async () => {
  await markOpened("x".repeat(24));
  await markOpened({} as never);
  expect(later).toHaveLength(0);
});
