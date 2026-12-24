import { afterAll, beforeAll, beforeEach, describe, expect, it } from "bun:test";
import { toMonth, type Month } from "../../../src/features/money/calendar.ts";
import { broughtCents } from "../../../src/features/money/holds.ts";
import { endHold, gameMonth, heldMoney, holdMoney, HoldOver, holdsGo, studioMonth, type HoldEnd, type ToHold } from "../../../src/features/money/store/holds.ts";
import { postPayments, postRefunds } from "../../../src/features/money/store/incoming.ts";
import { inLedger, openMonth, postEntry, type LedgerTx } from "../../../src/features/money/store/ledger.ts";
import { poolOf } from "../../../src/features/money/store/months.ts";
import type { PayoutState } from "../../../src/lib/server/generated/prisma/client.ts";
import { asRequest, booksIn, moneyDay, takingsSaying } from "../../support/books.ts";
import { goesFinal, shared } from "../../support/final-month.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Every expected number was worked out apart from the code. The month is section 2.4's: ten members, 4,700 in the pool, and Pixel Fern's studio shared 85 and 15.
let database: TestDatabase, db: TestDatabase["prisma"], books: ReturnType<typeof booksIn>;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  books = booksIn(db);
}, 60_000);
afterAll(async () => { await database?.stop(); });
beforeEach(async () => { await books.clear(); });

const MARCH = toMonth("2027-03"), NOW = "2027-04-12T18:00:00Z", HOUR = 3600, WHY = "We're checking some plays. Your money is safe.";
const PLAYED = [[6, 2, 0], [20, 10, 0], [12, 0, 4], [12, 0, 0], [0, 18, 0], [0, 0, 2], [0, 0, 3], [0, 0, 5], [0, 0, 9], [0, 0, 0]] as const;
/** Everything of March is posted and its month closes on the 8th. `before` happens after that, and then it goes final on the 10th. */
async function march(before?: (charges: string[]) => Promise<unknown>) {
  const [fern, friend, hopper] = [await books.person(), await books.person(), await books.person()], [moss, bog, hop] = [await books.game(fern), await books.game(fern), await books.game(hopper)], members: string[] = [], charges: string[] = [];
  for (const [n, hours] of PLAYED.entries()) {
    const userId = await books.person();
    members.push(userId);
    charges.push(await books.charge("2027-03-05T18:00:00Z", { userId }));
    if (!n) await books.brought(userId, fern, "2027-03-05T18:00:00Z");
    for (const [at, game] of [moss, bog, hop].entries()) for (let day = 6, left = hours[at]!; left > 0; day++, left -= 3) await books.played(userId, game, `2027-03-${String(day).padStart(2, "0")}`, Math.min(left, 3) * HOUR);
  }
  for (let n = 0; n < 2; n++) await books.sale(moss, fern, "2027-03-06T18:00:00Z");
  await shared(db, fern, MARCH, { [fern]: 85, [friend]: 15 });
  await asRequest(db, () => postPayments(moneyDay(takingsSaying(), new Date("2027-04-01T18:00:00Z"))));
  await books.close(MARCH);
  await before?.(charges);
  await goesFinal(db, MARCH, new Date("2027-04-10T18:00:00Z"));
  return { fern, friend, hopper, moss, bog, hop, members, charges };
}
type Studio = Awaited<ReturnType<typeof march>>;
const inTurn = <T>(work: (tx: LedgerTx) => Promise<T>) => asRequest(db, () => inLedger(work));
const refund = async (charge: string, at: string) => { await books.refund(charge, at); await asRequest(db, () => postRefunds(moneyDay(takingsSaying(), new Date(at)))); };
const owedOf = async (studio: string, month: Month = MARCH) => (await inTurn(tx => studioMonth(tx, studio, month)))?.owed ?? 0;
/** Holds what a page that was read just now would ask for. */
const hold = async (studio: string, more: Partial<ToHold> = {}, now = NOW) => { const owed = await owedOf(studio, more.month); return inTurn(tx => holdMoney(tx, { studio, month: MARCH, game: null, people: null, says: WHY, owed, ...more }, "checker", new Date(now))); };
const held = async (...args: Parameters<typeof hold>) => { const made = await hold(...args); if (typeof made === "string") throw new Error(made); return made; };
const end = (id: string, how: HoldEnd, now = NOW) => inTurn(tx => endHold(tx, id, how, "ask", new Date(now)));
const payable = async (...people: string[]) => { const accounts = await books.accounts(); return people.map(id => -(accounts[`maker:${id}:payable`] ?? 0)); };
const partsOf = async (id: string) => Object.fromEntries((await db.moneyHoldPart.findMany({ where: { holdId: id } })).map(({ userId, cents }) => [userId, cents]));
let made = 0;
/** What a payday writes when it sends someone's money, and when that comes back. */
async function sent(userId: string, cents: number, state: PayoutState = "paid") {
  const id = "payout" + ++made, at = new Date(NOW);
  const { id: runId } = await db.payRun.create({ data: { kind: "makers", period: MARCH, state: "stopped", askId: id, count: 1, totalCents: BigInt(cents), listHash: "h", startsOn: at, createdById: "staff", createdAt: at } });
  await db.payout.create({ data: { id, runId, userId, wayId: "way", cents, sentCents: cents, state, sendingAt: at, createdAt: at } });
  const post = (key: string, sign: 1n | -1n) => inTurn(async tx => { await postEntry(tx, { key: `payout:${id}:${key}`, period: await openMonth(tx, toMonth("2027-04")), kind: "transfer", lines: [[`maker:${userId}:payable`, sign * BigInt(cents)], ["coinflow:held", -sign * BigInt(cents)]] }); });
  await post("start", 1n);
  return () => post("returned:1", -1n);
}
/** Each game's share now, with all that its accounts brought together. */
async function shares({ fern, hopper, moss, bog, hop }: Studio) {
  return Promise.all([[fern, moss], [fern, bog], [hopper, hop]].map(([studio, game]) => inTurn(async tx => {
    const { cents, weight, accounts } = (await gameMonth(tx, studio!, MARCH, game!))!, all = await accounts();
    return [Number(cents), all && Number(broughtCents(all.map(one => one.weight), { cents, weight })) >= Number(cents) - 1];
  })));
}
const ALL = [[1540, true], [822, true], [2103, true]];

