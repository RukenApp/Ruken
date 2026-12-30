import { afterAll, beforeAll, beforeEach, expect, it } from "bun:test";
import type { AccountView, DeskView, RefundView } from "../../../src/features/staff/staff.browser.ts";
import { fakeRefunds } from "../../../src/features/membership/fake-refunds.ts";
import { finishRefunds, membershipOf } from "../../../src/features/membership/membership.ts";
import { membershipRepository } from "../../../src/features/membership/repository.ts";
import { rolesOf } from "../../../src/features/staff/jobs.ts";
import { createOffDecisions } from "../../../src/lib/server/ai-decisions.ts";
import { createOffWriter } from "../../../src/lib/server/ai-writer.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { twoPayments } from "../../support/charges.ts";
import { atWork, LEFT } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// The refund rule through its own route, on the real database and the fake payments.
const origin = "https://example.test",
  kai = "k".repeat(24),
  noor = "n".repeat(24),
  theo = "t".repeat(24);
type Staff = Awaited<ReturnType<typeof atWork>>;
let database: TestDatabase,
  db: TestDatabase["prisma"],
  made = 0;
/** What a press reads and writes through, when that is not the plain database. */
let through: TestDatabase["prisma"] | undefined;

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  for (const [id, name] of [
    [kai, "Kai"],
    [noor, "Noor"],
    [theo, "Theo"],
  ] as const) {
    await db.user.create({
      data: {
        id,
        name,
        email: name + "@example.test",
        staffAssignments: { create: rolesOf("lead").map(role => ({ role })) },
      },
    });
    await db.membershipCharge.createMany({ data: twoPayments(id) });
  }
}, 60_000);
beforeEach(async () => {
  await db.rateLimit.deleteMany();
  await db.staffAsk.deleteMany();
  await db.staffMember.deleteMany();
});
afterAll(async () => {
  await database?.stop();
});

const member = async (more: object = {}) => {
  const id = "member" + String(++made).padStart(18, "0");
  await db.user.create({ data: { id, name: "Dana", email: id + "@example.test", ...more } });
  await db.membershipCharge.createMany({ data: twoPayments(id) });
  return id;
};
const order = (id: string, over: object = {}) => ({ payment: "pay-2-" + id, reason: "twice", step: "refund", ...over });
const second = (id: string, over: object = {}) => order(id, { payment: "pay-1-" + id, step: "ask", ...over });
const event = (staff: Staff, id: string, production: boolean, request?: Request) =>
  ({
    request,
    url: new URL(origin),
    params: { id },
    locals: {
      root: {
        auth: { baseURL: origin, secret: "test", production },
        ai: { decisions: createOffDecisions(), writer: createOffWriter() },
      },
      viewer: { userId: staff.userId, name: "Kai" },
      staff,
    },
  }) as never;
async function press(
  staff: Staff,
  id: string,
  body: object,
  { key = crypto.randomUUID() as string, from = origin, production = false } = {},
) {
  const { POST } = await import("../../../src/routes/api/staff/accounts/[id=id]/refund/+server.ts");
  const request = new Request(origin, {
    method: "POST",
    body: JSON.stringify(body),
    headers: { origin: from, "content-type": "application/json", "Idempotency-Key": key },
  });
  const response = await databasePerRequest(
    () => through ?? db,
    () => {},
  )({ event: {} as never, resolve: async () => POST(event(staff, id, production, request)) });
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  const raw = await response.text();
  return { status: response.status, raw, said: (raw ? JSON.parse(raw) : null) as RefundView & { says?: string } };
}
async function open(staff: Staff, id: string, production = false) {
  const { load } = await import("../../../src/routes/staff/accounts/[id=id]/+page.server.ts");
  const response = await databasePerRequest(
    () => db,
    () => {},
  )({ event: {} as never, resolve: async () => Response.json(await load(event(staff, id, production))) });
  return ((await response.json()) as { view: AccountView }).view.refund;
}
/** Answers an ask. What comes back is about the member's payments. */
async function answer(staff: Staff, id: string, body: object, production = false) {
  const { PUT } = await import("../../../src/routes/api/staff/asks/[id=id]/+server.ts");
  const request = new Request(origin, {
    method: "PUT",
    body: JSON.stringify(body),
    headers: { origin, "content-type": "application/json" },
  });
  const response = await databasePerRequest(
    () => through ?? db,
    () => {},
  )({ event: {} as never, resolve: async () => PUT(event(staff, id, production, request)) });
  const raw = await response.text(),
    said = (raw ? JSON.parse(raw) : {}) as { refund?: RefundView; standing?: object | null; says?: string };
  return { status: response.status, raw, ...said };
}
/** The asks on someone's Desk. */
async function desk(staff: Staff) {
  const { load } = await import("../../../src/routes/staff/desk/+page.server.ts");
  const response = await databasePerRequest(
    () => db,
    () => {},
  )({ event: {} as never, resolve: async () => Response.json(await load(event(staff, "", false))) });
  return ((await response.json()) as { desk: DeskView }).desk.asks;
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
  lines: await db.staffRecord.findMany({
    where: { subjectId: id, action: { startsWith: "refund." } },
    orderBy: { at: "asc" },
  }),
});
const nothing = { asks: [], lines: [] };
/** A refund this member had before. */
const refunded = (id: string, at: Date) =>
  db.staffRecord.create({
    data: {
      at,
      actor: "person",
      actorId: theo,
      job: "help",
      action: "refund.done",
      room: "find",
      subjectKind: "account",
      subjectId: id,
    },
  });

