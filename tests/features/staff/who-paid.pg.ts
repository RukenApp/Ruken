import { afterAll, beforeAll, beforeEach, describe, expect, it } from "bun:test";
import { addMonths } from "../../../src/features/money/calendar.ts";
import { confirmWay } from "../../../src/features/money/store/ways.ts";
import type { WhoRow } from "../../../src/features/staff/rooms/who-paid.browser.ts";
import { paydayRoom, staffLoad, whoRoom, whoRow, type Access } from "../../../src/features/staff/staff.ts";
import { systemClock } from "../../../src/lib/clock.ts";
import { asRequest, booksIn } from "../../support/books.ts";
import type { PaydayLookRow } from "../../../src/features/staff/rooms/payday.browser.ts";
import { sealKey } from "../../support/code-app.ts";
import { empty } from "../../support/empty.ts";
import { finalMonth, heldOf } from "../../support/final-month.ts";
import { beforeTheTenth, lastMonth, listed, owing, payee, walletOf } from "../../support/payday.ts";
import { atWork } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Who can be paid, what Payday says to look at first, and asking someone whether their new wallet is theirs.
const origin = "http://localhost:5173",
  crew = { ava: "owner", noor: "money", lena: "read_only", kai: "help" } as const;
type Who = keyof typeof crew;
const people = Object.keys(crew) as Who[],
  idOf = (who: Who) => ("whopaid" + who).padEnd(24, "0");
let database: TestDatabase, db: TestDatabase["prisma"], here: Record<Who, Awaited<ReturnType<typeof atWork>>>;
const root = {
  auth: { baseURL: origin, secret: "test", production: false },
  staff: { sealKey },
} as unknown as App.Locals["root"];
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  for (const who of people) await db.user.create({ data: { id: idOf(who), name: who, email: who + "@example.test" } });
}, 60_000);
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  await db.rateLimit.deleteMany();
  await empty(db, "StaffRecord");
  await db.payoutWay.deleteMany();
  here = {} as typeof here;
  for (const who of people) here[who] = await atWork(db, idOf(who), crew[who]);
});

const LAST = lastMonth(),
  FRESH = "Someone changed this while you had it open. This is how it is now.",
  ALREADY = "We asked them already.";
const event = (who: Who, params: object, body?: object) =>
  ({
    params,
    url: new URL(origin),
    locals: { root, viewer: { userId: idOf(who), name: who }, staff: here[who] },
    request: new Request(origin, {
      method: body ? "POST" : "GET",
      body: body && JSON.stringify(body),
      headers: { origin, "content-type": "application/json" },
    }),
  }) as never;
const reads = <T>(who: Who, read: (access: Access) => Promise<T>) =>
  asRequest(db, () => staffLoad(event(who, {}), "money_see", read));
const page = (who: Who = "noor") => reads(who, access => whoRoom(access)),
  payday = (who: Who = "noor") => reads(who, access => paydayRoom(access));
async function ask(
  who: Who,
  id: string,
  body: object = { ask: true },
): Promise<{ status: number; says?: string; why?: string }> {
  const { POST } = await import("../../../src/routes/api/staff/money/people/[id=id]/confirm/+server.ts");
  const response = await asRequest(db, async () => POST(event(who, { id }, body))),
    raw = await response.text();
  return { status: response.status, ...(raw ? (JSON.parse(raw) as { says?: string; why?: string }) : {}) };
}
const lines = async () =>
  (await db.staffRecord.findMany({ orderBy: { at: "asc" } })).map(
    ({ action, room, actorId, subjectKind, subjectId }) => [
      action,
      room,
      people.find(who => idOf(who) === actorId),
      subjectKind,
      subjectId,
    ],
  );
const short = (rows: WhoRow[]) => rows.map(({ id, cents, why }) => [id, cents, why]);