describe("holding", () => {
  it("takes a whole studio's month from everyone who shares it, and changes no statement", async () => {
    const { fern, friend } = await march(), before = await db.statement.findMany(), { id, cents } = await held(fern);
    expect([cents, await partsOf(id), await payable(fern, friend)]).toEqual([3235, { [fern]: 2750, [friend]: 485 }, [0, 0]]);
    expect(await books.accounts(`hold:${id}`)).toEqual({ [`maker:${fern}:payable`]: 2750, [`maker:${friend}:payable`]: 485, [`held:${id}`]: -3235 });
    expect((await books.entries())[`hold:${id}`]).toBe("2027-04");
    expect(await db.statement.findMany()).toEqual(before);
    expect(await asRequest(db, () => heldMoney(new Date(NOW)))).toMatchObject([{ id, studioUserId: fern, period: MARCH, game: null, cents: 3235, says: WHY, byId: "checker", until: null }]);
  });

  it("takes one game's share by their percents, and nothing of another game's", async () => {
    const { fern, friend, moss } = await march(), { id, cents } = await held(fern, { game: moss });
    expect([cents, await partsOf(id), await payable(fern, friend)]).toEqual([1540, { [fern]: 1309, [friend]: 231 }, [1441, 254]]);
    expect(await hold(fern, { game: moss })).toBe("nothing");
  });

  it("takes only what the ticked accounts brought, rounded down", async () => {
    const { fern, friend, moss, members } = await march(), { id, cents } = await held(fern, { game: moss, people: [members[1]!] });
    expect([cents, await partsOf(id)]).toEqual([404, { [fern]: 343, [friend]: 61 }]);
    // Two together are rounded once.
    expect((await held(fern, { game: moss, people: [members[1]!, members[3]!] })).cents).toBe(929);
    // 1,540 less both, though the last one brought 407.
    expect((await held(fern, { game: moss, people: [members[2]!] })).cents).toBe(207);
    expect((await db.moneyHold.aggregate({ _sum: { cents: true } }))._sum.cents).toBe(1540);
  });

  it("never takes more than is still owed, and nothing that was sent", async () => {
    const { fern, friend } = await march();
    await sent(fern, 2000);
    const { id, cents } = await held(fern);
    expect([cents, await partsOf(id), await payable(fern, friend)]).toEqual([1235, { [fern]: 750, [friend]: 485 }, [0, 0]]);
  });

  it("leaves out whoever has no part in it", async () => {
    const { fern, friend } = await march();
    await sent(friend, 485);
    expect(await partsOf((await held(fern)).id)).toEqual({ [fern]: 2750 });
  });

  it.each([["on-way", "sending"], ["on-way", "sent"], ["sent", "paid"]] as const)("says %s when all of it is %s", async (says, state) => {
    const { hopper } = await march();
    await sent(hopper, 2103, state);
    expect(await hold(hopper)).toBe(says);
    expect(await db.moneyHold.count()).toBe(0);
  });

  it("can hold what a payout brought back", async () => {
    const { hopper } = await march(), returned = await sent(hopper, 2103, "returned");
    await returned();
    expect((await held(hopper)).cents).toBe(2103);
  });

  it("leaves another month's money alone", async () => {
    const { hopper } = await march();
    await sent(hopper, 2103);
    // May has 900 more for them, which is nothing of March's.
    await asRequest(db, () => inLedger(async tx => { await postEntry(tx, { key: `release:2027-04:${hopper}`, period: await openMonth(tx, toMonth("2027-04")), kind: "release", lines: [["studios:2027-04", 900n], [`maker:${hopper}:payable`, -900n]] }); }));
    expect(await hold(hopper)).toBe("sent");
    expect(await payable(hopper)).toEqual([900]);
  });

  it("holds nothing twice when one press comes twice, or two come at once", async () => {
    const { fern, moss, members } = await march(), owed = await owedOf(fern), press = () => hold(fern, { game: moss, people: [members[1]!], owed });
    const both = await Promise.all([press(), press()]);
    expect(both.filter(one => one === "moved")).toHaveLength(1);
    expect([await press(), await db.moneyHold.count()]).toEqual(["moved", 1]);
  });

  it("refuses a month that isn't final, a studio or a game with nothing in it, and an account that didn't play", async () => {
    const { fern, hopper, moss, hop, members } = await march();
    expect(await hold(fern, { month: toMonth("2027-04") })).toBe("not-final");
    expect(await hold(members[0]!)).toBe("not-final");
    expect(await hold(fern, { game: hop })).toBe("not-final");
    expect(await hold(hopper, { game: moss })).toBe("not-final");
    for (const people of [[members[4]!], [members[1]!, "nobody"]]) expect(await hold(fern, { game: moss, people })).toBe("moved");
    expect(await db.moneyHold.count()).toBe(0);
  });
});

