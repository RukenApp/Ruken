import { afterAll, beforeAll, beforeEach, expect, it, setDefaultTimeout } from "bun:test";
import { payoutsOf } from "../../../src/features/money/adapters.ts";
import { addMonths, toMonth, type Month } from "../../../src/features/money/calendar.ts";
import { sendNext } from "../../../src/features/money/payday.ts";
import { askPool } from "../../../src/features/money/store/creator-pool.ts";
import { postDisputes } from "../../../src/features/money/store/disputes.ts";
import { gameMonth, gameShares, holdMoney, studioMonth } from "../../../src/features/money/store/holds.ts";
import { postPayments, postRefunds } from "../../../src/features/money/store/incoming.ts";
import { inLedger, openMonth, postEntry, type LedgerLine, type LedgerTx } from "../../../src/features/money/store/ledger.ts";
import { approvePayday, buildPayday, listOf, payeesOf, whoIsPaid } from "../../../src/features/money/store/payday.ts";
import { makeFinal, moneyPage, nextPay } from "../../../src/features/money/store/statements.ts";
import { asRequest, booksIn, moneyDay, takingsSaying } from "../../support/books.ts";
import { empty } from "../../support/empty.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { shownClip } from "../../support/posts.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

setDefaultTimeout(60_000);
const MARCH = toMonth("2027-03"), APRIL = toMonth("2027-04"), MAY = toMonth("2027-05");
const paid = "2027-03-12T18:00:00Z", back = "2027-04-11T17:59:59Z";
const at = (month: Month, day = 12) => new Date(`${month}-${day}T18:00:00Z`);
let database: TestDatabase, db: TestDatabase["prisma"], books: ReturnType<typeof booksIn>;
let creator: string, maker: string, game: string, clip: string, player: string, charge: string, sale: string;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  books = booksIn(db);
});
afterAll(async () => { await database?.stop(); });
beforeEach(async () => {
  await books.clear();
  await empty(db, "PoolAsk", "PlayerBrought", "StaffAsk", "PayoutPerson", "PayoutWay");
  creator = await books.person();
  maker = await books.person();
  game = await books.game(maker);
  clip = await shownClip(db as unknown as PrismaClient, creator, game);
  expect(await asRequest(db, () => askPool(maker, { percent: 20, clips: 70 }, new TestClock("2027-02-01T18:00:00Z")))).toMatchObject({ agreed: true });
});

const ledger = <T>(work: (tx: LedgerTx) => Promise<T>) => asRequest(db, () => inLedger(work));
const owed = async (id: string) => -((await books.accounts())[`maker:${id}:payable`] ?? 0) || 0;
const lines = async () => (await db.creatorLine.findMany({ orderBy: { period: "asc" } })).map(row => [row.period, row.kind, row.cents]);

async function close(period: Month) {
  await books.close(period);
  const entries = await db.journalEntry.count({ where: { period } }), now = at(addMonths(period, 1), 10);
  await db.monthCheck.create({ data: { period, entries, oursCents: 0n, theirsCents: 0n, waitingCents: 0n, waitingBackCents: 0n,
    goneCents: 0n, backCents: 0n, differences: [], agrees: true, byId: "staff", at: now } });
  return now;
}
async function finish(period: Month) {
  const now = await close(period);
  return ledger(tx => makeFinal(tx, period, now));
}

/** Two extras and one membership each make $11.08 per player. At 20% the payment's $1.88 limit wins. */
async function earned(count = 1, until = "2027-04-11T18:00:00Z") {
  const charges: string[] = [];
  for (let i = 0; i < count; i++) {
    player = await books.person();
    charge = await books.charge(paid, { userId: player, until });
    charges.push(charge);
    await db.playerBrought.create({ data: { playerUserId: player, gameId: game, postId: clip, at: new Date(paid) } });
    await books.played(player, game, "2027-03-13", 900);
    for (let j = 0; j < 2; j++) sale = await books.sale(game, maker, paid);
  }
  await asRequest(db, () => postPayments(moneyDay(takingsSaying(), at(APRIL, 10))));
  await finish(MARCH);
  expect(await owed(creator)).toBe(count * 188);
  return charges;
}

const postBack = () => asRequest(db, () => postRefunds(moneyDay(takingsSaying(), at(APRIL))));
async function refund() {
  await books.refund(charge, back);
  await postBack();
}
async function turn(state: "lost" | "won", month = APRIL, extra = false) {
  const answer = await asRequest(db, () => postDisputes(moneyDay({ ...takingsSaying(), disputes: async () => [{
    id: "case", paymentId: "pay-" + (extra ? sale : charge), cents: extra ? 499 : 999, feeCents: 0,
    reason: "fraudulent", openedAt: at(APRIL), respondBy: at(MAY), state,
  }] }, at(month))));
  expect(answer.posted).toBe(1);
}