it("lets Help refund one payment alone, and turns the second into an ask for Money", async () => {
  const id = await member(),
    help = await atWork(db, kai, "help");
  await atWork(db, noor, "money");
  expect(await open(help, id)).toEqual({
    open: true,
    may: true,
    last: { id: "pay-2-" + id, at: expect.any(String), cents: 999 },
    step: "refund",
    given: null,
    ask: null,
    waits: null,
  });
  const first = await press(help, id, order(id));
  expect([first.status, first.said]).toEqual([
    200,
    {
      open: true,
      may: true,
      last: { id: "pay-1-" + id, at: expect.any(String), cents: 999 },
      step: "ask",
      given: expect.any(String),
      ask: null,
      waits: null,
    },
  ]);
  const line = {
    actor: "person",
    actorId: kai,
    job: "help",
    room: "find",
    subjectKind: "account",
    subjectId: id,
    doneAlone: false,
  };
  expect((await kept(id)).lines).toMatchObject([
    { ...line, action: "refund.done", why: "Charged twice", detail: { cents: 999, why: "twice" } },
  ]);

  // What the screen said would happen is what happens, or nothing does.
  const stale = await press(help, id, second(id, { step: "refund" }));
  expect([stale.status, stale.said.says]).toEqual([
    409,
    "Someone changed this while you had it open. Open it again to see the latest.",
  ]);
  const asked = await press(help, id, second(id, { reason: "asked" }));
  expect([asked.status, asked.said.step, asked.said.ask, asked.said.last?.id]).toEqual([
    200,
    null,
    { state: "waiting", by: null, why: null },
    "pay-1-" + id,
  ]);
  // The asker sees it and can take it back, and their job can't answer it.
  expect(asked.said.waits).toEqual({
    id: expect.any(String),
    kind: "refund",
    about: { id, name: "Dana" },
    by: "Kai",
    mine: true,
    reason: "asked",
    cents: 999,
    why: "They asked in a help chat",
    at: expect.any(String),
    seat: "own",
  });
  const { asks, lines } = await kept(id);
  expect(asks).toMatchObject([
    {
      kind: "refund",
      subjectKind: "account",
      why: "They asked in a help chat",
      payload: { payment: "pay-1-" + id, cents: 999, reason: "asked" },
      askedById: kai,
      answer: null,
      doneAlone: false,
    },
  ]);
  expect(lines[1]).toMatchObject({
    ...line,
    action: "refund.ask",
    why: "They asked in a help chat",
    detail: { cents: 999, why: "asked" },
  });
  // One ask waits at a time, whoever presses.
  for (const staff of [help, await atWork(db, noor, "money")]) {
    const again = await press(staff, id, second(id));
    expect([again.status, again.said.says]).toEqual([409, "We asked Money. The answer shows here."]);
  }
  expect(await kept(id)).toEqual({ asks, lines });
});

