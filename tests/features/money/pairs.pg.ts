import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { paydayOf, toMonth, type Month } from "../../../src/features/money/calendar.ts";
import { readStatement } from "../../../src/features/money/store/statements.ts";
import { moneyWorld } from "../../support/money-world.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// What each unit does alone has tests of its own. Here two of them meet: money that is held, a payout that came back, a fix, a dispute that is turned
// round, shares that changed, and an account that is gone. Every expected number was worked out apart from the code.

let database: TestDatabase, db: TestDatabase["prisma"], world: ReturnType<typeof moneyWorld>;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  world = moneyWorld(db);
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

const [MARCH, APRIL, MAY] = ["2027-03", "2027-04", "2027-05"].map(toMonth) as [Month, Month, Month];
/**
 * March made a studio $100.00: one sale, and the rest by a fix. It is final since 10 April, and it is shared 60 and 40, so 6,000 of it is
 * the maker's and 4,000 the friend's.
 */
async function march() {
  await world.begin("2027-03-05T18:00:00Z");
  const maker = await world.payee(),
    friend = await world.payee(),
    game = await world.books.game(maker),
    sale = await world.sale(maker, game);
  await world.fix(maker, 9681);
  await world.shares(maker, MARCH, { [maker]: 60, [friend]: 40 });
  await goesFinal(MARCH);
  return { maker, friend, game, sale };
}
/** Time goes on to the 10th after a month, and it is final. */
async function goesFinal(month: Month) {
  world.to({ [MARCH]: "2027-04-10", [APRIL]: "2027-05-10", [MAY]: "2027-06-10" }[month]!);
  await world.final(month);
}
/** Time goes on to a month's payday, which pays everyone it can. The provider says at once that it was handed over, but for whoever is in `but`. */
async function payday(month: Month, but: string[] = []) {
  world.to(paydayOf(month));
  expect(await world.lists(month)).toBe(true);
  const out = await world.sends();
  for (const [userId, id] of Object.entries(out))
    await world.moves(id, ...(but.includes(userId) ? (["sent"] as const) : (["sent", "paid"] as const)));
  return out;
}
const held = async (studio: string, month = MARCH) => {
  const hold = await world.hold(studio, month);
  if (!("id" in hold) || !hold.id) throw new Error(JSON.stringify(hold));
  return hold.id;
};
const PAID = (month: Month) => ({
  money: ["paid", paydayOf(month)],
  statement: { paid: paydayOf(month), coming: null, fake: 0, mine: null },
});
const WAITS = (coming: Month) => ({
  money: ["final", null],
  statement: { paid: null, coming: paydayOf(coming), fake: 0, mine: null },
});

