import { afterAll, beforeAll, beforeEach, expect, it, spyOn } from "bun:test";
import { addDays, addMonths, finalFrom, type Month } from "../../../src/features/money/calendar.ts";
import { bookPages, booksOf, countBooks, finalStops } from "../../../src/features/money/store/desk.ts";
import { fakeRows } from "../../../src/features/money/store/fake-rows.ts";
import { postPayments, postRefunds } from "../../../src/features/money/store/incoming.ts";
import { inLedger, postEntry } from "../../../src/features/money/store/ledger.ts";
import { wentOf } from "../../../src/features/money/went.ts";
import { rolesOf } from "../../../src/features/staff/jobs.ts";
import { closeRoom, closeRow, deskRoom, rukenMoney, staffLoad } from "../../../src/features/staff/staff.ts";
import type { CloseView } from "../../../src/features/staff/rooms/close.browser.ts";
import type { Access } from "../../../src/features/staff/rooms/shell.ts";
import { createOffDecisions } from "../../../src/lib/server/ai-decisions.ts";
import { createOffWriter } from "../../../src/lib/server/ai-writer.ts";
import { asRequest, booksIn, moneyDay, takingsSaying } from "../../support/books.ts";
import { checkedMonth, closedMonth, twoBack } from "../../support/closed-month.ts";
import { atWork } from "../../support/press.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Close a month: the check, the ask, the yes, and everything that says no in between. $9.99 with the fake's fee is 59 of fee, 470 for the pool and 470 for Ruken.
const origin = "http://localhost:5173",
  crew = { ava: "owner", sam: "lead", noor: "money", kai: "help", lena: "read_only" } as const;
type Who = keyof typeof crew;
const people = Object.keys(crew) as Who[],
  idOf = (who: Who) => ("close" + who).padEnd(24, "0");
let database: TestDatabase,
  db: TestDatabase["prisma"],
  books: ReturnType<typeof booksIn>,
  month: Month,
  here: Record<Who, Awaited<ReturnType<typeof atWork>>>;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  for (const who of people)
    await db.user.create({
      data: {
        id: idOf(who),
        name: who,
        email: who + "@example.test",
        staffAssignments: { create: rolesOf(crew[who]).map(role => ({ role })) },
      },
    });
}, 60_000);
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  await db.rateLimit.deleteMany();
  // It is the same month each time, and a month is closed only once.
  await db.staffAsk.deleteMany();
  ({ books, month } = await closedMonth(db));
  here = {} as typeof here;
  for (const who of people) here[who] = await atWork(db, idOf(who), crew[who]);
});

const event = (
  who: Who,
  params: object,
  {
    body,
    method = "POST",
    production = false,
    from = origin,
  }: { body?: object; method?: string; production?: boolean; from?: string } = {},
) =>
  ({
    params,
    url: new URL(origin),
    request: new Request(origin, {
      method: body ? method : "GET",
      body: body && JSON.stringify(body),
      headers: { origin: from, "content-type": "application/json" },
    }),
    locals: {
      root: {
        auth: { baseURL: origin, secret: "test", production },
        ai: { decisions: createOffDecisions(), writer: createOffWriter() },
        pictures: { name: "off" },
        looker: { name: "off" },
        looks: { postLockSince: null },
        runInBackground: (task: () => Promise<void>) => void task(),
      },
      viewer: { userId: idOf(who), name: who },
      staff: here[who],
    },
  }) as never;
const only = (...who: Who[]) =>
  db.staffMember.updateMany({ where: { userId: { notIn: who.map(idOf) } }, data: { pausedAt: new Date() } });
const inside = <T>(work: () => Promise<T>) => asRequest(db, work);
const reads = <T>(who: Who, read: (access: Access) => Promise<T>) =>
  inside(() => staffLoad(event(who, {}), "money_see", read));
const room = (who: Who = "noor", more: Parameters<typeof closeRoom>[1] = {}) =>
  reads(who, access => closeRoom(access, more));
const row = (who: Who, at?: TestClock) => reads(who, access => closeRow(access, at));