it("refunds once however often the same press is sent, and never for a second person", async () => {
  const id = await member(),
    help = await atWork(db, kai, "help"),
    key = crypto.randomUUID();
  const same = await Promise.all([1, 2, 3].map(() => press(help, id, order(id), { key })));
  expect(same.map(({ status }) => status)).toEqual([200, 200, 200]);
  expect((await kept(id)).lines).toHaveLength(1);
  expect((await press(help, id, order(id, { reason: "other" }), { key })).status).toBe(409);
  expect((await press(help, id, order(id))).said.says).toBe("This payment was already refunded.");

  const other = await member(),
    lead = await atWork(db, theo, "lead");
  const both = await Promise.all([press(help, other, order(other)), press(lead, other, order(other))]);
  // The second finds it done, or finishes the first one's refund. Either way one payment goes back, once.
  expect(both.filter(({ status }) => status === 200).length).toBeGreaterThan(0);
  for (const { status } of both) expect([200, 409]).toContain(status);
  for (const one of [id, other])
    expect((await kept(one)).lines.filter(({ action }) => action === "refund.done")).toHaveLength(1);
  expect(await db.membershipRefund.count({ where: { userId: { in: [id, other] } } })).toBe(2);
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
  const id = await member(),
    owner = { ...(await atWork(db, kai, "owner")), solo: true };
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
  expect([asks, lines.map(({ action, doneAlone }) => [action, doneAlone])]).toEqual([
    [],
    [
      ["refund.done", false],
      ["refund.done", true],
    ],
  ]);
});

it("lets Money say yes from the Desk or the account, once, and gives that one payment back", async () => {
  const id = await member(),
    help = await atWork(db, kai, "help"),
    money = await atWork(db, noor, "money"),
    ask = await asking(help, id);
  expect(await desk(help)).toEqual([]);
  const waits = {
    id: ask,
    kind: "refund",
    about: { id, name: "Dana" },
    by: "Kai",
    mine: false,
    reason: "twice",
    cents: 999,
    seat: "second",
  };
  expect(await desk(money)).toMatchObject([waits]);
  expect(await open(money, id)).toMatchObject({ step: null, ask: { state: "waiting" }, waits });
  // Whoever asked, someone else on Help, and a job with no part in refunds.
  for (const job of [null, "help", "checker"] as const) {
    const staff = job ? await atWork(db, theo, job) : help;
    for (const body of [{ do: "yes" }, { do: "no", why: "No." }])
      expect(await answer(staff, ask, body)).toMatchObject({ status: 404, raw: "" });
    expect(await desk(staff)).toEqual([]);
  }
  const off = await answer(money, ask, { do: "yes" }, true);
  expect([off.status, off.says]).toEqual([409, "Refunds open with paid membership."]);
  expect((await kept(id)).asks[0]!.answer).toBeNull();

  const both = await Promise.all([
    answer(money, ask, { do: "yes" }),
    answer(await atWork(db, theo, "lead"), ask, { do: "yes" }),
  ]);
  expect(both.map(({ status }) => status).sort()).toEqual([200, 409]);
  expect(both.find(({ status }) => status === 409)!.says).toBe("Someone already answered this.");
  for (const { refund } of both)
    expect(refund).toMatchObject({ last: { id: "pay-1-" + id }, step: "ask", ask: null, waits: null });
  // Money can't open strikes, so the answer has none.
  expect(both[0]!.standing).toBeNull();
  const { asks, lines } = await kept(id);
  expect(asks).toMatchObject([{ answer: "yes", doneAlone: false }]);
  expect(lines.map(({ action }) => action)).toEqual(["refund.done", "refund.ask", "refund.done"]);
  expect(lines[2]).toMatchObject({
    actorId: asks[0]!.answeredById!,
    room: "find",
    why: "Charged twice",
    detail: { cents: 999, why: "twice" },
    doneAlone: false,
  });
  expect(await desk(money)).toEqual([]);
});

