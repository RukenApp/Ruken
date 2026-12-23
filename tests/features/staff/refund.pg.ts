import { afterAll, beforeAll, beforeEach, expect, it } from "bun:test";
import type { AccountView, DeskView, RefundView } from "../../../src/features/staff/staff.browser.ts";
import { rolesOf } from "../../../src/features/staff/jobs.ts";
import { createOffDecisions } from "../../../src/lib/server/ai-decisions.ts";
import { createOffWriter } from "../../../src/lib/server/ai-writer.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { atWork } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// The refund rule through its own route, on the real database and the fake payments.
const origin = "https://example.test", kai = "k".repeat(24), noor = "n".repeat(24), theo = "t".repeat(24);
type Staff = Awaited<ReturnType<typeof atWork>>;
let database: TestDatabase, db: TestDatabase["prisma"], made = 0;

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  for (const [id, name] of [[kai, "Kai"], [noor, "Noor"], [theo, "Theo"]] as const)
    await db.user.create({ data: { id, name, email: name + "@example.test", staffAssignments: { create: rolesOf("lead").map(role => ({ role })) } } });
}, 60_000);
beforeEach(async () => {
  await db.rateLimit.deleteMany();
  await db.staffAsk.deleteMany();
  await db.staffMember.deleteMany();
});
afterAll(async () => { await database?.stop(); });

const member = async (more: object = {}) => {
  const id = "member" + String(++made).padStart(18, "0");
  await db.user.create({ data: { id, name: "Dana", email: id + "@example.test", ...more } });
  return id;
};
const order = (id: string, over: object = {}) => ({ payment: "pay-2-" + id, reason: "twice", step: "refund", ...over });
const second = (id: string, over: object = {}) => order(id, { payment: "pay-1-" + id, step: "ask", ...over });
const event = (staff: Staff, id: string, production: boolean, request?: Request) => ({ request, url: new URL(origin), params: { id }, locals: {
  root: { auth: { baseURL: origin, secret: "test", production }, ai: { decisions: createOffDecisions(), writer: createOffWriter() } }, viewer: { userId: staff.userId, name: "Kai" }, staff } }) as never;
async function press(staff: Staff, id: string, body: object, { key = crypto.randomUUID() as string, from = origin, production = false } = {}) {
  const { POST } = await import("../../../src/routes/api/staff/accounts/[id=id]/refund/+server.ts");
  const request = new Request(origin, { method: "POST", body: JSON.stringify(body), headers: { origin: from, "content-type": "application/json", "Idempotency-Key": key } });
  const response = await databasePerRequest(() => db, () => {})({ event: {} as never, resolve: async () => POST(event(staff, id, production, request)) });
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  const raw = await response.text();
  return { status: response.status, raw, said: (raw ? JSON.parse(raw) : null) as RefundView & { says?: string } };
}
async function open(staff: Staff, id: string, production = false) {
  const { load } = await import("../../../src/routes/staff/accounts/[id=id]/+page.server.ts");
  const response = await databasePerRequest(() => db, () => {})({ event: {} as never, resolve: async () => Response.json(await load(event(staff, id, production))) });
  return (await response.json() as { view: AccountView }).view.refund;
}
/** Answers an ask. What comes back is about the member's payments. */
async function answer(staff: Staff, id: string, body: object, production = false) {
  const { PUT } = await import("../../../src/routes/api/staff/asks/[id=id]/+server.ts");
  const request = new Request(origin, { method: "PUT", body: JSON.stringify(body), headers: { origin, "content-type": "application/json" } });
  const response = await databasePerRequest(() => db, () => {})({ event: {} as never, resolve: async () => PUT(event(staff, id, production, request)) });
  const raw = await response.text(), said = (raw ? JSON.parse(raw) : {}) as { refund?: RefundView; standing?: object | null; says?: string };
  return { status: response.status, raw, ...said };
}
/** The asks on someone's Desk. */
async function desk(staff: Staff) {
  const { load } = await import("../../../src/routes/staff/desk/+page.server.ts");
  const response = await databasePerRequest(() => db, () => {})({ event: {} as never, resolve: async () => Response.json(await load(event(staff, "", false))) });
  return (await response.json() as { desk: DeskView }).desk.asks;
}
/** Asks for a second refund, and answers the ask's id. */
async function asking(staff: Staff, id: string, over: object = {}) {
  await refunded(id, new Date());
  const { status, said } = await press(staff, id, order(id, { step: "ask", ...over }));
  expect(status).toBe(200);
  return said.waits!.id;
}
const kept = async (id: string) => ({
  asks: await db.staffAsk.findMany({ where: { subjectId: id } }),
  lines: await db.staffRecord.findMany({ where: { subjectId: id, action: { startsWith: "refund." } }, orderBy: { at: "asc" } }),
});
const nothing = { asks: [], lines: [] };
/** A refund this member had before. */
const refunded = (id: string, at: Date) => db.staffRecord.create({ data: {
  at, actor: "person", actorId: theo, job: "help", action: "refund.done", room: "find", subjectKind: "account", subjectId: id } });