describe("the month as it stood when it went final", () => {
  it("comes out the same after a payment of it was given back later", async () => {
    const all = await march();
    expect(await shares(all)).toEqual(ALL as never);
    await refund(all.charges[0]!, "2027-04-20T18:00:00Z");
    await refund(all.charges[1]!, "2027-04-20T18:00:00Z");
    expect(await shares(all)).toEqual(ALL as never);
    expect((await held(all.fern, { game: all.moss, people: [all.members[1]!] }, "2027-04-21T18:00:00Z")).cents).toBe(404);
  });

  it("comes out the same after one was given back on the 9th, before it went final", async () => {
    const all = await march(charges => refund(charges[1]!, "2027-04-09T18:00:00Z"));
    // March had closed, so the refund is April's and the pool of March still has that payment.
    expect(await shares(all)).toEqual(ALL as never);
    expect((await held(all.fern, { game: all.moss, people: [all.members[1]!] })).cents).toBe(404);
  });

  it("comes out the same when the maker of a game left, and can't be told when a member's plays are gone", async () => {
    const all = await march(), { fern, moss, members } = all;
    await db.moneyLeaving.create({ data: { userId: fern, lastDay: new Date("2027-04-11"), at: new Date(NOW) } });
    expect(await shares(all)).toEqual(ALL as never);
    await db.$transaction([db.$executeRaw`SET LOCAL session_replication_role = replica`, db.$executeRaw`DELETE FROM "PlayDay" WHERE "userId" = ${members[1]!}`]);
    expect(await hold(fern, { game: moss, people: [members[3]!] })).toBe("differs");
    // The whole share needs no plays.
    expect((await held(fern, { game: moss })).cents).toBe(1540);
  });
});