describe("the list", () => {
  it("has everyone who is owed money once, and counts them as Payday and the money page do", async () => {
    await owing(
      db,
      ["fern", 90_000],
      ["moss", 40_000],
      ["never", 4_000],
      ["lost", 3_000],
      ["left", 700],
      ["tiny", 500],
      ["owes", -500],
    );
    await db.payoutPerson.update({ where: { userId: "lost" }, data: { tax: "fix" } });
    await db.payoutPerson.update({ where: { userId: "never" }, data: { check: "none" } });
    await db.payoutWay.deleteMany({ where: { userId: "left" } });
    await db.user.update({ where: { id: "left" }, data: { status: "deleted" } });
    // The money page has no such row while nobody ever paid.
    await db.moneyIn.create({
      data: {
        kind: "membership",
        sourceId: "who-paid",
        paymentId: "who-paid",
        period: addMonths(LAST, 1),
        cents: 999,
        taxCents: 0,
        feeCents: 59,
        makersCents: 470,
        rukenCents: 470,
        rules: 1,
        at: new Date(),
      },
    });
    const { tabs, owes, ...view } = await page();
    expect(view).toEqual({ month: LAST, next: addMonths(LAST, 1), least: 2_500, opens: true, holds: true });
    expect(Object.fromEntries(Object.entries(tabs).map(([tab, rows]) => [tab, short(rows)]))).toEqual({
      ready: [
        ["fern", 90_000, "ready"],
        ["moss", 40_000, "ready"],
      ],
      cant: [
        ["never", 4_000, "check-no"],
        ["lost", 3_000, "tax"],
      ],
      small: [["tiny", 500, "small"]],
      held: [],
      gone: [["left", 700, expect.any(String)]],
    });
    expect([tabs.cant.map(({ unchecked }) => unchecked), tabs.gone[0]!.name, short(owes)]).toEqual([
      [true, false],
      null,
      [["owes", -500, "owes"]],
    ]);
    const { owed } = await payday();
    expect([owed!.cant, owed!.small, await asRequest(db, () => whoRow())]).toEqual([
      { n: 2, cents: 7_000 },
      { n: 1, cents: 500 },
      { n: 2, cents: 7_000 },
    ]);
    // The bank or wallet itself is on neither page.
    await walletOf(db, "moss");
    expect(JSON.stringify([await page(), await payday()])).not.toMatch(/fake-bank|way-of|0x0/);
  });

  it("has held money by itself, for each of those who share it", async () => {
    const month = await finalMonth(db),
      before = await page();
    expect(before.tabs.cant.map(({ id }) => id)).toContain(month.studio);
    await heldOf(db, month);
    const { tabs } = await page();
    expect(short(tabs.held)).toEqual([
      [month.studio, 705, "nothing"],
      [month.sharer, 470, "nothing"],
    ]);
    expect([...tabs.small, ...tabs.cant, ...tabs.ready].map(({ id }) => id)).not.toContain(month.studio);
  });

  it("has nobody while no month is final, and isn't there for someone with no money room", async () => {
    await booksIn(db).clear();
    expect(await page()).toMatchObject({
      month: null,
      tabs: { cant: [], small: [], held: [], ready: [], gone: [] },
      owes: [],
    });
    expect(await asRequest(db, () => whoRow())).toBeNull();
    await expect(page("kai")).rejects.toMatchObject({ status: 404 });
  });
});