it("lets Help refund one payment alone, and turns the second into an ask for Money", async () => {
  const id = await member(), help = await atWork(db, kai, "help");
  await atWork(db, noor, "money");
  expect(await open(help, id)).toEqual({ open: true, may: true, last: { id: "pay-2-" + id, at: expect.any(String), cents: 999 }, step: "refund", given: null, ask: null, waits: null });
  const first = await press(help, id, order(id));
  expect([first.status, first.said]).toEqual([200, { open: true, may: true, last: { id: "pay-1-" + id, at: expect.any(String), cents: 999 }, step: "ask", given: expect.any(String), ask: null, waits: null }]);
  const line = { actor: "person", actorId: kai, job: "help", room: "find", subjectKind: "account", subjectId: id, doneAlone: false };
  expect((await kept(id)).lines).toMatchObject([{ ...line, action: "refund.done", why: "Charged twice", detail: { cents: 999, why: "twice" } }]);

  // What the screen said would happen is what happens, or nothing does.
  const stale = await press(help, id, second(id, { step: "refund" }));
  expect([stale.status, stale.said.says]).toEqual([409, "Someone changed this while you had it open. Open it again to see the latest."]);
  const asked = await press(help, id, second(id, { reason: "asked" }));
  expect([asked.status, asked.said.step, asked.said.ask, asked.said.last?.id]).toEqual([200, null, { state: "waiting", by: null, why: null }, "pay-1-" + id]);
  // The asker sees it and can take it back, and their job can't answer it.
  expect(asked.said.waits).toEqual({ id: expect.any(String), kind: "refund", about: { id, name: "Dana" }, by: "Kai", mine: true, reason: "asked", cents: 999,
    why: "They asked in a help chat", at: expect.any(String), seat: "own" });
  const { asks, lines } = await kept(id);
  expect(asks).toMatchObject([{ kind: "refund", subjectKind: "account", why: "They asked in a help chat", payload: { payment: "pay-1-" + id, cents: 999, reason: "asked" }, askedById: kai, answer: null, doneAlone: false }]);
  expect(lines[1]).toMatchObject({ ...line, action: "refund.ask", why: "They asked in a help chat", detail: { cents: 999, why: "asked" } });
  // One ask waits at a time, whoever presses.
  for (const staff of [help, await atWork(db, noor, "money")]) {
    const again = await press(staff, id, second(id));
    expect([again.status, again.said.says]).toEqual([409, "We asked Money. The answer shows here."]);
  }
  expect(await kept(id)).toEqual({ asks, lines });
});