/** A press that was done answers with the page, and one that was refused with why and the page as it is now. */
type Said = { says?: string; now?: CloseView } & Partial<Omit<CloseView, "now">>;
async function press(
  who: Who,
  what: "check" | "final",
  body: object,
  more: { month?: string; production?: boolean; from?: string } = {},
) {
  const { POST } = (await import(`../../../src/routes/api/staff/money/months/[month=month]/${what}/+server.ts`)) as {
    POST: (event: never) => Promise<Response>;
  };
  const response = await inside(() => POST(event(who, { month: more.month ?? month }, { ...more, body }))),
    raw = await response.text(),
    said = (raw ? JSON.parse(raw) : {}) as Said & { month?: CloseView["month"] };
  return { status: response.status, says: said.says, month: (response.ok ? said : said.now)?.month ?? null };
}
async function answer(who: Who, id: string, body: object, production = false) {
  const { PUT } = await import("../../../src/routes/api/staff/asks/[id=id]/+server.ts");
  const response = await inside(async () => PUT(event(who, { id }, { body, method: "PUT", production }))),
    raw = await response.text();
  return { status: response.status, says: raw ? (JSON.parse(raw) as { says?: string }).says : undefined };
}
/** What the Close press sends, for someone who isn't alone. */
const closes = (check: unknown, saw: string[] = [], alone = false) => ({ check, saw, alone });
/** Checks it and asks for the second yes, as the page does. */
async function asks(who: Who) {
  const checked = await press(who, "check", { last: (await room(who)).month!.check?.id ?? null });
  const asked = await press(who, "final", closes(checked.month!.check!.id));
  expect([checked.status, asked.status]).toEqual([200, 200]);
  return asked.month!.ask!;
}
const state = async () => (await db.ledgerPeriod.findUnique({ where: { period: month } }))!.state;
const lines = async () =>
  (
    await db.staffRecord.findMany({
      where: { subjectKind: "month", at: { gte: new Date(started) } },
      orderBy: { at: "asc" },
    })
  ).map(({ action, actorId, doneAlone }) => [action, people.find(who => idOf(who) === actorId), doneAlone]);
let started = 0;
beforeEach(() => {
  started = Date.now();
});
const OLD = "This check is too old. Check again before you close.",
  SINCE = "The books changed since this check. Take back the ask or say no to it, then check again.",
  FRESH = "Someone changed this while you had it open. This is how it is now.";

it("checks a month, asks, and closes it with the second yes", async () => {
  expect((await room()).month).toMatchObject({
    month,
    state: "closed",
    stop: "unchecked",
    check: null,
    ask: null,
    by: null,
    books: { in: 999, owed: 470, keeps: 470, fees: 59 },
  });
  const { status, month: checked } = await press("noor", "check", { last: null });
  expect([status, checked!.stop]).toEqual([200, null]);
  expect(checked!.check).toMatchObject({
    oursCents: 940,
    theirsCents: 940,
    waitingCents: 0,
    waitingBackCents: 0,
    goneCents: 0,
    backCents: 0,
    payouts: [],
    differences: [],
  });
  // Read again, it is what was written down, which names no payout.
  expect((await room()).month!.check).toMatchObject({ id: checked!.check!.id, oursCents: 940, payouts: null });

  const { status: asked, month: waits } = await press("noor", "final", closes(checked!.check!.id));
  expect([asked, waits!.ask!.seat, waits!.ask!.mine, await state()]).toEqual([200, "own", true, "closed"]);
  const kept = await db.staffAsk.findUniqueOrThrow({ where: { id: waits!.ask!.id } });
  // All of the newest check, with its id: what the seed writes too.
  expect(kept).toMatchObject({
    kind: "money_final",
    subjectKind: "month",
    subjectId: month,
    why: "It agrees with Coinflow.",
    payload: {
      id: waits!.check!.id,
      agrees: true,
      differences: [],
      oursCents: 940,
      theirsCents: 940,
      waitingCents: 0,
      goneCents: 0,
      backCents: 0,
      waitingPayments: [],
      waitingRefunds: [],
      gone: [],
      back: [],
      first: [],
    },
  });
  expect(waits!.check!.id).not.toBe(checked!.check!.id);

  expect((await room("ava")).month!.ask).toMatchObject({
    seat: "second",
    by: "noor",
    month,
    seen: { theirsCents: 940, payouts: [] },
    books: { in: 999, owed: 470, keeps: 470, fees: 59 },
  });
  // Someone who can only read sees that a yes is waited for.
  expect((await room("lena")).month!.ask).toMatchObject({ id: kept.id, seat: "job", mine: false });
  expect([await row("ava"), await row("noor"), await row("lena")]).toEqual([
    { month, state: "yours", day: null },
    { month, state: "waits", day: null },
    { month, state: "waits", day: null },
  ]);
  expect((await answer("ava", kept.id, { do: "yes" })).status).toBe(200);
  // The month after it may be due by now, so this one is picked.
  const { month: final, past } = await room("lena", { wanted: month });
  expect(final).toMatchObject({
    month,
    state: "final",
    ask: null,
    by: { asked: "noor", yes: "ava", alone: false },
    statements: 0,
  });
  expect(past).toEqual([]);
  // Opened again, it still names what the two of them agreed to.
  expect(final!.check).toMatchObject({ id: waits!.check!.id, payouts: [] });
  expect(await row("lena", new TestClock(finalFrom(month) + "T18:00:00Z"))).toMatchObject({
    month,
    state: "final",
    day: expect.any(String),
  });
  expect(await lines()).toEqual([
    ["month.check", "noor", false],
    ["month.check", "noor", false],
    ["ask.make", "noor", false],
    ["month.final", "ava", false],
  ]);
});

