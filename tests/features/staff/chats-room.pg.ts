import { afterAll, beforeAll, beforeEach, expect, it } from "bun:test";
import type { ChatsView, StaffChatView } from "../../../src/features/staff/staff.browser.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { PUT } from "../../../src/routes/api/staff/chats/[chat=id]/+server.ts";
import { load as list } from "../../../src/routes/staff/help/+page.server.ts";
import { load as read } from "../../../src/routes/staff/help/[chat=id]/+page.server.ts";
import { atWork } from "../../support/press.ts";
import { createCaptureTexter } from "../accounts/capture-texter.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// The Help room: who has which chat, and what each press does to it for the person who asked.
let database: TestDatabase, texter: ReturnType<typeof createCaptureTexter>, made = 0;
const db = () => database.prisma, handle = databasePerRequest(() => database.prisma, () => {}), origin = "https://ruken.test", MINUTE = 60_000;
const team = { hal: "help", hope: "help", mo: "money" } as const;
type Staff = keyof typeof team;
const staff = {} as Record<Staff, Awaited<ReturnType<typeof atWork>>>;
beforeAll(async () => {
  database = await startTestDatabase();
  for (const id of Object.keys(team) as Staff[]) {
    await db().user.create({ data: { id, name: `${id} Lastname`, email: id + "@test.ruken.invalid" } });
    staff[id] = await atWork(db(), id, team[id]);
  }
}, 60_000);
afterAll(async () => { await database?.stop(); });
beforeEach(async () => { texter = createCaptureTexter(); await db().rukenChat.deleteMany(); });

async function at(route: unknown, who: Staff, params: Record<string, string> = {}, { body, show, production = false }: { body?: object; show?: string; production?: boolean } = {}): Promise<Response> {
  const url = new URL(origin + (show ? "?show=" + show : ""));
  const request = new Request(url, { method: body ? "PUT" : "GET", headers: { origin, "content-type": "application/json", "Idempotency-Key": crypto.randomUUID() }, ...body && { body: JSON.stringify(body) } });
  const locals = { viewer: { userId: who, ageBand: "adult" }, staff: staff[who], root: { texter, auth: { production }, play: { siteOrigin: origin }, staff: {} } };
  return handle({ event: {} as never, resolve: async () => {
    try {
      const said = await (route as (event: object) => Promise<unknown>)({ request, url, params, locals, setHeaders() {} });
      return said instanceof Response ? said : Response.json((said as { view: unknown }).view);
    } catch (cause) {
      const { status } = cause as { status?: number };
      if (!status) throw cause;
      return new Response(null, { status });
    }
  } });
}
/** A chat that has waited this many minutes, of somebody new or of `userId`. */
async function chat(words: string, waited = 1, { userId, more = {} }: { userId?: string; more?: object } = {}) {
  const at = new Date(Date.now() - waited * MINUTE);
  userId ??= (await db().user.create({ data: { name: "Mia Fern", email: `room-${++made}@test.ruken.invalid`, phoneNumber: `+1212555${1000 + made}`, phoneNumberVerified: true, adultOn: new Date("2000-01-01") } })).id;
  const { id } = await db().rukenChat.create({ data: { userId, state: "waiting", why: "asked", waitsAt: at, madeAt: at, lastAt: at, messages: { create: { writer: "member", words, madeAt: at } }, ...more } });
  return { id, userId };
}
const room = async (who: Staff, show?: string) => await (await at(list, who, {}, { show })).json() as ChatsView;
const page = async (who: Staff, id: string) => await (await at(read, who, { chat: id })).json() as StaffChatView;
const press = async (who: Staff, id: string, body: object, seen?: string) => at(PUT, who, { chat: id }, { body: { ...body, seen: seen ?? (await db().rukenChatMessage.findFirstOrThrow({ where: { chatId: id }, orderBy: { madeAt: "desc" } })).id } });
const lines = async (subjectId: string) => (await db().staffRecord.findMany({ where: { subjectId }, orderBy: { at: "asc" } })).map(({ action, actorId }) => [action, actorId]);

it("lists who waits longest first, and moves a chat to whoever takes it", async () => {
  const newer = await chat("Where is my game?", 5), older = await chat("I can't sign in", 60);
  await chat("Only the helper saw this", 2, { more: { state: "helper", why: null, waitsAt: null } });
  expect(await room("hal")).toMatchObject({ list: "nobody", counts: { nobody: 2, mine: 0 }, rows: [{ id: older.id, says: "I can't sign in", taker: null, state: "waiting" }, { id: newer.id }] });
  expect((await press("hal", older.id, { do: "take" })).status).toBe(200);
  expect(await room("hal", "mine")).toMatchObject({ counts: { nobody: 1, mine: 1 }, rows: [{ id: older.id, taker: "you" }] });
  expect((await room("hope")).rows.map(({ id }) => id)).toEqual([newer.id]);
  expect(await page("hope", older.id)).toMatchObject({ taker: { name: "hal" }, next: newer.id });
  expect(await lines(older.userId)).toEqual([["chat.take", "hal"]]);
});