describe("asking whether a wallet is theirs", () => {
  it("keeps them off the payday until they say yes", async () => {
    await owing(db, ["fern", 90_000], ["moss", 40_000]);
    const way = await walletOf(db, "fern"),
      wallet = {
        kind: "wallet",
        id: "fern",
        name: "fern",
        handle: null,
        at: beforeTheTenth(2).toISOString(),
        first: false,
        not: null,
      };
    expect([(await payday()).look, (await payday("lena")).look]).toEqual([
      [{ ...wallet, ask: true }],
      [{ ...wallet, ask: false }],
    ] as never);
    expect([(await page()).tabs.ready[0], (await page("lena")).tabs.ready[0]]).toMatchObject([
      { id: "fern", ask: true },
      { id: "fern", ask: false },
    ]);
    // Someone who may only read can't ask, and a wrong body asks nothing.
    expect([
      (await ask("lena", "fern")).status,
      (await ask("noor", "fern", { ask: false })).status,
      await lines(),
    ]).toEqual([404, 400, []]);

    expect(await ask("noor", "fern")).toEqual({ status: 200, why: "confirm" });
    expect(await lines()).toEqual([["money.confirm", "money", "noor", "account", "fern"]]);
    const asked = await payday();
    expect([short((await page()).tabs.cant), asked.look, asked.next!.count]).toEqual([
      [["fern", 90_000, "confirm"]],
      [],
      1,
    ]);
    expect(await ask("ava", "fern")).toEqual({ status: 409, says: ALREADY });
    expect(await lines()).toHaveLength(1);

    await db.session.create({
      data: { id: "fern-session", userId: "fern", token: "fern-session", expiresAt: new Date(Date.now() + 3600_000) },
    });
    expect(await asRequest(db, () => confirmWay({ userId: "fern", sessionId: "fern-session" }, way, systemClock))).toBe(
      true,
    );
    const sure = await payday();
    expect([(await page()).tabs.ready[0], sure.look, sure.next!.count]).toMatchObject([
      { id: "fern", why: "ready", ask: false },
      [],
      2,
    ]);
  });

  it("asks once when two people press at the same moment", async () => {
    await owing(db, ["fern", 90_000]);
    await walletOf(db, "fern");
    expect((await Promise.all([ask("noor", "fern"), ask("ava", "fern")])).map(({ status }) => status).sort()).toEqual([
      200, 409,
    ]);
    expect(await lines()).toHaveLength(1);
  });

  const wallet = (id: string, days?: number) => walletOf(db, id, days);
  it.each<[string, string, (id: string) => Promise<unknown>]>([
    ["is paid to a bank", FRESH, async () => {}],
    [
      "saved a bank after it",
      FRESH,
      async id => {
        await wallet(id, 5);
        await db.payoutWay.create({
          data: { userId: id, kind: "bank", token: "fake-bank:newer", last4: "1177", addedAt: beforeTheTenth(3) },
        });
      },
    ],
    [
      "had that wallet refused",
      FRESH,
      async id => db.payoutWay.update({ where: { id: await wallet(id) }, data: { refusedAt: new Date() } }),
    ],
    [
      "is under 18",
      FRESH,
      async id => {
        await wallet(id);
        await db.user.update({ where: { id }, data: { adultOn: new Date("2099-01-01") } });
      },
    ],
    [
      "is suspended",
      FRESH,
      async id => {
        await wallet(id);
        await db.accountHold.create({
          data: { userId: id, kind: "for_good", reason: "scam", fromAt: new Date(0), madeById: idOf("ava") },
        });
      },
    ],
    [
      "is leaving",
      FRESH,
      async id => {
        await wallet(id);
        await db.moneyLeaving.create({ data: { userId: id, lastDay: new Date("2099-01-01"), at: new Date() } });
      },
    ],
    [
      "was asked before",
      ALREADY,
      async id => db.payoutWay.update({ where: { id: await wallet(id) }, data: { confirmAskedAt: new Date() } }),
    ],
    [
      "was asked before and said yes",
      ALREADY,
      async id =>
        db.payoutWay.update({
          where: { id: await wallet(id) },
          data: { confirmAskedAt: new Date(Date.now() - 1000), confirmedAt: new Date() },
        }),
    ],
  ])("asks nothing of someone who %s", async (what, says, change) => {
    const id = "cant-" + what.replaceAll(/\W/g, "-");
    await owing(db, [id, 50_000]);
    await change(id);
    const before = await db.payoutWay.findMany({ orderBy: { id: "asc" } }),
      { tabs } = await page();
    expect(
      Object.values(tabs)
        .flat()
        .find(one => one.id === id)?.ask,
    ).toBe(false);
    expect(await ask("noor", id)).toEqual({ status: 409, says });
    expect([await db.payoutWay.findMany({ orderBy: { id: "asc" } }), await lines()]).toEqual([before, []]);
  });

  it("says that nobody is there", async () =>
    expect(await ask("noor", "nobody".padEnd(24, "0"))).toEqual({ status: 404 }));

  it.each([
    ["bank", "This payday still goes to their bank."],
    ["usdc", "This payday still goes to the wallet they had before."],
  ] as const)(
    "asks about no wallet that came too late for this payday, which still goes to the %s",
    async (still, says) => {
      await owing(db, ["fern", 90_000]);
      if (still === "usdc") {
        await db.payoutWay.deleteMany({ where: { userId: "fern" } });
        await wallet("fern", 20);
      }
      await wallet("fern", -1);
      expect([(await page()).tabs.ready[0], (await payday()).look]).toMatchObject([
        { id: "fern", why: "ready", ask: false, not: still },
        [],
      ]);
      expect(await ask("noor", "fern")).toEqual({ status: 409, says });
      expect([await db.payoutWay.count({ where: { confirmAskedAt: { not: null } } }), await lines()]).toEqual([0, []]);
    },
  );

  it("answers how they stand now, when something else keeps them from being paid too", async () => {
    await owing(db, ["fern", -500], ["moss", 40_000]);
    await wallet("fern");
    expect(await ask("noor", "fern")).toEqual({ status: 200, why: "owes" });
  });

  it("lets nobody ask about their own wallet, unless nobody else can", async () => {
    const own = idOf("noor"),
      row = (who: Who) => page(who).then(({ tabs }) => tabs.ready[0]),
      look = (who: Who) => payday(who).then(({ look }) => look![0]);
    await owing(db, [own, 90_000]);
    await wallet(own);
    expect([await row("noor"), await look("noor"), await row("ava"), await look("ava")]).toMatchObject([
      { ask: false, not: "own" },
      { ask: false, not: "own" },
      { ask: true, not: null },
      { ask: true, not: null },
    ]);
    expect(await ask("noor", own)).toEqual({
      status: 409,
      says: "It's your own wallet, so someone else on staff asks.",
    });
    expect([await lines(), await db.payoutWay.count({ where: { confirmAskedAt: { not: null } } })]).toEqual([[], 0]);
    await db.staffMember.updateMany({ where: { userId: { not: own } }, data: { pausedAt: new Date() } });
    expect([await row("noor"), await look("noor")]).toMatchObject([
      { ask: true, not: null },
      { ask: true, not: null },
    ]);
    expect((await ask("noor", own)).status).toBe(200);
    expect(await db.staffRecord.findMany({ select: { actorId: true, subjectId: true, doneAlone: true } })).toEqual([
      { actorId: own, subjectId: own, doneAlone: true },
    ]);
  });
});