it("puts the ask on the Desk of someone who can say yes, and on nobody else's", async () => {
  await asks("noor");
  const desk = async (who: Who) =>
    (await inside(() => staffLoad(event(who, {}), "every_job", deskRoom))).asks.map(({ kind }) => kind);
  expect([await desk("ava"), await desk("sam"), await desk("noor"), await desk("kai"), await desk("lena")]).toEqual([
    ["money_final"],
    ["money_final"],
    [],
    [],
    [],
  ]);
});

it("refuses an Owner their own ask while a Money person is at work, and not when they are alone", async () => {
  await only("ava", "noor");
  const { id } = await asks("ava");
  expect([(await room("ava")).alone, (await answer("ava", id, { do: "yes" })).status, await state()]).toEqual([
    false,
    404,
    "closed",
  ]);
  expect((await answer("ava", id, { do: "take-back" })).status).toBe(200);
  await only("ava", "kai");
  expect((await room("ava")).alone).toBe(true);
  const own = await asks("ava");
  expect(own).toMatchObject({ mine: true, seat: "alone" });
  expect([(await answer("ava", own.id, { do: "yes" })).status, await state()]).toEqual([200, "final"]);
  expect((await room("ava", { wanted: month })).month!.by).toEqual({ asked: "ava", yes: "ava", alone: true });
});

it("closes with one press for someone who is alone, and asks when somebody else is there by then", async () => {
  await only("ava", "noor");
  const { month: checked } = await press("ava", "check", { last: null });
  // Their page was opened while nobody else was at work.
  const asked = await press("ava", "final", closes(checked!.check!.id, [], true));
  expect([asked.status, asked.month!.ask!.seat, await state()]).toEqual([200, "own", "closed"]);
  expect((await answer("ava", asked.month!.ask!.id, { do: "take-back" })).status).toBe(200);
  await only("ava");
  const closed = await press("ava", "final", closes(asked.month!.check!.id, [], true));
  expect([closed.status, closed.month!.state, closed.month!.by, await state()]).toEqual([
    200,
    "final",
    { asked: "ava", yes: "ava", alone: true },
    "final",
  ]);
  expect((await lines()).slice(-3)).toEqual([
    ["month.check", "ava", false],
    ["ask.make", "ava", false],
    ["month.final", "ava", true],
  ]);
});

it("shows what its own check found first, when that is more than was read, and asks nothing yet", async () => {
  const old = new Date(Date.now() - 2 * 864e5),
    run = await db.payRun.create({
      data: {
        kind: "ruken",
        period: "1912-01",
        state: "approved",
        askId: "ask-gone",
        count: 1,
        totalCents: 200,
        listHash: "h",
        startsOn: old,
        createdById: "staff",
        createdAt: old,
      },
    });
  await db.payout.create({
    data: {
      id: "gone",
      runId: run.id,
      wayId: "way",
      cents: 200,
      sentCents: 200,
      state: "sending",
      sendingAt: old,
      createdAt: old,
    },
  });
  const { month: read } = await press("noor", "check", { last: null });
  expect(read!.check).toMatchObject({ goneCents: 0, payouts: [], differences: [] });
  // By the time they press Close, Coinflow holds that much less.
  const held = spyOn(fakeRows, "held").mockImplementation(async () => 740);
  try {
    let id = read!.check!.id;
    // The second time they only read the sums again, so the payout still wasn't named to them.
    for (let time = 0; time < 2; time++) {
      const { status, says, month: now } = await press("noor", "final", closes(id));
      expect([status, says, now!.ask, now!.check!.payouts]).toEqual([
        409,
        "This check found more that waits, or that we had to guess about. Read it, then close.",
        null,
        [{ id: "gone", name: null, own: true, cents: 200, did: "gone" }],
      ]);
      id = now!.check!.id;
    }
    const asked = await press("noor", "final", closes(id, ["gone"]));
    expect([asked.status, asked.month!.ask!.seen]).toMatchObject([200, { goneCents: 200, payouts: [{ id: "gone" }] }]);
    expect((await answer("ava", asked.month!.ask!.id, { do: "yes" })).status).toBe(200);
  } finally {
    held.mockRestore();
  }
  // Opened again, a final month names it from what the two of them agreed to.
  expect((await room("lena", { wanted: month })).month!.check).toMatchObject({
    goneCents: 200,
    payouts: [{ id: "gone", did: "gone" }],
  });
});