it("gives nothing back on a yes when the member's account was deleted since", async () => {
  const id = await member(),
    help = await atWork(db, kai, "help"),
    money = await atWork(db, noor, "money"),
    ask = await asking(help, id);
  await db.user.update({ where: { id }, data: { status: "deleted" } });
  const before = await kept(id),
    yes = await answer(money, ask, { do: "yes" });
  expect([yes.status, yes.says]).toEqual([409, "That account was deleted, so there's nothing to refund."]);
  expect(await kept(id)).toEqual(before);
  // It can still be answered no, so it doesn't wait for ever.
  expect((await answer(money, ask, { do: "no", why: "They left." })).status).toBe(200);
});

it.each([
  ["was ended", { endedAt: new Date() }],
  ["was paused", { pausedAt: new Date() }],
  ["has another job", { job: "checker" }],
] as const)("gives nothing back on a yes once whoever asked %s, and somebody else can ask again", async (_, gone) => {
  const id = await member(),
    help = await atWork(db, kai, "help"),
    money = await atWork(db, noor, "money"),
    ask = await asking(help, id);
  await db.staffMember.update({ where: { userId: kai }, data: gone });
  const no = await answer(money, ask, { do: "yes" });
  expect([no.status, no.says, no.refund?.waits, await refunds(id)]).toEqual([409, LEFT, null, []]);
  expect(await kept(id)).toMatchObject({
    asks: [{ answer: "taken_back", answeredById: noor }],
    lines: [{ action: "refund.done" }, { action: "refund.ask" }],
  });
  expect(await db.staffRecord.findFirst({ where: { subjectId: id, action: "ask.take_back" } })).toMatchObject({
    actorId: noor,
    why: LEFT,
  });
  const other = await press(await atWork(db, theo, "help"), id, order(id, { step: "ask" }));
  expect([
    other.status,
    (await answer(money, other.said.waits!.id, { do: "yes" })).status,
    (await refunds(id)).length,
  ]).toEqual([200, 200, 1]);
});

it("gives it back when whoever asked has another job that can ask for it too", async () => {
  const id = await member(),
    help = await atWork(db, kai, "help"),
    money = await atWork(db, noor, "money"),
    ask = await asking(help, id);
  await atWork(db, kai, "lead");
  expect([(await answer(money, ask, { do: "yes" })).status, (await refunds(id)).length]).toEqual([200, 1]);
});

it("lets someone with the Money tick alone answer, though they can't look anyone up", async () => {
  const id = await member(),
    help = await atWork(db, kai, "help"),
    ticked = await atWork(db, theo, "read_only", ["money"]),
    ask = await asking(help, id);
  expect((await desk(ticked)).map(one => one.id)).toEqual([ask]);
  await expect(open(ticked, id)).rejects.toMatchObject({ status: 404 });
  const { status, refund } = await answer(ticked, ask, { do: "yes" });
  // It tells them nothing more about the payments.
  expect([status, refund]).toEqual([
    200,
    { open: true, may: false, last: null, step: null, given: null, ask: null, waits: null },
  ]);
});

it("blocks a second ask only while one is open: a no and a take-back both make room", async () => {
  const id = await member(),
    help = await atWork(db, kai, "help"),
    money = await atWork(db, noor, "money"),
    again = order(id, { step: "ask" });
  const first = await asking(help, id);
  expect((await press(help, id, again)).status).toBe(409);
  expect((await answer(money, first, { do: "no" })).status).toBe(400);
  expect((await answer(money, first, { do: "no", why: "They used it all month." })).refund).toMatchObject({
    step: "alone",
    ask: { state: "no", by: "Noor", why: "They used it all month." },
    waits: null,
  });
  const second = (await press(help, id, again)).said.waits!.id;
  expect((await answer(money, second, { do: "take-back" })).status).toBe(404);
  expect((await answer(help, second, { do: "take-back" })).refund).toMatchObject({
    step: "ask",
    ask: null,
    waits: null,
    last: { id: "pay-2-" + id },
  });
  expect((await press(help, id, again)).status).toBe(200);
  expect((await kept(id)).asks.map(({ answer }) => answer).sort()).toEqual(["no", null, "taken_back"]);
});