describe("what Payday says to look at first", () => {
  it("names a wallet of the last 14 days before the 10th, and says when it is their first way", async () => {
    await owing(db, ["fern", 90_000], ["moss", 40_000], ["reed", 30_000]);
    await db.payoutWay.deleteMany({ where: { userId: "fern" } });
    await walletOf(db, "fern", 1);
    await walletOf(db, "moss", 14);
    await walletOf(db, "reed", 15);
    expect((await payday()).look).toMatchObject([
      { kind: "wallet", id: "fern", first: true },
      { kind: "wallet", id: "moss", first: false },
    ]);
    expect((await page()).tabs.ready.map(({ id, ask }) => [id, ask])).toEqual([
      ["fern", true],
      ["moss", true],
      ["reed", false],
    ]);
  });

  it("says why nobody can ask about a wallet it names, and whose money to hold instead", async () => {
    await owing(db, ["maple", 90_000], ["aspen", 40_000]);
    await db.makerPage.upsert({
      where: { userId: "maple" },
      create: { userId: "maple", handle: "maple-of-payday", name: "Maple" },
      update: {},
    });
    await walletOf(db, "maple", 2);
    await walletOf(db, "aspen", 3);
    // Maple's own page asks about the bank they saved since, and Aspen has no page to say yes on once they are leaving.
    await db.payoutWay.create({
      data: { userId: "maple", kind: "bank", token: "fake-bank:newer", last4: "1177", addedAt: beforeTheTenth(-1) },
    });
    await db.moneyLeaving.create({ data: { userId: "aspen", lastDay: new Date("2099-01-01"), at: new Date() } });
    expect((await payday()).look).toMatchObject([
      { id: "maple", ask: false, not: "newer", handle: "maple-of-payday" },
      { id: "aspen", ask: false, not: "leaving", handle: null },
    ]);
    expect((await page()).tabs.ready.map(({ id, ask }) => [id, ask])).toEqual([
      ["maple", false],
      ["aspen", false],
    ]);
  });

  it("goes by the list that waits for its yes, also when somebody was asked about their wallet since", async () => {
    await owing(db, ["fern", 90_000], ["moss", 40_000]);
    await walletOf(db, "fern");
    await listed(db, idOf("ava"));
    expect((await payday()).look).toMatchObject([{ id: "fern", ask: true, not: null }]);
    expect((await ask("noor", "fern")).status).toBe(200);
    expect(await payday()).toMatchObject({ state: "asked", look: [{ id: "fern", ask: false, not: "confirm" }] });
  });

  it("only counts a game whose money is partly the reader's own, while somebody else can look", async () => {
    const own = idOf("noor"),
      month = await finalMonth(db, { friend: own }),
      games = (look: PaydayLookRow[] | null) => look!.filter(({ kind }) => kind === "young" || kind === "own");
    await payee(db, "fern");
    await booksIn(db).final(addMonths(month.month, -1), ["fern", 50_000]);
    const mine = await payday();
    expect(games(mine.look)).toMatchObject([
      { kind: "own", n: 1 },
      { kind: "young", id: month.theirs },
    ]);
    expect(JSON.stringify(mine)).not.toContain(month.game);
    expect(
      games((await payday("ava")).look)
        .map(({ id }) => id)
        .sort(),
    ).toEqual([month.game, month.theirs].sort());
    await db.staffMember.updateMany({ where: { userId: { not: own } }, data: { pausedAt: new Date() } });
    expect(
      games((await payday()).look)
        .map(({ id }) => id)
        .sort(),
    ).toEqual([month.game, month.theirs].sort());
  });

  it("names someone who gets over five times their last pay, and nobody who never got any", async () => {
    await owing(db, ["fern", 50_001], ["moss", 50_000], ["reed", 90_000]);
    const at = new Date(Date.now() - 40 * 864e5),
      period = addMonths(LAST, -1);
    await db.payRun.create({
      data: {
        kind: "makers",
        period,
        state: "done",
        askId: "ask-before",
        count: 2,
        totalCents: 20_000n,
        listHash: "h",
        startsOn: at,
        createdById: "staff",
        createdAt: at,
        approvedAt: at,
        endedAt: at,
        payouts: {
          create: ["fern", "moss"].map(userId => ({
            userId,
            wayId: "way-of-" + userId,
            cents: 10_000,
            sentCents: 10_000,
            state: "paid" as const,
            providerId: "co-before-" + userId,
            sendingAt: at,
            sentAt: at,
            paidAt: at,
            createdAt: at,
          })),
        },
      },
    });
    expect((await payday()).look).toEqual([{ kind: "big", id: "fern", name: "fern", cents: 50_001 }]);
  });

  it("names a game when over half of its paid hours came from new accounts, until its share was held", async () => {
    const month = await finalMonth(db);
    // Somebody has to be on the list, and this month's shares are too small for one.
    await payee(db, "fern");
    await booksIn(db).final(addMonths(month.month, -1), ["fern", 50_000]);
    const young = async () =>
        (await payday())
          .look!.filter(({ kind }) => kind === "young")
          .map(({ id }) => id)
          .sort(),
      both = [month.game, month.theirs].sort();
    expect(await young()).toEqual(both);
    const { amountCents } = await db.poolShare.findFirstOrThrow({ where: { gameId: month.theirs, kind: "play" } });
    expect((await payday()).look).toContainEqual({
      kind: "young",
      id: month.theirs,
      name: "A game",
      cents: Number(amountCents),
    });
    // Three of the four hours are now of an old account.
    await db.user.update({ where: { id: month.one }, data: { createdAt: new Date("2020-01-01") } });
    expect(await young()).toEqual([month.theirs]);
    await db.user.update({ where: { id: month.one }, data: { createdAt: new Date() } });
    await heldOf(db, month);
    expect(await young()).toEqual([month.theirs]);
  });

  it("says that nothing looks odd, and nothing at all without a list", async () => {
    await owing(db, ["fern", 90_000]);
    expect((await payday()).look).toEqual([]);
    await owing(db, ["tiny", 500]);
    expect((await payday()).look).toBeNull();
  });
});