it("shows both people each payout nobody can explain, its amount, and the money that waits", async () => {
  const at = new Date(),
    maker = await books.person();
  const payout = async (id: string, userId: string | null, cents: number, period: string) => {
    const run = await db.payRun.create({
      data: {
        kind: userId ? "makers" : "ruken",
        period,
        state: "approved",
        askId: "ask-" + id,
        count: 1,
        totalCents: cents,
        listHash: "h",
        startsOn: at,
        createdById: "staff",
        createdAt: at,
      },
    });
    await db.payout.create({
      data: {
        id,
        runId: run.id,
        userId,
        wayId: "way",
        cents,
        sentCents: cents,
        state: "sending",
        sendingAt: at,
        createdAt: at,
      },
    });
  };
  await payout("left", maker, 5000, "1910-01");
  await payout("own", null, 7000, "1911-01");
  const seen = await checkedMonth(db, month);
  await db.staffAsk.create({
    data: {
      kind: "money_final",
      subjectKind: "month",
      subjectId: month,
      why: "It agrees with Coinflow.",
      askedById: idOf("noor"),
      askedAt: at,
      payload: {
        ...JSON.parse(JSON.stringify(seen)),
        waitingCents: 999,
        waitingBackCents: 499,
        goneCents: 5025,
        backCents: 7000,
        gone: ["left"],
        back: ["own"],
      },
    },
  });
  const { name } = await db.user.findUniqueOrThrow({ where: { id: maker } });
  for (const who of ["noor", "ava"] as const)
    expect((await room(who)).month!.ask!.seen).toEqual({
      oursCents: 940,
      theirsCents: 940,
      waitingCents: 999,
      waitingBackCents: 499,
      goneCents: 5025,
      backCents: 7000,
      payouts: [
        { id: "left", name, own: false, cents: 5000, did: "gone" },
        { id: "own", name: null, own: true, cents: 7000, did: "back" },
      ],
    });
});

it("closes nothing on a check that is a day old, that isn't the newest, or that the books moved past", async () => {
  const { id } = await asks("noor"),
    kept = await db.monthCheck.findFirstOrThrow({ orderBy: { at: "desc" } });
  const late = new Date(kept.at.getTime() + 864e5),
    stops = (at: Date, check = kept.id) => inside(() => inLedger(tx => finalStops(tx, month, check, at)));
  expect([await stops(new Date(late.getTime() - 1)), await stops(late), await stops(new Date(), "another")]).toEqual([
    null,
    "unchecked",
    "changed",
  ]);
  // Somebody posts into the month after it was asked.
  await inside(() =>
    inLedger(tx =>
      postEntry(tx, {
        key: "fix:late",
        period: month,
        kind: "correction",
        lines: [
          ["coinflow:held", 5n],
          ["platform:costs", -5n],
        ],
      }),
    ),
  );
  expect(await answer("ava", id, { do: "yes" })).toEqual({ status: 409, says: SINCE });
  expect([await state(), (await db.staffAsk.findUniqueOrThrow({ where: { id } })).answer]).toEqual(["closed", null]);
  expect((await room()).month!.stop).toBe("moved");
  // Nobody can check it again while the ask waits, and a newer check that is there all the same isn't what they saw.
  await expect(checkedMonth(db, month)).rejects.toThrow("asked");
  await db.monthCheck.create({ data: { ...kept, id: undefined, differences: [], at: new Date() } });
  expect((await answer("ava", id, { do: "yes" })).status).toBe(409);
  expect(await state()).toBe("closed");
});