it("refunds once however often the same press is sent, and never for a second person", async () => {
  const id = await member(), help = await atWork(db, kai, "help"), key = crypto.randomUUID();
  const same = await Promise.all([1, 2, 3].map(() => press(help, id, order(id), { key })));
  expect(same.map(({ status }) => status)).toEqual([200, 200, 200]);
  expect((await kept(id)).lines).toHaveLength(1);
  expect((await press(help, id, order(id, { reason: "other" }), { key })).status).toBe(409);
  expect((await press(help, id, order(id))).said.says).toBe("This payment was already refunded.");

  const other = await member(), lead = await atWork(db, theo, "lead");
  const both = await Promise.all([press(help, other, order(other)), press(lead, other, order(other))]);
  expect(both.map(({ status }) => status).sort()).toEqual([200, 409]);
  expect([(await kept(id)).lines.length, (await kept(other)).lines.length]).toEqual([1, 1]);
});

it("lets nobody refund their own account, whatever their job", async () => {
  await atWork(db, noor, "money");
  for (const job of ["owner", "lead", "help", "money"] as const) {
    const staff = await atWork(db, kai, job);
    expect(await press(staff, kai, order(kai))).toMatchObject({ status: 404, raw: "" });
    expect((await open(staff, kai)).step).toBeNull();
  }
  expect(await kept(kai)).toEqual(nothing);
});

it("counts everyone who could answer: a Money person and a tick, though `solo` leaves them out", async () => {
  const id = await member(), owner = { ...await atWork(db, kai, "owner"), solo: true };
  await refunded(id, new Date());
  const step = async () => (await open(owner, id)).step;
  expect(await step()).toBe("alone");
  await atWork(db, noor, "money");
  expect(await step()).toBe("ask");
  expect((await press(owner, id, order(id, { step: "alone" }))).status).toBe(409);
  await db.staffMember.update({ where: { userId: noor }, data: { pausedAt: new Date() } });
  expect(await step()).toBe("alone");
  await atWork(db, theo, "checker", ["money"]);
  expect(await step()).toBe("ask");
  await atWork(db, theo, "help");
  expect(await step()).toBe("alone");
  // Help can't say yes to it, so they ask even with nobody there to answer.
  await db.staffMember.deleteMany({ where: { userId: kai } });
  expect((await open(await atWork(db, theo, "help"), id)).step).toBe("ask");
});

it("marks a second refund done alone when nobody else could answer, and does not count the member themselves", async () => {
  const owner = await atWork(db, kai, "owner");
  await atWork(db, noor, "money");
  await refunded(noor, new Date());
  expect((await press(owner, noor, order(noor, { step: "ask" }))).status).toBe(409);
  expect((await press(owner, noor, order(noor, { step: "alone" }))).status).toBe(200);
  const { asks, lines } = await kept(noor);
  expect([asks, lines.map(({ action, doneAlone }) => [action, doneAlone])]).toEqual([[], [["refund.done", false], ["refund.done", true]]]);
});