it("a studio hold can take only the game's share less what its final gave creators, even after a change of deal", async () => {
  await earned();
  await asRequest(db, () => askPool(maker, { percent: 0, clips: 70 }, clockAt(12)));
  expect(await asRequest(db, () => gameShares(MARCH, { studio: maker, most: 1 }))).toMatchObject([{ cents: 282 }]);
  await ledger(async tx => {
    const share = await gameMonth(tx, maker, MARCH, game);
    expect(share).toMatchObject({ cents: 282n, left: 282n });
    expect(await share?.accounts()).toMatchObject([{ userId: player }]);
    const taken = await holdMoney(tx, { studio: maker, month: MARCH, game, people: [player], says: "plays", owed: 920 }, "staff", at(APRIL));
    expect(taken).toMatchObject({ cents: 282 });
    expect((await gameMonth(tx, maker, MARCH, game))?.left).toBe(0n);
    expect((await studioMonth(tx, maker, MARCH))?.owed).toBe(638);
  });
  expect(await owed(creator)).toBe(188);
});

it("writes one difference at each final through four turns, and no line while the month is open", async () => {
  await earned();
  for (let i = 0; i < 4; i++) {
    const month = addMonths(APRIL, i), lost = i % 2 === 0;
    await turn(lost ? "lost" : "won", month);
    expect(await db.creatorLine.count()).toBe(i);
    await finish(month);
    expect(await owed(creator)).toBe(lost ? 0 : 188);
    expect(await owed(maker)).toBe(lost ? 1108 : 920);
    const row = await db.creatorStatement.findFirstOrThrow({ where: { period: month } });
    const cents = lost ? -188 : 188;
    expect(row.document).toEqual({ month, creatorUserId: creator, cents, lines: [{ key: lost ? "players-back" : "players-again", players: "few", cents }] });
    const latest = await db.moneyBack.findFirstOrThrow({ orderBy: { turn: "desc" } });
    expect(await db.creatorLine.findFirst({ where: { period: month } })).toMatchObject({
      kind: lost ? "player_back" : "player_again", cents: 188, refId: latest.id,
    });
  }
  await finish(addMonths(APRIL, 4));
  expect(await db.creatorLine.count()).toBe(4);
});

it("uses the latest turn even in a later month, with no adjustment when a loss and a win cancel", async () => {
  await earned();
  await turn("lost");
  const now = await close(APRIL);
  await turn("won", MAY);
  await ledger(tx => makeFinal(tx, APRIL, now));
  expect(await lines()).toEqual([]);
  expect(await owed(creator)).toBe(188);
});

it("rolls the line back with its entry, then two finals post just once", async () => {
  await earned();
  await refund();
  const now = await close(APRIL);
  await expect(ledger(async tx => {
    await makeFinal(tx, APRIL, now);
    expect(await tx.creatorLine.count()).toBe(1);
    throw new Error("stopped before commit");
  })).rejects.toThrow("stopped before commit");
  expect(await lines()).toEqual([]);
  expect(await owed(creator)).toBe(188);
  const again = () => ledger(tx => makeFinal(tx, APRIL, now));
  await Promise.all([again(), again()]);
  expect(await lines()).toEqual([[APRIL, "player_back", 188]]);
  expect(await owed(creator)).toBe(0);
});

it("a new payment never replaces one that counted, even if the player then deletes their account", async () => {
  await earned();
  await refund();
  await books.charge("2027-04-12T12:00:00Z", { userId: player });
  await books.played(player, game, "2027-04-12", 900);
  await asRequest(db, () => postPayments(moneyDay(takingsSaying(), at(APRIL))));
  await db.user.update({ where: { id: player }, data: { status: "deleted" } });
  await finish(APRIL);
  expect(await lines()).toEqual([[APRIL, "player_back", 188]]);
  expect(await db.playerCounted.count()).toBe(1);
  expect(await owed(creator)).toBe(0);
});

it("a later take-down and a lost extra affect none of the creator's final pay", async () => {
  await earned();
  await db.creatorPost.update({ where: { id: clip }, data: { state: "taken_down", why: "other", downById: "staff", downAt: at(APRIL) } });
  await turn("lost", APRIL, true);
  await finish(APRIL);
  expect(await owed(maker)).toBe(601);
  await turn("won", MAY, true);
  await finish(MAY);
  expect(await owed(maker)).toBe(920);
  expect(await owed(creator)).toBe(188);
  expect(await lines()).toEqual([]);
});