it("answers with a person's first name, texts whoever asked for that once, and keeps what they wrote out of the record", async () => {
  const { id, userId } = await chat("Where is my game?");
  await db().textChoice.create({ data: { userId, kind: "answer", yes: true, by: "settings", words: "shown", zone: "America/New_York", at: new Date(Date.now() - MINUTE) } });
  const answered = await press("hal", id, { do: "answer", words: "It went live this morning." });
  expect(answered.status).toBe(200);
  expect(await answered.json()).toMatchObject({ state: "answered", taker: "you", messages: [{ from: "member", name: "Mia Fern" }, { from: "person", name: "hal", words: "It went live this morning." }] });
  expect(texter.sent.map(({ body }) => body)).toEqual(["Ruken: A person at Ruken answered you. ruken.test/inbox Reply STOP to stop."]);
  expect(JSON.stringify(await db().staffRecord.findMany({ where: { subjectId: userId } }))).not.toContain("this morning");
  expect((await room("hal", "answered")).rows).toMatchObject([{ id, state: "answered" }]);
});

it("refuses an answer to a chat with newer words in it, and shows them", async () => {
  const { id } = await chat("Where is my game?", 5), old = (await page("hal", id)).messages[0]!.id;
  await db().rukenChatMessage.create({ data: { chatId: id, writer: "member", words: "Never mind", madeAt: new Date() } });
  for (const what of [{ do: "answer", words: "Here" }, { do: "close" }]) {
    const refused = await press("hal", id, what, old);
    expect(refused.status).toBe(409);
    expect(await refused.json()).toMatchObject({ says: expect.any(String), now: { messages: [{}, { words: "Never mind" }] } });
  }
  expect(await db().rukenChatMessage.count({ where: { chatId: id, writer: "person" } })).toBe(0);
});

it("hands a chat to Money only", async () => {
  const { id, userId } = await chat("Where is my payout?");
  expect((await page("hal", id)).money).toEqual([{ id: "mo", name: "mo" }]);
  expect((await press("hal", id, { do: "hand", to: "hope" })).status).toBe(409);
  expect((await press("hal", id, { do: "hand", to: "mo" })).status).toBe(200);
  expect((await room("mo", "mine")).rows).toMatchObject([{ id, taker: "you" }]);
  expect(await lines(userId)).toEqual([["chat.hand", "hal"]]);
});

it("leaves someone's own chat to somebody else", async () => {
  const { id } = await chat("My own question", 1, { userId: "hal" });
  expect(await page("hal", id)).toMatchObject({ own: true });
  expect((await press("hal", id, { do: "answer", words: "Fine" })).status).toBe(409);
  expect((await press("hope", id, { do: "answer", words: "Fine" })).status).toBe(200);
});

it("closes and opens again, but not beside another open chat of theirs", async () => {
  const { id, userId } = await chat("Spam", 5);
  expect((await press("hal", id, { do: "close" })).status).toBe(200);
  expect(await page("hal", id)).toMatchObject({ state: "closed" });
  const { id: next } = await chat("A real one", 1, { userId });
  expect((await press("hal", id, { do: "open" })).status).toBe(409);
  expect((await press("hal", next, { do: "close" })).status).toBe(200);
  expect((await press("hal", id, { do: "open" })).status).toBe(200);
  expect(await db().rukenChat.findUnique({ where: { id } })).toMatchObject({ state: "waiting", closedById: null, doneAt: null });
});

it("gives a chat back to nobody once whoever had it is off staff", async () => {
  const { id } = await chat("Where is my game?");
  await press("hope", id, { do: "take" });
  await db().staffMember.update({ where: { userId: "hope" }, data: { pausedAt: new Date() } });
  expect((await room("hal")).rows).toMatchObject([{ id, taker: null }]);
  await db().staffMember.update({ where: { userId: "hope" }, data: { pausedAt: null } });
});

it("shows nobody a chat that only the helper answered, and has no address in production while it is shut", async () => {
  const { id } = await chat("Private", 1, { more: { state: "helper", why: null, waitsAt: null } }), { id: waits } = await chat("Hello?");
  expect((await at(read, "hal", { chat: id })).status).toBe(404);
  expect((await press("hal", id, { do: "take" })).status).toBe(404);
  for (const route of [list, read]) expect((await at(route, "hal", { chat: waits }, { production: true })).status).toBe(404);
  expect((await at(PUT, "hal", { chat: waits }, { production: true, body: { do: "take", seen: "x" } })).status).toBe(404);
});