describe("a payout that came back", () => {
  it("is owed again for its own month, also when a later month was paid meanwhile", async () => {
    const { maker, friend } = await march(),
      first = await payday(MARCH);
    await world.fix(maker, 10_000);
    await goesFinal(APRIL);
    await payday(APRIL);
    expect([await world.reads(maker, maker, MARCH), await world.reads(maker, maker, APRIL)]).toMatchObject([
      { owed: 0, ...PAID(MARCH) },
      PAID(APRIL),
    ]);
    world.to("2027-05-20");
    await world.moves(first[maker]!, "returned");
    // April's pay had nothing of March's in it.
    expect([await world.reads(maker, maker, MARCH), await world.reads(maker, maker, APRIL)]).toMatchObject([
      { owed: 6000, ...WAITS(MAY) },
      PAID(APRIL),
    ]);
    expect(await world.reads(friend, maker, MARCH)).toMatchObject({ owed: 0, ...PAID(MARCH) });
    await goesFinal(MAY);
    await payday(MAY);
    expect([await world.reads(maker, maker, MARCH), await world.reads(maker, maker, APRIL)]).toMatchObject([
      { owed: 0, ...PAID(MAY) },
      PAID(APRIL),
    ]);
  });

  it("isn't paid by a later pay while nobody knows yet whether it arrived", async () => {
    const { maker } = await march(),
      first = await payday(MARCH, [maker]);
    await world.fix(maker, 10_000);
    await goesFinal(APRIL);
    await payday(APRIL);
    expect([await world.reads(maker, maker, MARCH), await world.reads(maker, maker, APRIL)]).toMatchObject([
      { owed: 0, money: ["final", null], statement: { paid: null, coming: null } },
      PAID(APRIL),
    ]);
    world.to("2027-05-20");
    await world.moves(first[maker]!, "paid");
    expect((await world.reads(maker, maker, MARCH)).money).toEqual(["paid", "2027-05-20"]);
  });

  it("is owed again less what a fix took meanwhile", async () => {
    const { maker, friend } = await march(),
      first = await payday(MARCH);
    await world.fix(maker, -2000, MARCH);
    await world.moves(first[maker]!, "returned");
    await goesFinal(APRIL);
    // The friend has their 4,000, so they owe their part of it to a later month.
    expect(await world.owed(maker, friend)).toEqual([4800, -800]);
    await payday(APRIL);
    expect(await world.owed(maker, friend)).toEqual([0, -800]);
    expect([await world.reads(maker, maker, MARCH), await world.reads(maker, maker, APRIL)]).toMatchObject([
      PAID(APRIL),
      { money: ["final", null], statement: { paid: null, coming: null } },
    ]);
  });

  it("is owed again less what a lost dispute took, and whole once that is turned round", async () => {
    const { maker, friend, sale } = await march(),
      first = await payday(MARCH);
    await world.bank(sale, "lost");
    await world.moves(first[maker]!, "returned");
    await goesFinal(APRIL);
    expect(await world.owed(maker, friend)).toEqual([5809, -128]);
    await world.bank(sale, "won");
    await goesFinal(MAY);
    expect(await world.owed(maker, friend)).toEqual([6000, 0]);
    expect(await world.reads(maker, maker, MARCH)).toMatchObject({ owed: 6000, ...WAITS(MAY) });
  });

  it("is still theirs, and paid, once they share the studio no more", async () => {
    const { maker, friend } = await march(),
      first = await payday(MARCH);
    await world.shares(maker, MAY, { [maker]: 100 });
    await world.moves(first[friend]!, "returned");
    await goesFinal(APRIL);
    world.to("2027-05-11");
    expect(await world.reads(friend, maker, MARCH)).toMatchObject({ owed: 4000, ...WAITS(APRIL) });
    await payday(APRIL);
    expect(await world.reads(friend, maker, MARCH)).toMatchObject({ owed: 0, ...PAID(APRIL) });
  });
});