const cleared = (id: string) => db.user.update({ where: { id }, data: { status: "deleted" } });
const leaving = (userId: string, lastDay: string) => db.moneyLeaving.create({ data: { userId, lastDay: new Date(lastDay), at: new Date(lastDay) } });
for (const who of ["maker", "creator"] as const) {
  it(`leaves a refund alone when the ${who} is gone before final`, async () => {
    await earned();
    await refund();
    if (who === "maker") await leaving(maker, "2027-03-31");
    else await cleared(creator);
    await finish(APRIL);
    expect(await lines()).toEqual([]);
    expect(await owed(creator)).toBe(188);
  });

  it(`settles while the ${who} is leaving, then leaves the loss in place after they are gone`, async () => {
    await earned();
    await turn("lost");
    await leaving(who === "maker" ? maker : creator, "2027-04-16");
    await finish(APRIL);
    await turn("won", MAY);
    if (who === "creator") await cleared(creator);
    await finish(MAY);
    expect(await lines()).toEqual([[APRIL, "player_back", 188]]);
    expect(await owed(creator)).toBe(0);
  });
}

/** The holds C7 will write. Each end says exactly where its cents went, independently of the final's calculation. */
async function hold(cents = 188) {
  return ledger(async tx => {
    const { id } = await tx.moneyHold.create({ data: { studioUserId: creator, period: MARCH, cents, says: "plays", byId: "staff", at: at(APRIL),
      parts: { create: { userId: creator, cents } }, creator: { create: { studioUserId: maker,
        players: { create: { gameId: game, playerUserId: player, cents } } } } } });
    await postEntry(tx, { key: `hold:${id}`, kind: "correction", period: await openMonth(tx, APRIL),
      lines: [[`maker:${creator}:payable`, BigInt(cents)], [`held:${id}`, -BigInt(cents)]] });
    return id;
  });
}
async function end(id: string, where: "paid" | "fake" | "fake_pool", returned = 0) {
  await ledger(async tx => {
    const period = await openMonth(tx, APRIL), now = at(period, 14), state = where === "paid" ? "paid" : "fake";
    const { cents } = await tx.moneyHold.update({ where: { id }, data: { state, askId: "asked-" + id, endedAt: now } });
    const kept = where === "paid" ? 0 : cents - returned;
    const moves: LedgerLine[] = [[`held:${id}`, BigInt(cents)], [`maker:${creator}:payable`, BigInt(kept - cents)]];
    if (where !== "paid" && kept) {
      await tx.creatorLine.create({ data: { creatorUserId: creator, studioUserId: maker, gameId: game, playerUserId: player,
        period, kind: where, refId: id, cents: kept, at: now } });
      moves.push([where === "fake" ? `studios:${period}` : `pool:premium:${period}`, -BigInt(kept)]);
    }
    await postEntry(tx, { key: `hold:${id}:${state}`, period, kind: "correction", lines: moves });
  });
}

for (const order of ["refund first", "hold first", "fake first", "let go", "studio fake", "studio fake first", "maker gone", "maker leaves later"] as const) {
  it(`returns $1.88 only once, ${order}`, async () => {
    await earned();
    const pool = order.startsWith("studio fake") || order === "maker gone";
    const beforeHold = order === "refund first" || order === "maker gone" || order === "maker leaves later" || order === "let go";
    const afterHold = order === "fake first" || order === "studio fake first";
    if (order === "maker gone") await leaving(maker, "2027-03-31");
    if (beforeHold) await refund();
    const id = await hold();
    if (!beforeHold && !afterHold) await refund();
    await end(id, pool ? "fake_pool" : order === "let go" ? "paid" : "fake");
    if (afterHold) await refund();
    if (order === "maker leaves later") await leaving(maker, "2027-03-31");
    await finish(APRIL);
    expect(await owed(creator)).toBe(0);
    expect(await owed(maker)).toBe(pool ? 920 : 1108);
    expect(await lines()).toEqual([[APRIL, pool ? "fake_pool" : order === "let go" ? "player_back" : "fake", 188]]);
    expect((await books.accounts())["pool:premium:2027-05"]).toBe(pool ? 282 : 470);
  });
}

it("a win after a loss and a fake finding never restores the fake player's pay", async () => {
  await earned();
  await turn("lost");
  await end(await hold(), "fake");
  await finish(APRIL);
  await turn("won", MAY);
  await finish(MAY);
  expect(await owed(creator)).toBe(0);
  expect(await owed(maker)).toBe(1108);
  expect(await lines()).toEqual([[APRIL, "fake", 188]]);
});