it("keeps an ask about someone on Money from them, and leaves the last person who could answer alone with it", async () => {
  const lead = await atWork(db, kai, "lead"),
    money = await atWork(db, noor, "money");
  await atWork(db, theo, "owner");
  // The first of their two payments went back in a test above.
  const about = await asking(lead, noor, { payment: "pay-1-" + noor });
  expect([await desk(money), (await open(money, noor)).waits]).toEqual([[], null]);
  expect((await answer(money, about, { do: "yes" })).status).toBe(404);
  expect((await answer(lead, about, { do: "yes" })).status).toBe(404);
  await db.staffMember.update({ where: { userId: theo }, data: { pausedAt: new Date() } });
  expect((await desk(lead)).map(({ id, seat }) => [id, seat])).toEqual([[about, "alone"]]);
  expect((await answer(lead, about, { do: "yes" })).status).toBe(200);
  expect(await db.staffAsk.findUnique({ where: { id: about }, select: { answer: true, doneAlone: true } })).toEqual({
    answer: "yes",
    doneAlone: true,
  });
});

it("forgets a refund after 12 months, and shows who said no to an ask", async () => {
  const id = await member(),
    help = await atWork(db, kai, "help"),
    DAY = 864e5;
  await refunded(id, new Date(Date.now() - 367 * DAY));
  expect((await open(help, id)).step).toBe("refund");
  await refunded(id, new Date(Date.now() - 300 * DAY));
  expect((await open(help, id)).step).toBe("ask");
  await db.staffAsk.create({
    data: {
      kind: "refund",
      subjectKind: "account",
      subjectId: id,
      why: "Our mistake",
      askedById: kai,
      askedAt: new Date(),
      answer: "no",
      answeredById: noor,
      answeredAt: new Date(),
    },
  });
  expect(await open(help, id)).toMatchObject({ step: "ask", ask: { state: "no", by: "Noor" } });
  await refunded(id, new Date(Date.now() + 1000));
  expect((await open(help, id)).ask).toBeNull();
});

it("is off in production: no payments on the page, and a press changes nothing", async () => {
  const id = await member(),
    help = await atWork(db, kai, "help"),
    receipts = await db.commandReceipt.count();
  expect(await open(help, id, true)).toEqual({
    open: false,
    may: true,
    last: null,
    step: null,
    given: null,
    ask: null,
    waits: null,
  });
  const pressed = await press(help, id, order(id), { production: true });
  expect([pressed.status, pressed.said.says]).toEqual([409, "Refunds open with paid membership."]);
  expect([await kept(id), await db.commandReceipt.count()]).toEqual([nothing, receipts]);
});

it("tells a Checker nothing about payments", async () => {
  const id = await member(),
    checker = await atWork(db, kai, "checker");
  expect(await open(checker, id)).toEqual({
    open: true,
    may: false,
    last: null,
    step: null,
    given: null,
    ask: null,
    waits: null,
  });
  expect(await press(checker, id, order(id))).toMatchObject({ status: 404, raw: "" });
});

it("takes only what the card sends, for an account that is there", async () => {
  const id = await member(),
    help = await atWork(db, kai, "help");
  for (const body of [
    {},
    order(id, { payment: "" }),
    order(id, { payment: "a b" }),
    order(id, { payment: 1 }),
    order(id, { reason: "nope" }),
    order(id, { reason: "toString" }),
    order(id, { step: "now" }),
    order(id, { cents: 1 }),
  ])
    expect((await press(help, id, body)).status, JSON.stringify(body)).toBe(400);
  expect((await press(help, id, order(id), { key: "again" })).status).toBe(400);
  expect((await press(help, id, order(id), { from: "https://elsewhere.test" })).status).toBe(403);
  const gone = await member({ status: "deleted" });
  for (const none of [gone, "z".repeat(24)]) expect((await press(help, none, order(none))).status).toBe(404);
  expect([await kept(id), await kept(gone)]).toEqual([nothing, nothing]);
});

/** Runs some work while no line can be kept, which stops a refund after the provider has answered. */
async function withoutLines(work: () => Promise<unknown>) {
  await db.$executeRaw`ALTER TABLE "StaffRecord" ADD CONSTRAINT no_more CHECK (action <> 'refund.done') NOT VALID`;
  try {
    await expect(work()).rejects.toThrow();
  } finally {
    await db.$executeRaw`ALTER TABLE "StaffRecord" DROP CONSTRAINT no_more`;
  }
}
/** Runs some work while the provider says no to every payment. The fake says no to one it can't find. */
async function refusing<T>(work: () => Promise<T>) {
  through = db.$extends({
    query: {
      membershipCharge: {
        findFirst: ({ args, query }) => (args.where?.providerPaymentId ? Promise.resolve(null) : query(args)),
      },
    },
  }) as unknown as typeof db;
  try {
    return await work();
  } finally {
    through = undefined;
  }
}
const refunds = (userId: string) => db.membershipRefund.findMany({ where: { userId } });
const started = (chargeId: string) => db.membershipRefundIntent.findUniqueOrThrow({ where: { chargeId } });