describe("money that is held", () => {
  it("is paid with the rest when it was let go between the list and the send", async () => {
    const { maker } = await march();
    await world.lists(MARCH);
    await world.end(await held(maker), "pay");
    world.to(paydayOf(MARCH));
    for (const id of Object.values(await world.sends())) await world.moves(id, "sent", "paid");
    expect(await world.reads(maker, maker, MARCH)).toMatchObject({ owed: 0, held: 0, ...PAID(MARCH) });
  });

  it("waits for the next pay when the list was made while it was held", async () => {
    const { maker } = await march();
    await world.fix(maker, 10_000);
    const hold = await held(maker);
    await goesFinal(APRIL);
    await world.lists(APRIL);
    await world.end(hold, "pay");
    world.to(paydayOf(APRIL));
    for (const id of Object.values(await world.sends())) await world.moves(id, "sent", "paid");
    // The list had April's 6,000, and a send never goes above its list.
    expect([await world.reads(maker, maker, MARCH), await world.reads(maker, maker, APRIL)]).toMatchObject([
      { owed: 6000, held: 0, money: ["part", null], statement: { paid: null, mine: "part" } },
      PAID(APRIL),
    ]);
  });

  it("reads as paid on the day it was, and not on a payday that went without it", async () => {
    const { maker } = await march(),
      hold = await held(maker);
    await world.fix(maker, 10_000);
    await goesFinal(APRIL);
    await payday(APRIL);
    await world.end(hold, "pay");
    expect(await world.reads(maker, maker, MARCH)).toMatchObject({
      owed: 6000,
      money: ["part", null],
      statement: { paid: null, mine: "part" },
    });
    await goesFinal(MAY);
    await payday(MAY);
    expect([await world.reads(maker, maker, MARCH), await world.reads(maker, maker, APRIL)]).toMatchObject([
      { owed: 0, ...PAID(MAY) },
      PAID(APRIL),
    ]);
  });

  it("isn't touched by a fix, also by one that puts right that its plays were called fake", async () => {
    const { maker, friend } = await march(),
      hold = await held(maker);
    await world.fix(maker, -1000, MARCH);
    expect((await world.books.accounts())[`held:${hold}`]).toBe(-10_000);
    await world.end(hold, "fake");
    await world.fix(maker, 10_000, MARCH);
    await goesFinal(APRIL);
    // Nobody played, so what went back to April's pool goes on to May's.
    expect(await world.books.accounts()).toEqual({
      "coinflow:held": 455,
      "platform:revenue:extras": -136,
      "platform:costs": 18_681,
      "pool:premium:2027-05": -10_000,
      [`maker:${maker}:payable`]: -5400,
      [`maker:${friend}:payable`]: -3600,
    });
    expect([await world.reads(maker, maker, MARCH), await world.reads(maker, maker, APRIL)]).toMatchObject([
      { owed: 5400, money: ["fake", null], statement: { paid: null, coming: null, fake: 6000 } },
      WAITS(APRIL),
    ]);
  });

  it("pays for no lost dispute while it is held, and does once it is let go", async () => {
    const { maker, friend, sale } = await march(),
      hold = await held(maker);
    await world.bank(sale, "lost");
    await goesFinal(APRIL);
    expect([await world.owed(maker, friend), (await world.books.accounts())[`held:${hold}`]]).toEqual([
      [-191, -128],
      -10_000,
    ]);
    await world.end(hold, "pay");
    expect(await world.owed(maker, friend)).toEqual([5809, 3872]);
    await payday(APRIL);
    expect(await world.reads(friend, maker, MARCH)).toMatchObject({ owed: 0, ...PAID(APRIL) });
  });

  it("goes back to those who shared its month, whoever shares the studio now", async () => {
    const { maker, friend } = await march();
    await world.shares(maker, APRIL, { [maker]: 100 });
    await world.fix(maker, 1000);
    const hold = await held(maker);
    expect(await world.reads(friend, maker, MARCH)).toMatchObject({ owed: 0, held: 4000, money: ["part", null] });
    await goesFinal(APRIL);
    await world.end(hold, "pay");
    expect(await world.owed(maker, friend)).toEqual([7000, 4000]);
  });
});

describe("a fix and a dispute", () => {
  it("are on one statement when they are in one month, and it adds up", async () => {
    const { maker, friend, sale } = await march();
    await world.bank(sale, "lost");
    await world.fix(maker, 700, MARCH);
    await world.bank(sale, "won");
    await goesFinal(APRIL);
    const { lines, cents, people } = readStatement(
      await db.statement.findUniqueOrThrow({ where: { makerUserId_period: { makerUserId: maker, period: APRIL } } }),
    );
    expect(lines.map(line => [line.key.split(":")[0], line.cents])).toEqual([
      ["dispute", -319],
      ["dispute-back", 319],
      ["fix", 700],
    ]);
    expect([cents, Object.fromEntries(people.map(one => [one.userId, one.cents]))]).toEqual([
      700,
      { [maker]: 420, [friend]: 280 },
    ]);
    expect(await world.owed(maker, friend)).toEqual([6420, 4280]);
  });

  it("go by the shares of the month they are written in, so whoever left them gets nothing back", async () => {
    const { maker, friend, sale } = await march();
    await world.bank(sale, "lost");
    await world.shares(maker, MAY, { [maker]: 100 });
    await goesFinal(APRIL);
    expect(await world.owed(maker, friend)).toEqual([5809, 3872]);
    await world.bank(sale, "won");
    await world.fix(maker, 1000, MARCH);
    await goesFinal(MAY);
    expect(await world.owed(maker, friend)).toEqual([5809 + 1319, 3872]);
  });
});

it("gives the part of someone whose account is gone to the maker from the next month on, and keeps what they were owed", async () => {
  const { maker, friend } = await march();
  world.to("2027-04-12");
  await world.leaves(friend);
  await world.fix(maker, 1000);
  await goesFinal(APRIL);
  expect(await world.owed(maker, friend)).toEqual([6600, 4400]);
  await world.fix(maker, 1000);
  await goesFinal(MAY);
  expect(await world.owed(maker, friend)).toEqual([7600, 4400]);
  expect(Object.keys(await payday(MAY))).toEqual([maker]);
  expect(await world.owed(maker, friend)).toEqual([0, 4400]);
});
