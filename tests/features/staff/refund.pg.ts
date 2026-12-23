import { afterAll, beforeAll, beforeEach, expect, it } from "bun:test";
import type { AccountView, RefundView } from "../../../src/features/staff/staff.browser.ts";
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
  for (const [id, name] of [[kai, "Kai"], [noor, "Noor"], [theo, "Theo"]] as const) await db.user.create({ data: { id, name, email: name + "@example.test" } });
}, 60_000);
beforeEach(async () => {
  await db.rateLimit.deleteMany();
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
  root: { auth: { baseURL: origin, secret: "test", production } }, viewer: { userId: staff.userId, name: "Kai" }, staff } }) as never;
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
  expect(await open(help, id)).toEqual({ open: true, may: true, last: { id: "pay-2-" + id, at: expect.any(String), cents: 999 }, step: "refund", given: null, ask: null });
  const first = await press(help, id, order(id));
  expect([first.status, first.said]).toEqual([200, { open: true, may: true, last: { id: "pay-1-" + id, at: expect.any(String), cents: 999 }, step: "ask", given: expect.any(String), ask: null }]);
  const line = { actor: "person", actorId: kai, job: "help", room: "find", subjectKind: "account", subjectId: id, doneAlone: false };
  expect((await kept(id)).lines).toMatchObject([{ ...line, action: "refund.done", why: "Charged twice", detail: { cents: 999, why: "twice" } }]);

  // What the screen said would happen is what happens, or nothing does.
  const stale = await press(help, id, second(id, { step: "refund" }));
  expect([stale.status, stale.said.says]).toEqual([409, "Someone changed this while you had it open. Open it again to see the latest."]);
  const asked = await press(help, id, second(id, { reason: "asked" }));
  expect([asked.status, asked.said.step, asked.said.ask, asked.said.last?.id]).toEqual([200, null, { state: "waiting", by: null }, "pay-1-" + id]);
  const { asks, lines } = await kept(id);
  expect(asks).toMatchObject([{ kind: "refund", subjectKind: "account", why: "They asked in a help chat", payload: { payment: "pay-1-" + id, cents: 999 }, askedById: kai, answer: null, doneAlone: false }]);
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
  expect(await open(help, id, true)).toEqual({ open: false, may: true, last: null, step: null, given: null, ask: null });
  const pressed = await press(help, id, order(id), { production: true });
  expect([pressed.status, pressed.said.says]).toEqual([409, "Refunds open with paid membership."]);
  expect([await kept(id), await db.commandReceipt.count()]).toEqual([nothing, receipts]);
});

it("tells a Checker nothing about payments", async () => {
  const id = await member(), checker = await atWork(db, kai, "checker");
  expect(await open(checker, id)).toEqual({ open: true, may: false, last: null, step: null, given: null, ask: null });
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