it.each(["the same press", "someone else's press", "the hourly run"])(
  "finishes a refund that stopped half way, as the one who pressed: %s",
  async who => {
    const id = await member(),
      help = await atWork(db, kai, "help"),
      lead = await atWork(db, theo, "lead"),
      key = crypto.randomUUID();
    await withoutLines(() => press(help, id, order(id), { key }));
    const { id: intent } = await started("pay-2-" + id);
    expect([await kept(id), await refunds(id)]).toEqual([nothing, []]);
    expect(await open(lead, id)).toMatchObject({ last: { id: "pay-2-" + id }, step: "refund", given: null });
    // Their other payment is a second one already.
    expect((await press(lead, id, second(id, { step: "refund" }))).status).toBe(409);
    if (who === "the same press") expect((await press(help, id, order(id), { key })).status).toBe(200);
    else if (who === "someone else's press")
      expect((await press(lead, id, order(id, { reason: "other" }))).status).toBe(200);
    else await finishRefunds(fakeRefunds(membershipRepository(db)), membershipRepository(db));
    expect(await refunds(id)).toMatchObject([{ id: intent, chargeId: "pay-2-" + id, cents: 999 }]);
    const { lines } = await kept(id);
    expect(lines.filter(({ action }) => action === "refund.done")).toMatchObject([
      { actorId: kai, job: "help", why: "Charged twice", doneAlone: false },
    ]);
    // Whoever finishes someone else's was told their press goes in the record. It is no second refund.
    expect(lines.filter(({ action }) => action !== "refund.done")).toMatchObject(
      who === "someone else's press"
        ? [
            {
              action: "refund.also",
              actorId: theo,
              job: "lead",
              why: "Something else",
              detail: { cents: 999, why: "other" },
            },
          ]
        : [],
    );
  },
);

it("keeps a refund the provider refused in the record, and a new press is a new try", async () => {
  const id = await member(),
    help = await atWork(db, kai, "help"),
    key = crypto.randomUUID();
  await atWork(db, noor, "money");
  for (let i = 0; i < 2; i++) {
    const no = await refusing(() => press(help, id, order(id), { key }));
    expect([no.status, no.said.says]).toEqual([409, "The refund didn't go through. Nothing changed. Try again."]);
  }
  const refused = {
    action: "refund.refused",
    actorId: kai,
    job: "help",
    why: "Charged twice",
    detail: { cents: 999, why: "twice" },
  };
  expect((await kept(id)).lines).toMatchObject([refused]);
  expect([await refunds(id), await db.membershipRefundIntent.count({ where: { charge: { userId: id } } })]).toEqual([
    [],
    0,
  ]);
  // Nothing went back, so it is no refund in the last 12 months.
  expect(await open(help, id)).toMatchObject({
    last: { id: "pay-2-" + id },
    step: "refund",
    given: null,
    ask: { state: "refused" },
  });
  expect((await press(help, id, order(id))).said.ask).toBeNull();
  expect((await kept(id)).lines).toMatchObject([refused, { action: "refund.done" }]);
});

it("tells everyone who pressed for a refund that the provider refused it", async () => {
  const id = await member(),
    help = await atWork(db, kai, "help"),
    lead = await atWork(db, theo, "lead");
  await withoutLines(() => press(help, id, order(id)));
  expect((await refusing(() => press(lead, id, order(id)))).status).toBe(409);
  expect((await kept(id)).lines.map(({ action, actorId }) => [action, actorId]).sort()).toEqual([
    ["refund.refused", kai],
    ["refund.refused", theo],
  ]);
});