describe("ending one", () => {
  it("gives everyone their own part back, and it is owed again", async () => {
    const { fern, friend } = await march(), before = await books.accounts(), { id } = await held(fern);
    await end(id, "pay");
    expect([await books.accounts(), await payable(fern, friend), await owedOf(fern)]).toEqual([before, [2750, 485], 3235]);
    expect(await db.moneyHold.findUnique({ where: { id } })).toMatchObject({ state: "paid", askId: "ask", endedAt: new Date(NOW) });
    expect((await held(fern)).cents).toBe(3235);
  });

  it("puts money from fake plays into the open month's pool, for everyone", async () => {
    const { fern, moss } = await march(), { id } = await held(fern, { game: moss }), april = toMonth("2027-04"), before = (await inTurn(tx => poolOf(tx, april)));
    await books.close(april);
    expect(await asRequest(db, () => holdsGo(new Date("2027-05-09T18:00:00Z")))).toEqual({ payday: "2027-05-17", pool: toMonth("2027-05") });
    // April has closed, so it is May's though the clock may still say so.
    await end(id, "fake", "2027-04-30T18:00:00Z");
    expect(await books.accounts(`hold:${id}:fake`)).toEqual({ [`held:${id}`]: 1540, "pool:premium:2027-05": -1540 });
    const pool = await inTurn(tx => poolOf(tx, toMonth("2027-05")));
    expect([before.cameBackCents, pool.poolCents, pool.cameBackCents]).toEqual([0n, 1540n, 1540n]);
    // It never comes back to them, so this game has nothing left to hold.
    expect([await hold(fern, { game: moss }), await owedOf(fern)]).toEqual(["nothing", 1695]);
  });

  it("happens once, also when two end it at the same time", async () => {
    const { fern } = await march(), { id } = await held(fern), ends = await Promise.allSettled([end(id, "pay"), end(id, "fake")]);
    expect(ends.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
    expect((ends.find(({ status }) => status === "rejected") as PromiseRejectedResult).reason).toBeInstanceOf(HoldOver);
    expect((await books.accounts())[`held:${id}`]).toBeUndefined();
    for (const how of ["pay", "fake"] as const) await expect(end(id, how)).rejects.toThrow(HoldOver);
  });

  it("says the payday after when the next one has its list already", async () => {
    await march();
    const go = () => asRequest(db, () => holdsGo(new Date(NOW)));
    expect(await go()).toEqual({ payday: "2027-04-15", pool: toMonth("2027-04") });
    await db.payRun.create({ data: { kind: "makers", period: MARCH, state: "asked", askId: "list", count: 1, totalCents: 1n, listHash: "h", startsOn: new Date("2027-04-15"), createdById: "staff", createdAt: new Date(NOW) } });
    expect((await go()).payday).toBe("2027-05-17");
  });
});