it("a hold ending after the creator leaves makes good only what the earlier statement took", async () => {
  await earned();
  const id = await hold();
  await refund();
  await finish(APRIL);
  expect(await owed(creator)).toBe(-188);
  await cleared(creator);
  await end(id, "fake", 188);
  await finish(MAY);
  expect(await owed(creator)).toBe(0);
  expect(await owed(maker)).toBe(1108);
  expect(await lines()).toEqual([[APRIL, "player_back", 188]]);
});

it("a reversal restores only genuine play across two partial fake holds, one before the loss and one after its line", async () => {
  await earned();
  await end(await hold(50), "fake");
  const second = await hold(30);
  await turn("lost");
  await finish(APRIL);
  expect(await owed(creator)).toBe(-30);
  await end(second, "fake", 30);
  await turn("won", MAY);
  await finish(MAY);
  expect(await owed(creator)).toBe(108);
  expect(await owed(maker)).toBe(1000);
  expect((await lines()).filter(([, kind]) => kind !== "fake")).toEqual([[APRIL, "player_back", 138], [MAY, "player_again", 108]]);
  await turn("lost", addMonths(MAY, 1));
  await finish(addMonths(MAY, 1));
  expect(await owed(creator)).toBe(0);
  expect(await owed(maker)).toBe(1108);
});

const clockAt = (day: number) => new TestClock(at(APRIL, day).toISOString());
async function ready(cents = 0, userId = creator) {
  const early = new Date("2027-03-20T18:00:00Z");
  await books.game(userId);
  await db.user.update({ where: { id: userId }, data: { adultOn: new Date("2015-01-01") } });
  await db.payoutPerson.create({ data: { userId, check: "passed", checkAt: early, tax: "done", taxAt: early } });
  await db.payoutWay.create({ data: { userId, kind: "bank", token: "fake-bank:" + userId, last4: "4417", addedAt: early } });
  if (cents) await ledger(async tx => {
    await postEntry(tx, { key: `fix:other:${userId}`, period: await openMonth(tx, APRIL), kind: "correction",
      lines: [["platform:costs", BigInt(cents)], [`maker:${userId}:payable`, -BigInt(cents)]] });
  });
}

const due = async (clock = clockAt(12)) => (await ledger(tx => payeesOf([creator], clock, tx))).get(creator)!.owedCents;
const page = (clock: TestClock, id = creator) => asRequest(db, () => moneyPage(id, { on: true, open: true }, clock));
const preview = (clock: TestClock) => ledger(tx => whoIsPaid(tx, MARCH, clock));
const list = (clock: TestClock) => ledger(async tx => {
  const now = new Date(clock.epochMs());
  const built = await buildPayday(tx, "ask", "staff", { readyCents: 100_000, heardAt: now }, clock);
  await tx.staffAsk.create({ data: { id: "ask", kind: "payday", why: "March is final.", askedById: "staff", askedAt: now,
    answer: "yes", answeredById: "second", answeredAt: now } });
  await approvePayday(tx, "ask", built, { userId: "second", alone: false }, clock);
  return built;
});

async function sent() {
  const root = { auth: { production: false } } as never, calls: [string, number][] = [];
  await asRequest(db, () => sendNext(root, clockAt(15), { ...payoutsOf(root), send: async ({ person, cents, key }) => {
    calls.push([person, cents]);
    return { sent: "fake:" + key };
  } }));
  return calls;
}

it("fourteen members pay on the 12th, count on the 10th, take it back on the 11th and bring no payday", async () => {
  const ids = await earned(14);
  await ready();
  expect(await owed(creator)).toBe(2632);
  expect(await due(clockAt(10))).toBe(0n);
  expect(listOf(MARCH, await preview(clockAt(10))).count).toBe(0);
  for (const id of ids) await books.refund(id, back);
  expect(await due()).toBe(0n);
  await postBack();
  expect(await due()).toBe(0n);
  await expect(list(clockAt(12))).rejects.toMatchObject({ problem: "nobody" });
  expect(await sent()).toEqual([]);
  await finish(APRIL);
  expect(await owed(creator)).toBe(0);
  expect((await db.creatorStatement.findFirstOrThrow({ where: { period: APRIL } })).document).toMatchObject({
    lines: [{ key: "players-back", players: 14, cents: -2632 }],
  });
});