it.each(["the yes", "the hourly run"])(
  "tells Money and the asker when the provider refuses a payment after a yes: %s",
  async who => {
    const id = await member(),
      help = await atWork(db, kai, "help"),
      money = await atWork(db, noor, "money"),
      ask = await asking(help, id);
    const says = "The payment couldn't go back. Ask again.";
    if (who === "the yes") {
      const no = await refusing(() => answer(money, ask, { do: "yes" }));
      expect([no.status, no.says, no.refund?.ask?.state]).toEqual([409, says, "refused"]);
    } else {
      await withoutLines(() => answer(money, ask, { do: "yes" }));
      const rows = membershipRepository(db);
      await finishRefunds({ ...fakeRefunds(rows), refund: async () => "refused" }, rows);
    }
    const { asks, lines } = await kept(id);
    expect([asks[0]!.answer, await refunds(id)]).toEqual(["yes", []]);
    expect(lines.map(({ action }) => action)).toEqual(["refund.done", "refund.ask", "refund.refused"]);
    expect(lines[2]).toMatchObject({
      actorId: noor,
      job: "money",
      why: "Charged twice",
      detail: { cents: 999, why: "twice" },
    });
    expect(await open(help, id)).toMatchObject({
      step: "ask",
      ask: { state: "refused", by: null, why: null },
      waits: null,
    });
    // The same yes again says the same, and asks nobody for anything.
    const again = await answer(money, ask, { do: "yes" });
    expect([again.status, again.says, await refunds(id)]).toEqual([409, says, []]);

    const next = (await press(help, id, order(id, { step: "ask" }))).said;
    expect(next.ask?.state).toBe("waiting");
    expect((await answer(money, next.waits!.id, { do: "yes" })).status).toBe(200);
    expect(await refunds(id)).toHaveLength(1);
    expect((await open(help, id)).ask).toBeNull();
  },
);

it("tells a yes that comes after a no only that it was answered", async () => {
  const id = await member(),
    help = await atWork(db, kai, "help"),
    money = await atWork(db, noor, "money"),
    ask = await asking(help, id);
  expect((await answer(money, ask, { do: "no", why: "They used it all month." })).status).toBe(200);
  expect((await answer(money, ask, { do: "yes" })).says).toBe("Someone already answered this.");
  expect(await refunds(id)).toEqual([]);
});

it("finishes a yes that stopped half way when it is pressed again", async () => {
  const id = await member(),
    help = await atWork(db, kai, "help"),
    money = await atWork(db, noor, "money"),
    ask = await asking(help, id);
  await withoutLines(() => answer(money, ask, { do: "yes" }));
  expect([(await kept(id)).asks[0]!.answer, await refunds(id)]).toEqual(["yes", []]);
  const { id: intent } = await started("pay-2-" + id),
    again = await answer(money, ask, { do: "yes" });
  expect([again.status, again.says, again.refund?.last?.id]).toEqual([
    409,
    "Someone already answered this.",
    "pay-1-" + id,
  ]);
  expect(await refunds(id)).toMatchObject([{ id: intent }]);
  expect((await kept(id)).lines.at(-1)).toMatchObject({ action: "refund.done", actorId: noor });
});

it("counts the refund a member gave themselves, and ends the membership when staff send this month's back", async () => {
  const pays = async () => {
    const id = await member();
    await db.premiumMembership.create({
      data: {
        userId: id,
        provider: "fake",
        providerSubscriptionId: id,
        plan: "monthly",
        state: "active",
        currentPeriodEnd: new Date(Date.now() + 864e5),
      },
    });
    return id;
  };
  const own = await pays(),
    theirs = await pays(),
    help = await atWork(db, kai, "help");
  await atWork(db, noor, "money");
  const root = {
    auth: { baseURL: origin, secret: "test", production: false },
    payments: { webhookSecret: "", apiKey: "", merchantId: "", environment: "" },
  };
  expect(await membershipOf(root, membershipRepository(db)).refund(own)).toEqual({
    result: { state: "refunded", cents: 999 },
  });
  expect(await open(help, own)).toMatchObject({ step: "ask", last: { id: "pay-1-" + own }, given: expect.any(String) });
  expect((await press(help, theirs, order(theirs))).status).toBe(200);
  expect(await db.premiumMembership.findUnique({ where: { userId: theirs } })).toMatchObject({ state: "ended" });
});