it("says that an old check is too old, and asks nothing", async () => {
  const now = await db.monthCheck.findFirstOrThrow({ where: { id: (await checkedMonth(db, month)).id } });
  await books.clear();
  ({ month } = await closedMonth(db));
  const { id } = await db.monthCheck.create({
    data: { ...now, id: undefined, differences: [], at: new Date(Date.now() - 864e5 - 1000) },
  });
  expect(await press("noor", "final", closes(id))).toMatchObject({
    status: 409,
    says: OLD,
    month: { stop: "unchecked", ask: null },
  });
  expect([
    await db.monthCheck.count(),
    await db.staffAsk.count({ where: { kind: "money_final", answer: null } }),
  ]).toEqual([1, 0]);
});

it("can't close a month before the 10th of the next one, or before an older one is final", async () => {
  const from = finalFrom(month),
    ninth = new TestClock(addDays(from, -1) + "T18:00:00Z"),
    tenth = new TestClock(from + "T18:00:00Z");
  expect([
    (await room("noor", { clock: ninth })).month!.stop,
    (await room("noor", { clock: tenth })).month!.stop,
  ]).toEqual(["early", "unchecked"]);
  expect([await row("noor", ninth), await row("noor", tenth)]).toEqual([
    { month, state: "early", day: from },
    { month, state: "due", day: from },
  ]);
  // The older one is what the room opens with.
  const next = addMonths(month, 1);
  await books.close(next);
  expect([
    (await room()).month!.month,
    (await room("noor", { wanted: next })).month!.stop,
    (await room("noor", { wanted: "nonsense" })).month!.month,
  ]).toEqual([month, "earlier", month]);
});

it("asks for one check at a time, and none while a yes is waited for", async () => {
  expect(await press("noor", "check", { last: "another" })).toMatchObject({ status: 409, says: FRESH });
  const { id } = await asks("noor"),
    check = (await room()).month!.check!.id,
    count = await db.monthCheck.count();
  for (const [what, body] of [
    ["check", { last: check }],
    ["final", closes(check)],
  ] as const)
    expect(await press("sam", what, body)).toMatchObject({
      status: 409,
      says: "Someone already asked for this. It waits for a second yes.",
      month: { ask: { id } },
    });
  // Also a check that began before the ask was kept: it would be newer than the one the ask has.
  await expect(checkedMonth(db, month)).rejects.toThrow("asked");
  expect(await db.monthCheck.count()).toBe(count);
});

it("says no to a month that is still open, to a body that isn't one, and to another origin", async () => {
  expect(await press("noor", "check", { last: null }, { month: addMonths(twoBack(), 2) })).toMatchObject({
    status: 409,
    says: expect.stringContaining("still adding up"),
  });
  for (const [what, body] of [
    ["check", {}],
    ["check", { last: 1 }],
    ["check", { last: null, more: 1 }],
    ["final", {}],
    ["final", closes(null)],
    ["final", { ...closes("any"), saw: [1] }],
    ["final", { check: "any", saw: [] }],
  ] as const)
    expect((await press("noor", what, body)).status).toBe(400);
  expect((await press("noor", "check", { last: null }, { month: "2026-13" })).status).toBe(400);
  expect((await press("noor", "check", { last: null }, { from: "https://other.test" })).status).toBe(403);
  expect(await db.monthCheck.count()).toBe(0);
});

it("isn't there for a job without the power, or while there is no provider", async () => {
  for (const who of ["kai", "lena"] as const)
    for (const what of ["check", "final"] as const)
      expect(
        (await press(who, what, what === "check" ? { last: null } : { check: "any", saw: [], alone: false })).status,
      ).toBe(404);
  expect((await room("lena")).can).toBe(false);
  const { id } = await asks("noor");
  for (const what of ["check", "final"] as const)
    expect(
      (
        await press("noor", what, what === "check" ? { last: null } : { check: "any", saw: [], alone: false }, {
          production: true,
        })
      ).status,
    ).toBe(404);
  expect((await answer("ava", id, { do: "yes" }, true)).status).toBe(404);
  const off = (await inside(() => staffLoad(event("ava", {}, { production: true }), "every_job", deskRoom))).asks;
  expect([off, await state()]).toEqual([[], "closed"]);
  await expect(
    inside(() => staffLoad(event("ava", {}, { production: true }), "money_see", access => closeRoom(access))),
  ).rejects.toMatchObject({ status: 404 });
});