it("lets Money say yes from the Desk or the account, once, and gives that one payment back", async () => {
  const id = await member(), help = await atWork(db, kai, "help"), money = await atWork(db, noor, "money"), ask = await asking(help, id);
  expect(await desk(help)).toEqual([]);
  const waits = { id: ask, kind: "refund", about: { id, name: "Dana" }, by: "Kai", mine: false, reason: "twice", cents: 999, seat: "second" };
  expect(await desk(money)).toMatchObject([waits]);
  expect(await open(money, id)).toMatchObject({ step: null, ask: { state: "waiting" }, waits });
  // Whoever asked, someone else on Help, and a job with no part in refunds.
  for (const job of [null, "help", "checker"] as const) {
    const staff = job ? await atWork(db, theo, job) : help;
    for (const body of [{ do: "yes" }, { do: "no", why: "No." }]) expect(await answer(staff, ask, body)).toMatchObject({ status: 404, raw: "" });
    expect(await desk(staff)).toEqual([]);
  }
  const off = await answer(money, ask, { do: "yes" }, true);
  expect([off.status, off.says]).toEqual([409, "Refunds open with paid membership."]);
  expect((await kept(id)).asks[0]!.answer).toBeNull();

  const both = await Promise.all([answer(money, ask, { do: "yes" }), answer(await atWork(db, theo, "lead"), ask, { do: "yes" })]);
  expect(both.map(({ status }) => status).sort()).toEqual([200, 409]);
  expect(both.find(({ status }) => status === 409)!.says).toBe("Someone already answered this.");
  for (const { refund } of both) expect(refund).toMatchObject({ last: { id: "pay-1-" + id }, step: "ask", ask: null, waits: null });
  // Money can't open strikes, so the answer has none.
  expect(both[0]!.standing).toBeNull();
  const { asks, lines } = await kept(id);
  expect(asks).toMatchObject([{ answer: "yes", doneAlone: false }]);
  expect(lines.map(({ action }) => action)).toEqual(["refund.done", "refund.ask", "refund.done"]);
  expect(lines[2]).toMatchObject({ actorId: asks[0]!.answeredById!, room: "find", why: "Charged twice", detail: { cents: 999, why: "twice" }, doneAlone: false });
  expect(await desk(money)).toEqual([]);
});

it("gives nothing back on a yes when the member's account was deleted since", async () => {
  const id = await member(), help = await atWork(db, kai, "help"), money = await atWork(db, noor, "money"), ask = await asking(help, id);
  await db.user.update({ where: { id }, data: { status: "deleted" } });
  const before = await kept(id), yes = await answer(money, ask, { do: "yes" });
  expect([yes.status, yes.says]).toEqual([409, "That account was deleted, so there's nothing to refund."]);
  expect(await kept(id)).toEqual(before);
  // It can still be answered no, so it doesn't wait for ever.
  expect((await answer(money, ask, { do: "no", why: "They left." })).status).toBe(200);
});

it("lets someone with the Money tick alone answer, though they can't look anyone up", async () => {
  const id = await member(), help = await atWork(db, kai, "help"), ticked = await atWork(db, theo, "read_only", ["money"]), ask = await asking(help, id);
  expect((await desk(ticked)).map(one => one.id)).toEqual([ask]);
  await expect(open(ticked, id)).rejects.toMatchObject({ status: 404 });
  const { status, refund } = await answer(ticked, ask, { do: "yes" });
  // It tells them nothing more about the payments.
  expect([status, refund]).toEqual([200, { open: true, may: false, last: null, step: null, given: null, ask: null, waits: null }]);
});

it("blocks a second ask only while one is open: a no and a take-back both make room", async () => {
  const id = await member(), help = await atWork(db, kai, "help"), money = await atWork(db, noor, "money"), again = order(id, { step: "ask" });
  const first = await asking(help, id);
  expect((await press(help, id, again)).status).toBe(409);
  expect((await answer(money, first, { do: "no" })).status).toBe(400);
  expect((await answer(money, first, { do: "no", why: "They used it all month." })).refund).toMatchObject({ step: "alone", ask: { state: "no", by: "Noor", why: "They used it all month." }, waits: null });
  const second = (await press(help, id, again)).said.waits!.id;
  expect((await answer(money, second, { do: "take-back" })).status).toBe(404);
  expect((await answer(help, second, { do: "take-back" })).refund).toMatchObject({ step: "ask", ask: null, waits: null, last: { id: "pay-2-" + id } });
  expect((await press(help, id, again)).status).toBe(200);
  expect((await kept(id)).asks.map(({ answer }) => answer).sort()).toEqual(["no", null, "taken_back"]);
});