it("one last-second refund waits once, from the request to the books, the page, the list and the send", async () => {
  await earned();
  await ready(3000);
  expect(await owed(creator)).toBe(3188);
  expect(await due(new TestClock(back))).toBe(3000n);
  await db.membershipRefundIntent.create({ data: { chargeId: charge, askedAt: new Date(back), line: {} } });
  expect(await due()).toBe(3000n);
  await books.refund(charge, back);
  await db.membershipRefundIntent.delete({ where: { chargeId: charge } });
  expect(await due()).toBe(3000n);
  await postBack();
  const clock = clockAt(12);
  expect((await page(clock))?.pay).toMatchObject({ state: "ready", cents: 3000 });
  expect(await asRequest(db, () => nextPay(creator, clock))).toMatchObject({ cents: 3000 });
  expect(await list(clock)).toMatchObject({ count: 1, totalCents: 3000n });
  expect(await sent()).toEqual([[creator, 3000]]);
  expect(await owed(creator)).toBe(188);
  expect(await due(clockAt(15))).toBe(0n);
  await finish(APRIL);
  expect(await owed(creator)).toBe(0);
});

it("checks the $25 after waiting, releases at the instant the days end and checks a later loss again at send", async () => {
  await earned();
  await ready(2400);
  expect((await preview(new TestClock(back))).find(row => row.userId === creator)).toMatchObject({ state: "small", owedCents: 2400n });
  expect(await list(clockAt(11))).toMatchObject({ count: 1, totalCents: 2588n });
  await turn("lost");
  expect(await sent()).toEqual([[creator, 2400]]);
});

it("keeps back only what an open hold left, and takes a partial fake finding off the future refund", async () => {
  await earned();
  await ready(3000);
  const id = await hold(50);
  expect(await due(clockAt(10))).toBe(3000n);
  await end(id, "fake");
  expect(await due(clockAt(10))).toBe(3000n);
  expect(await due()).toBe(3138n);
  await refund();
  expect(await due()).toBe(3000n);
  await finish(APRIL);
  expect(await due(new TestClock(at(MAY).toISOString()))).toBe(3000n);
});

it("reserves no refund that can never be taken after a maker is gone", async () => {
  await earned();
  await leaving(maker, "2027-03-31");
  expect(await due(clockAt(10))).toBe(188n);
  await refund();
  expect(await due()).toBe(188n);
});

it("after paid days end a refund waits only for the part outside an open hold", async () => {
  await earned();
  await ready(3000);
  await hold(50);
  await refund();
  expect(await owed(creator)).toBe(3138);
  expect(await due()).toBe(3000n);
});

it("cancelling a refund request after the last paid day releases the wait", async () => {
  await earned();
  await db.membershipRefundIntent.create({ data: { chargeId: charge, line: {}, askedAt: new Date(back) } });
  expect(await due()).toBe(0n);
  await db.membershipRefundIntent.delete({ where: { chargeId: charge } });
  expect(await due()).toBe(188n);
});

it("one payment returned settles two games independently", async () => {
  const second = await books.game(maker), other = await books.person();
  player = await books.person();
  charge = await books.charge(paid, { userId: player });
  for (const [gameId, who] of [[game, creator], [second, other]] as const) {
    const postId = await shownClip(db as unknown as PrismaClient, who, gameId);
    await db.playerBrought.create({ data: { playerUserId: player, gameId, postId, at: new Date(paid) } });
    await books.played(player, gameId, "2027-03-13", 900);
  }
  await asRequest(db, () => postPayments(moneyDay(takingsSaying(), at(APRIL, 10))));
  await finish(MARCH);
  expect([await owed(creator), await owed(other)]).toEqual([47, 47]);
  await refund();
  await finish(APRIL);
  const { id } = await db.moneyBack.findFirstOrThrow();
  expect(await db.creatorLine.count({ where: { refId: id, kind: "player_back", cents: 47 } })).toBe(2);
  expect([await owed(creator), await owed(other)]).toEqual([0, 0]);
});

it("leaves a person without a counted player byte-equal through somebody else's refund", async () => {
  await earned();
  const other = await books.person(), clock = clockAt(12);
  await ready(3000, other);
  const bytes = async () => {
    const row = (await preview(clock)).find(one => one.userId === other)!;
    expect(row).toMatchObject({ owedCents: 3000n, state: "ready" });
    return JSON.stringify([await page(clock, other), row, listOf(MARCH, [row])], (_, value) => typeof value === "bigint" ? String(value) : value);
  };
  const before = await bytes();
  await refund();
  expect(await bytes()).toBe(before);
  await list(clock);
  expect(await sent()).toEqual([[other, 3000]]);
});