it("saves the books of a final month as a file, with ids and amounts and no names", async () => {
  await books.clear();
  const maker = await books.person(),
    game = await books.game(maker);
  await db.user.update({ where: { id: maker }, data: { name: "Fern Maker" } });
  // Its fee is its whole price, so it has no entry.
  await books.charge(`${month}-05T18:00:00Z`, { id: "wholefee", cents: 31 });
  const back = await books.charge(`${month}-05T19:00:00Z`);
  await books.sale(game, maker, `${month}-06T18:00:00Z`);
  await books.refund(back, `${month}-07T18:00:00Z`);
  await inside(() => postPayments(moneyDay(takingsSaying(), new Date())));
  await inside(() => postRefunds(moneyDay(takingsSaying(), new Date())));
  await books.close(month);
  const save = async (who: Who, of: string = month, body: object = { save: true }) => {
    const { POST } = (await import("../../../src/routes/api/staff/money/months/[month=month]/file/+server.ts")) as {
      POST: (event: never) => Promise<Response>;
    };
    const response = await inside(() => POST(event(who, { month: of }, { body })));
    return { response, text: await response.text() };
  };
  const early = await save("noor");
  expect([early.response.status, JSON.parse(early.text)]).toEqual([
    409,
    { says: "You can save a month's books once it's final." },
  ]);
  await db.ledgerPeriod.update({ where: { period: month }, data: { state: "final", finalAt: new Date() } });

  const { response, text } = await save("lena");
  expect([response.status, response.headers.get("content-disposition"), response.headers.get("cache-control")]).toEqual(
    [200, `attachment; filename="ruken-books-${month}.csv"`, "private, no-store"],
  );
  const [head, ...rows] = text
    .replace(/^\uFEFF/, "")
    .trimEnd()
    .split("\r\n")
    .map(line => line.split(",").map(cell => cell.replace(/^"|"$/g, "")));
  expect(head!.slice(0, 4)).toEqual(["Day", "What", "Id", "Payment"]);
  const { in: came, back: gave } = wentOf([(await inside(() => booksOf([month]))).parts.get(month)!]);
  // The headings of the amounts have a comma of their own, so a row is read by its places.
  const cents = (place: number, from = rows) =>
      from.reduce((all, row) => all + Math.round(Number(row[place]) * 100), 0),
    paid = rows.filter(row => row[4]);
  expect([cents(4), cents(5), cents(7)]).toEqual([
    came - gave,
    (await db.moneyIn.aggregate({ where: { period: month }, _sum: { feeCents: true } }))._sum.feeCents!,
    0,
  ]);
  expect(paid.map(row => [row[1], row[2], row[4]])).toEqual([
    ["membership", "wholefee", "0.31"],
    ["membership", back, "9.99"],
    ["extra", expect.any(String), "4.99"],
    ["refund", expect.any(String), "-9.99"],
  ]);
  expect(rows).toHaveLength(4 + (await db.journalLine.count({ where: { entry: { period: month } } })));
  expect(text).not.toContain("Fern");
  expect(text).not.toContain("@");
  expect((await save("noor")).text).toBe(text);
  // Lines of one entry have the same moment, so pages of two part them.
  const paged = async (size?: number) =>
    inside(async () => {
      const all: string[][] = [];
      for await (const page of bookPages(month, size))
        all.push(page.map(line => [line.what, line.id, line.account, line.paid, line.moved].join()));
      return all;
    });
  const [whole, ...none] = await paged(),
    twos = await paged(2);
  expect([none, whole!.length, twos.flat(), Math.max(...twos.map(page => page.length))]).toEqual([
    [],
    rows.length,
    whole!,
    2,
  ]);
  expect(await inside(() => countBooks(month))).toBe(rows.length);
  const later = await inside(async () => {
    const pages = bookPages(month, rows.length);
    await pages.next();
    return (await pages.next()).done;
  });
  expect(later).toBe(true);
  expect(await lines()).toEqual([
    ["month.file", "lena", false],
    ["month.file", "noor", false],
  ]);

  expect([
    (await save("kai")).response.status,
    (await save("noor", month, {})).response.status,
    (await save("noor", month, { save: true, more: 1 })).response.status,
  ]).toEqual([404, 400, 400]);
});

it("shows no month before there is any money", async () => {
  await books.clear();
  expect(await room()).toMatchObject({ month: null, past: [] });
  expect([await row("noor"), (await inside(() => rukenMoney())).spans]).toEqual([null, []]);
});