it("keeps an ask about someone on Money from them, and leaves the last person who could answer alone with it", async () => {
  const lead = await atWork(db, kai, "lead"), money = await atWork(db, noor, "money");
  await atWork(db, theo, "owner");
  // The first of their two payments went back in a test above.
  const about = await asking(lead, noor, { payment: "pay-1-" + noor });
  expect([await desk(money), (await open(money, noor)).waits]).toEqual([[], null]);
  expect((await answer(money, about, { do: "yes" })).status).toBe(404);
  expect((await answer(lead, about, { do: "yes" })).status).toBe(404);
  await db.staffMember.update({ where: { userId: theo }, data: { pausedAt: new Date() } });
  expect((await desk(lead)).map(({ id, seat }) => [id, seat])).toEqual([[about, "alone"]]);
  expect((await answer(lead, about, { do: "yes" })).status).toBe(200);
  expect(await db.staffAsk.findUnique({ where: { id: about }, select: { answer: true, doneAlone: true } })).toEqual({ answer: "yes", doneAlone: true });
});

it("forgets a refund after 12 months, and shows who said no to an ask", async () => {
  const id = await member(), help = await atWork(db, kai, "help"), DAY = 864e5;
  await refunded(id, new Date(Date.now() - 367 * DAY));
  expect((await open(help, id)).step).toBe("refund");
  await refunded(id, new Date(Date.now() - 300 * DAY));
  expect((await open(help, id)).step).toBe("ask");
  await db.staffAsk.create({ data: { kind: "refund", subjectKind: "account", subjectId: id, why: "Our mistake", askedById: kai,
    askedAt: new Date(), answer: "no", answeredById: noor, answeredAt: new Date() } });
  expect(await open(help, id)).toMatchObject({ step: "ask", ask: { state: "no", by: "Noor" } });
  await refunded(id, new Date(Date.now() + 1000));
  expect((await open(help, id)).ask).toBeNull();
});

it("is off in production: no payments on the page, and a press changes nothing", async () => {
  const id = await member(), help = await atWork(db, kai, "help"), receipts = await db.commandReceipt.count();
  expect(await open(help, id, true)).toEqual({ open: false, may: true, last: null, step: null, given: null, ask: null, waits: null });
  const pressed = await press(help, id, order(id), { production: true });
  expect([pressed.status, pressed.said.says]).toEqual([409, "Refunds open with paid membership."]);
  expect([await kept(id), await db.commandReceipt.count()]).toEqual([nothing, receipts]);
});

it("tells a Checker nothing about payments", async () => {
  const id = await member(), checker = await atWork(db, kai, "checker");
  expect(await open(checker, id)).toEqual({ open: true, may: false, last: null, step: null, given: null, ask: null, waits: null });
  expect(await press(checker, id, order(id))).toMatchObject({ status: 404, raw: "" });
});

it("takes only what the card sends, for an account that is there", async () => {
  const id = await member(), help = await atWork(db, kai, "help");
  for (const body of [{}, order(id, { payment: "" }), order(id, { payment: "a b" }), order(id, { payment: 1 }), order(id, { reason: "nope" }), order(id, { reason: "toString" }),
    order(id, { step: "now" }), order(id, { cents: 1 })]) expect((await press(help, id, body)).status, JSON.stringify(body)).toBe(400);
  expect((await press(help, id, order(id), { key: "again" })).status).toBe(400);
  expect((await press(help, id, order(id), { from: "https://elsewhere.test" })).status).toBe(403);
  const gone = await member({ status: "deleted" });
  for (const none of [gone, "z".repeat(24)]) expect((await press(help, none, order(none))).status).toBe(404);
  expect([await kept(id), await kept(gone)]).toEqual([nothing, nothing]);
});

it("gives nothing back when its line cannot be written", async () => {
  const id = await member(), help = await atWork(db, kai, "help");
  await db.$executeRaw`ALTER TABLE "StaffRecord" ADD CONSTRAINT no_more CHECK (false) NOT VALID`;
  try { await expect(press(help, id, order(id))).rejects.toThrow(); } finally { await db.$executeRaw`ALTER TABLE "StaffRecord" DROP CONSTRAINT no_more`; }
  expect([await kept(id), (await open(help, id)).last?.id]).toEqual([nothing, "pay-2-" + id]);
});
