import { afterAll, beforeAll, beforeEach, describe, expect, it } from "bun:test";
import { toMonth, type Month } from "../../../src/features/money/calendar.ts";
import { broughtCents } from "../../../src/features/money/holds.ts";
import type { Asked } from "../../../src/features/money/looks.ts";
import {
  endHold,
  gameMonth,
  HoldGone,
  heldMoney,
  holdMoney,
  HoldOver,
  holdsGo,
  holdToEnd,
  studioMonth,
  type HoldEnd,
  type ToHold,
} from "../../../src/features/money/store/holds.ts";
import { postPayments, postRefunds } from "../../../src/features/money/store/incoming.ts";
import { inLedger, openMonth, postEntry, type LedgerTx } from "../../../src/features/money/store/ledger.ts";
import { poolOf } from "../../../src/features/money/store/months.ts";
import {
  approvePayday,
  buildPayday,
  holdPayout,
  movePayout,
  setAside,
} from "../../../src/features/money/store/payday.ts";
import { moneyPage, statementPage } from "../../../src/features/money/store/statements.ts";
import type { PayoutState } from "../../../src/lib/server/generated/prisma/client.ts";
import { asRequest, booksIn, moneyDay, takingsSaying } from "../../support/books.ts";
import { empty } from "../../support/empty.ts";
import { goesFinal, shared } from "../../support/final-month.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Every expected number was worked out apart from the code. The month is section 2.4's: ten members, 4,700 in the pool, and Pixel Fern's studio shared 85 and 15.
let database: TestDatabase, db: TestDatabase["prisma"], books: ReturnType<typeof booksIn>;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  books = booksIn(db);
}, 60_000);
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  await books.clear();
  await empty(db, "StaffAsk");
});

const MARCH = toMonth("2027-03"),
  NOW = "2027-04-12T18:00:00Z",
  PAYDAY = "2027-04-15T18:00:00Z",
  HOUR = 3600;
const PLAYED = [
  [6, 2, 0],
  [20, 10, 0],
  [12, 0, 4],
  [12, 0, 0],
  [0, 18, 0],
  [0, 0, 2],
  [0, 0, 3],
  [0, 0, 5],
  [0, 0, 9],
  [0, 0, 0],
] as const;
/** Everything of March is posted and its month closes on the 8th. `before` happens after that, and then it goes final on the 10th. */
async function march(before?: (charges: string[]) => Promise<unknown>) {
  const [fern, friend, hopper] = [await books.person(), await books.person(), await books.person()],
    [moss, bog, hop] = [await books.game(fern), await books.game(fern), await books.game(hopper)],
    members: string[] = [],
    charges: string[] = [];
  for (const [n, hours] of PLAYED.entries()) {
    const userId = await books.person();
    members.push(userId);
    charges.push(await books.charge("2027-03-05T18:00:00Z", { userId }));
    if (!n) await books.brought(userId, fern, "2027-03-05T18:00:00Z");
    for (const [at, game] of [moss, bog, hop].entries())
      for (let day = 6, left = hours[at]!; left > 0; day++, left -= 3)
        await books.played(userId, game, `2027-03-${String(day).padStart(2, "0")}`, Math.min(left, 3) * HOUR);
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
const refund = async (charge: string, at: string) => {
  await books.refund(charge, at);
  await asRequest(db, () => postRefunds(moneyDay(takingsSaying(), new Date(at))));
};
const owedOf = async (studio: string, month: Month = MARCH) =>
  (await inTurn(tx => studioMonth(tx, studio, month)))?.owed ?? 0;
/** Holds what a page that was read just now would ask for. */
const hold = async (studio: string, more: Partial<ToHold> = {}, now = NOW) => {
  const owed = await owedOf(studio, more.month);
  return inTurn(tx =>
    holdMoney(
      tx,
      { studio, month: MARCH, game: null, people: null, says: "plays", owed, ...more },
      "checker",
      new Date(now),
    ),
  );
};
const held = async (...args: Parameters<typeof hold>) => {
  const made = await hold(...args);
  if (typeof made === "string") throw new Error(made);
  return made;
};
/** Ends one as two people agreed just now, or to move `cents` as they did before something changed. */
const end = (id: string, how: HoldEnd, now = NOW, cents?: number) =>
  inTurn(async tx => {
    const asked = await holdToEnd(tx, id, how);
    await endHold(
      tx,
      id,
      how,
      { askId: "ask", cents: cents ?? (typeof asked === "string" ? 0 : asked.cents) },
      new Date(now),
    );
  });
const heldNow = () => asRequest(db, () => heldMoney(new Date(NOW)));
const payable = async (...people: string[]) => {
  const accounts = await books.accounts();
  return people.map(id => 0 - (accounts[`maker:${id}:payable`] ?? 0));
};
const partsOf = async (id: string) =>
  Object.fromEntries(
    (await db.moneyHoldPart.findMany({ where: { holdId: id } })).map(({ userId, cents }) => [userId, cents]),
  );
const coverOf = async (id: string) => (await db.moneyHoldCover.findUniqueOrThrow({ where: { holdId: id } })).cents;
/** What it keeps of each account that was ticked. */
const accountsOf = async (id: string) =>
  Object.fromEntries(
    (await db.moneyHoldAccount.findMany({ where: { holdId: id } })).map(({ userId, cents }) => [userId, cents]),
  );
/** Makes someone who can be paid of them: an adult with a bank, a passed check and a form that is done. */
async function payee(userId: string) {
  const at = new Date("2027-03-20T12:00:00Z");
  await db.user.update({ where: { id: userId }, data: { adultOn: new Date("2015-01-01") } });
  await db.payoutPerson.create({ data: { userId, check: "passed", checkAt: at, tax: "done", taxAt: at } });
  await db.payoutWay.create({
    data: { userId, kind: "bank", token: "fake-bank:" + userId, last4: "4417", addedAt: at },
  });
}
/** Two people agreed to March's list, which goes out from the 15th on. The payout of the one person on it. */
async function listed() {
  const clock = new TestClock(NOW),
    at = new Date(NOW);
  const list = await inTurn(async tx => {
    const made = await buildPayday(tx, "list", "staff", { readyCents: 10_000_00, heardAt: at }, clock);
    await tx.staffAsk.create({
      data: { id: "list", kind: "payday", why: "March is final.", askedById: "staff", askedAt: at },
    });
    return made;
  });
  await inTurn(tx => approvePayday(tx, "list", list, { userId: "second", alone: false }, clock));
  return (await db.payout.findFirstOrThrow({ where: { runId: list.runId } })).id;
}
const goesOut = (payout: string) => asRequest(db, () => setAside(payout, new TestClock(PAYDAY)));
/** What someone reads of March: on Money what they are owed, what waits, what went back and how the month reads, and on its statement when it was or will be paid. */
async function reads(userId: string, studio: string, now = PAYDAY) {
  const clock = new TestClock(now),
    { id } = await db.statement.findFirstOrThrow({ where: { makerUserId: studio, period: MARCH } });
  const { pay, studios } = (await asRequest(db, () => moneyPage(userId, { on: true, open: true }, clock)))!,
    one = (await asRequest(db, () => statementPage(id, userId, clock)))!;
  return {
    owed: pay!.cents,
    held: pay!.held.map(({ says, cents }) => [says, cents]),
    back: pay!.fake.map(({ cents, month }) => [month, cents]),
    month: studios.flatMap(({ statements }) => statements).find(row => row.id === id)!.mine,
    statement: { paid: one.paid, coming: one.coming, fake: one.fake },
  };
}
let made = 0;
/** What a payday writes when it sends someone's money, and when that comes back. */
async function sent(userId: string, cents: number, state: PayoutState = "paid") {
  const id = "payout" + ++made,
    at = new Date(NOW);
  const { id: runId } = await db.payRun.create({
    data: {
      kind: "makers",
      period: MARCH,
      state: "stopped",
      askId: id,
      count: 1,
      totalCents: BigInt(cents),
      listHash: "h",
      startsOn: at,
      createdById: "staff",
      createdAt: at,
    },
  });
  await db.payout.create({
    data: {
      id,
      runId,
      userId,
      wayId: "way",
      cents,
      sentCents: cents,
      state,
      providerId: state === "sending" ? null : "co:" + id,
      sendingAt: at,
      ...(state === "paid" && { paidAt: at }),
      createdAt: at,
    },
  });
  const post = (key: string, sign: 1n | -1n) =>
    inTurn(async tx => {
      await postEntry(tx, {
        key: `payout:${id}:${key}`,
        period: await openMonth(tx, toMonth("2027-04")),
        kind: "transfer",
        lines: [
          [`maker:${userId}:payable`, sign * BigInt(cents)],
          ["coinflow:held", -sign * BigInt(cents)],
        ],
      });
    });
  await post("start", 1n);
  return () => post("returned:1", -1n);
}
/** The provider says something else of a payout than before, and its money moves. */
const moves = (id: string, to: Asked[], now = NOW) =>
  inTurn(async tx =>
    movePayout(tx, await holdPayout(tx, id), to, { providerId: "co:" + id, reason: "other", now: new Date(now) }),
  );
/** Each game's share now, with all that its accounts brought together. */
async function shares({ fern, hopper, moss, bog, hop }: Studio) {
  return Promise.all(
    [
      [fern, moss],
      [fern, bog],
      [hopper, hop],
    ].map(([studio, game]) =>
      inTurn(async tx => {
        const { cents, weight, accounts } = (await gameMonth(tx, studio!, MARCH, game!))!,
          all = await accounts();
        return [
          Number(cents),
          all &&
            Number(
              broughtCents(
                all.map(one => one.weight),
                { cents, weight },
              ),
            ) >=
              Number(cents) - 1,
        ];
      }),
    ),
  );
}
const ALL = [
  [1540, true],
  [822, true],
  [2103, true],
];

describe("holding", () => {
  it("takes a whole studio's month from everyone who shares it, and changes no statement", async () => {
    const { fern, friend } = await march(),
      before = await db.statement.findMany(),
      { id, cents } = await held(fern);
    expect([cents, await partsOf(id), await payable(fern, friend)]).toEqual([
      3235,
      { [fern]: 2750, [friend]: 485 },
      [0, 0],
    ]);
    expect(await books.accounts(`hold:${id}`)).toEqual({
      [`maker:${fern}:payable`]: 2750,
      [`maker:${friend}:payable`]: 485,
      [`held:${id}`]: -3235,
    });
    expect((await books.entries())[`hold:${id}`]).toBe("2027-04");
    expect(await db.statement.findMany()).toEqual(before);
    expect(await asRequest(db, () => heldMoney(new Date(NOW)))).toMatchObject([
      {
        id,
        studioUserId: fern,
        period: MARCH,
        game: null,
        cents: 3235,
        says: "plays",
        byId: "checker",
        until: null,
        stays: 0,
        accounts: [],
      },
    ]);
    expect(await db.moneyHoldAccount.count()).toBe(0);
  });

  it("takes one game's share by their percents, and nothing of another game's", async () => {
    const { fern, friend, moss } = await march(),
      { id, cents } = await held(fern, { game: moss });
    expect([cents, await partsOf(id), await payable(fern, friend)]).toEqual([
      1540,
      { [fern]: 1309, [friend]: 231 },
      [1441, 254],
    ]);
    expect(await hold(fern, { game: moss })).toBe("held");
  });

  it("takes only what the ticked accounts brought, rounded down, and nothing of an account that is held already", async () => {
    const { fern, friend, moss, members } = await march(),
      { id, cents } = await held(fern, { game: moss, people: [members[1]!] });
    expect([cents, await partsOf(id), await accountsOf(id)]).toEqual([
      404,
      { [fern]: 343, [friend]: 61 },
      { [members[1]!]: 404 },
    ]);
    // The first is held, so this is what the other one brought.
    const second = await held(fern, { game: moss, people: [members[1]!, members[3]!] });
    expect([second.cents, await accountsOf(second.id)]).toEqual([524, { [members[3]!]: 524 }]);
    expect((await held(fern, { game: moss, people: [members[2]!] })).cents).toBe(407);
    expect(await hold(fern, { game: moss, people: [members[1]!, members[2]!, members[3]!] })).toBe("held");
    // 205 of the 1,540 is still the makers', nearly all of it from the one nobody ticked.
    expect(
      [(await db.moneyHold.aggregate({ _sum: { cents: true } }))._sum.cents, await payable(fern, friend)].flat(),
    ).toEqual([1335, 1616, 284]);
  });

  it("rounds accounts that are ticked together once", async () => {
    const { fern, moss, members } = await march(),
      { id, cents } = await held(fern, { game: moss, people: [members[1]!, members[3]!] });
    expect([cents, await accountsOf(id)]).toEqual([929, { [members[1]!]: 404, [members[3]!]: 525 }]);
  });

  it("keeps an account out of the next hold after its plays were fake, and not after it was paid", async () => {
    const { fern, moss, members } = await march(),
      one = { game: moss, people: [members[1]!] };
    await end((await held(fern, one)).id, "pay");
    const { id, cents } = await held(fern, one);
    expect(cents).toBe(404);
    await end(id, "fake");
    expect(await hold(fern, one)).toBe("held");
    expect((await held(fern, { game: moss, people: [members[1]!, members[2]!] })).cents).toBe(407);
  });

  it("never holds one account twice when two people tick it at once", async () => {
    const { fern, moss, members } = await march(),
      owed = await owedOf(fern),
      [one, both] = [
        { game: moss, people: [members[1]!] },
        { game: moss, people: [members[1]!, members[3]!] },
      ];
    const said = await Promise.all([hold(fern, { ...one, owed }), hold(fern, { ...both, owed })]);
    expect(said.filter(each => each === "moved")).toHaveLength(1);
    // Whoever came second looks again and asks for both.
    await hold(fern, both);
    const kept = await db.moneyHoldAccount.groupBy({ by: ["userId"], _sum: { cents: true } }),
      of = (userId: string) => kept.find(row => row.userId === userId)?._sum.cents;
    expect([of(members[1]!), [524, 525].includes(of(members[3]!)!), await hold(fern, both)]).toEqual([
      404,
      true,
      "held",
    ]);
  });

  it("never takes more than is still owed, and nothing that was sent", async () => {
    const { fern, friend } = await march();
    await sent(fern, 2000);
    const { id, cents } = await held(fern);
    expect([cents, await partsOf(id), await payable(fern, friend)]).toEqual([
      1235,
      { [fern]: 750, [friend]: 485 },
      [0, 0],
    ]);
  });

  it("covers what was sent already, so no later press takes that from the others", async () => {
    const { fern, friend, moss, members } = await march(),
      one = { game: moss, people: [members[1]!] };
    await sent(friend, 485);
    const first = await held(fern, one);
    // 61 of the 404 was the friend's, who has it.
    expect([first.cents, await partsOf(first.id), await accountsOf(first.id), await coverOf(first.id)]).toEqual([
      343,
      { [fern]: 343 },
      { [members[1]!]: 404 },
      404,
    ]);
    expect(await hold(fern, one)).toBe("held");
    const rest = await held(fern, { game: moss });
    expect([rest.cents, await coverOf(rest.id), await payable(fern)]).toEqual([966, 1136, [1441]]);
    // The two are the maker's 85 percent of the game, to the cent.
    for (const again of [{ game: moss }, one, { game: moss, people: [members[3]!] }])
      expect(await hold(fern, again)).toBe("held");
    expect(await db.moneyHold.count()).toBe(2);
  });

  it("takes nothing more once all but a cent was sent, however often it is pressed", async () => {
    const { fern, friend, moss, members } = await march();
    await sent(friend, 485);
    await sent(fern, 2749);
    const { id, cents } = await held(fern, { game: moss, people: [members[1]!] });
    expect([cents, await accountsOf(id), await hold(fern, { game: moss, people: [members[1]!] })]).toEqual([
      1,
      { [members[1]!]: 404 },
      "held",
    ]);
    for (let press = 0; press < 2; press++)
      expect(await hold(fern, { game: moss, people: [members[3]!] })).toBe("sent");
    expect([await db.moneyHold.count(), await payable(fern, friend)]).toEqual([1, [0, 0]]);
  });

  it("leaves out whoever has no part in it", async () => {
    const { fern, friend } = await march();
    await sent(friend, 485);
    expect(await partsOf((await held(fern)).id)).toEqual({ [fern]: 2750 });
  });

  it.each([
    ["on-way", "sending"],
    ["on-way", "sent"],
    ["sent", "paid"],
  ] as const)("says %s when all of it is %s", async (says, state) => {
    const { hopper } = await march();
    await sent(hopper, 2103, state);
    expect(await hold(hopper)).toBe(says);
    expect(await db.moneyHold.count()).toBe(0);
  });

  it("can hold what a payout brought back", async () => {
    const { hopper } = await march(),
      returned = await sent(hopper, 2103, "returned");
    await returned();
    expect((await held(hopper)).cents).toBe(2103);
  });

  it("leaves another month's money alone", async () => {
    const { hopper } = await march();
    await sent(hopper, 2103);
    // May has 900 more for them, which is nothing of March's.
    await asRequest(db, () =>
      inLedger(async tx => {
        await postEntry(tx, {
          key: `release:2027-04:${hopper}`,
          period: await openMonth(tx, toMonth("2027-04")),
          kind: "release",
          lines: [
            ["studios:2027-04", 900n],
            [`maker:${hopper}:payable`, -900n],
          ],
        });
      }),
    );
    expect(await hold(hopper)).toBe("sent");
    expect(await payable(hopper)).toEqual([900]);
  });

  it("holds nothing twice when one press comes twice, or two come at once", async () => {
    const { fern, moss, members } = await march(),
      owed = await owedOf(fern),
      press = () => hold(fern, { game: moss, people: [members[1]!], owed });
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
    for (const people of [[members[4]!], [members[1]!, "nobody"]])
      expect(await hold(fern, { game: moss, people })).toBe("moved");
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
    expect((await held(all.fern, { game: all.moss, people: [all.members[1]!] }, "2027-04-21T18:00:00Z")).cents).toBe(
      404,
    );
  });

  it("comes out the same after a member's payment was given back on the 9th, before it went final", async () => {
    const all = await march(charges => refund(charges[1]!, "2027-04-09T18:00:00Z"));
    // March had closed, so the refund is April's and the pool of March still has that payment.
    expect(await shares(all)).toEqual(ALL as never);
    expect((await held(all.fern, { game: all.moss, people: [all.members[1]!] })).cents).toBe(404);
    expect((await inTurn(tx => studioMonth(tx, all.fern, MARCH)))!.cents).toBe(3235);
  });

  it("shares all of a fan's payment by their hours when it was given back on the 9th, as it makes no fan's part", async () => {
    const all = await march(charges => refund(charges[0]!, "2027-04-09T18:00:00Z"));
    expect(await db.studioLine.count({ where: { kind: "fan" } })).toBe(0);
    // All 4,700 go by hours: the fan's 470 are 352.5 for the one game and 117.5 for the other, which is twice what they were.
    expect(await shares(all)).toEqual([
      [1717, true],
      [881, true],
      [2102, true],
    ] as never);
    // 352.5, and 27.4 of the 470 that go by everyone's hours.
    expect((await held(all.fern, { game: all.moss, people: [all.members[0]!] })).cents).toBe(379);
    // Those two games and 638 of sales.
    expect((await inTurn(tx => studioMonth(tx, all.fern, MARCH)))!.cents).toBe(3236);
  });

  it("comes out the same when the maker of a game left, and can't be told when a member's plays are gone", async () => {
    const all = await march(),
      { fern, moss, members } = all;
    await db.moneyLeaving.create({ data: { userId: fern, lastDay: new Date("2027-04-11"), at: new Date(NOW) } });
    expect(await shares(all)).toEqual(ALL as never);
    await db.$transaction([
      db.$executeRaw`SET LOCAL session_replication_role = replica`,
      db.$executeRaw`DELETE FROM "PlayDay" WHERE "userId" = ${members[1]!}`,
    ]);
    expect(await hold(fern, { game: moss, people: [members[3]!] })).toBe("differs");
    // The whole share needs no plays.
    expect((await held(fern, { game: moss })).cents).toBe(1540);
  });
});

describe("ending one", () => {
  it("gives everyone their own part back, and it is owed again", async () => {
    const { fern, friend } = await march(),
      before = await books.accounts(),
      { id } = await held(fern);
    await end(id, "pay");
    expect([await books.accounts(), await payable(fern, friend), await owedOf(fern)]).toEqual([
      before,
      [2750, 485],
      3235,
    ]);
    expect(await db.moneyHold.findUnique({ where: { id } })).toMatchObject({
      state: "paid",
      askId: "ask",
      endedAt: new Date(NOW),
    });
    expect((await held(fern)).cents).toBe(3235);
  });

  it("puts money from fake plays into the open month's pool, for everyone", async () => {
    const { fern, moss } = await march(),
      { id } = await held(fern, { game: moss }),
      april = toMonth("2027-04"),
      before = await inTurn(tx => poolOf(tx, april));
    await books.close(april);
    expect(await asRequest(db, () => holdsGo(new Date("2027-04-30T18:00:00Z")))).toBe(toMonth("2027-05"));
    // April has closed, so it is May's though the clock may still say so.
    await end(id, "fake", "2027-04-30T18:00:00Z");
    expect(await books.accounts(`hold:${id}:fake`)).toEqual({ [`held:${id}`]: 1540, "pool:premium:2027-05": -1540 });
    const pool = await inTurn(tx => poolOf(tx, toMonth("2027-05")));
    expect([before.cameBackCents, pool.poolCents, pool.cameBackCents]).toEqual([0n, 1540n, 1540n]);
    // It never comes back to them, so this game has nothing left to hold.
    expect([await hold(fern, { game: moss }), await owedOf(fern)]).toEqual(["held", 1695]);
  });

  it("happens once, also when two end it at the same time", async () => {
    const { fern } = await march(),
      { id } = await held(fern),
      ends = await Promise.allSettled([end(id, "pay"), end(id, "fake")]);
    expect(ends.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
    expect((ends.find(({ status }) => status === "rejected") as PromiseRejectedResult).reason).toBeInstanceOf(HoldOver);
    expect((await books.accounts())[`held:${id}`]).toBeUndefined();
    for (const how of ["pay", "fake"] as const) await expect(end(id, how)).rejects.toThrow(HoldOver);
  });

  it.each([
    ["maker", 2750, 485],
    ["friend", 485, 2750],
  ] as const)(
    "pays whoever is still there once its %s has no account, and only that part stays held",
    async (who, stays, goes) => {
      const { fern, friend } = await march(),
        { id } = await held(fern),
        [gone, still] = who === "maker" ? [fern, friend] : [friend, fern];
      await db.user.update({ where: { id: gone }, data: { status: "deleted" } });
      // Two people agreed to pay all of it, before that account closed.
      await expect(end(id, "pay", NOW, 3235)).rejects.toThrow(HoldOver);
      expect(await heldNow()).toMatchObject([{ id, cents: 3235, stays }]);
      await end(id, "pay");
      const left = await heldNow(),
        rest = left[0]!.id;
      expect(left).toMatchObject([
        {
          studioUserId: fern,
          period: MARCH,
          cents: stays,
          stays,
          says: "plays",
          byId: "checker",
          at: new Date(NOW),
          heldAs: id,
        },
      ]);
      // The month is the money of both of them, though only one has a part in this.
      expect(left[0]!.people.toSorted()).toEqual([fern, friend].toSorted());
      expect(await books.accounts(`hold:${id}:paid`)).toEqual({
        [`held:${id}`]: 3235,
        [`maker:${still}:payable`]: -goes,
        [`held:${rest}`]: -stays,
      });
      expect([await payable(still, gone), await db.moneyHold.findUnique({ where: { id } })]).toMatchObject([
        [goes, 0],
        { state: "paid", cents: 3235 },
      ]);
      // Nobody is left to pay the rest to, and it can still be called fake.
      await expect(end(rest, "pay")).rejects.toThrow(HoldGone);
      await end(rest, "fake");
      expect(await books.accounts(`hold:${rest}:fake`)).toEqual({
        [`held:${rest}`]: stays,
        "pool:premium:2027-04": -stays,
      });
      expect(await heldNow()).toEqual([]);
    },
  );

  it("covers the same accounts with the part that stays, so nobody's plays are held twice", async () => {
    const { fern, friend, moss, members } = await march(),
      one = { game: moss, people: [members[1]!] },
      { id } = await held(fern, one);
    await db.user.update({ where: { id: friend }, data: { status: "deleted" } });
    await end(id, "pay");
    const [rest] = await heldNow();
    expect(rest).toMatchObject({ cents: 61, accounts: [{ cents: 404, seconds: 20 * HOUR }] });
    expect([await accountsOf(rest!.id), await coverOf(rest!.id), await hold(fern, one)]).toEqual([
      { [members[1]!]: 404 },
      404,
      "held",
    ]);
  });

  it("gives all of it to the pool, also when somebody's account is gone", async () => {
    const { fern, friend } = await march(),
      { id } = await held(fern);
    await db.user.update({ where: { id: friend }, data: { status: "deleted" } });
    await end(id, "fake");
    expect([await books.accounts(`hold:${id}:fake`), await heldNow()]).toEqual([
      { [`held:${id}`]: 3235, "pool:premium:2027-04": -3235 },
      [],
    ]);
  });
});

describe("what whoever shares it reads", () => {
  it("is that a part waits, then that it is owed again, and that it was paid once it was", async () => {
    const { fern, friend, moss } = await march();
    await payee(fern);
    const { id } = await held(fern, { game: moss });
    expect(await reads(fern, fern)).toMatchObject({
      owed: 1441,
      held: [["plays", 1309]],
      back: [],
      month: "part",
      statement: { paid: null, fake: 0 },
    });
    expect(await reads(friend, fern)).toMatchObject({
      owed: 254,
      held: [["plays", 231]],
      back: [],
      statement: { paid: null, fake: 0 },
    });
    await end(id, "pay");
    expect(await reads(fern, fern)).toMatchObject({
      owed: 2750,
      held: [],
      back: [],
      statement: { paid: null, fake: 0 },
    });
    const payout = await listed();
    await goesOut(payout);
    await moves(payout, ["sent", "paid"], PAYDAY);
    expect(await reads(fern, fern, "2027-04-20T18:00:00Z")).toMatchObject({
      owed: 0,
      held: [],
      back: [],
      month: "paid",
      statement: { paid: "2027-04-15", coming: null, fake: 0 },
    });
  });

  it("is that a part went back to the pool, and never that the month was paid", async () => {
    const { fern, friend, moss, members } = await march();
    await payee(fern);
    // 173 of what the fan brought was fern's, and 30 the friend's.
    await end((await held(fern, { game: moss, people: [members[0]!] })).id, "fake");
    expect(await reads(fern, fern)).toMatchObject({
      owed: 2577,
      held: [],
      back: [[MARCH, 173]],
      month: "fake",
      statement: { paid: null, fake: 173 },
    });
    expect(await reads(friend, fern)).toMatchObject({
      owed: 455,
      held: [],
      back: [[MARCH, 30]],
      month: "fake",
      statement: { paid: null, fake: 30 },
    });
    const payout = await listed();
    await goesOut(payout);
    await moves(payout, ["sent", "paid"], PAYDAY);
    // The rest was paid, and its statement says both.
    expect(await reads(fern, fern, "2027-04-20T18:00:00Z")).toMatchObject({
      owed: 0,
      back: [[MARCH, 173]],
      month: "fake",
      statement: { paid: "2027-04-15", fake: 173 },
    });
    // Money says it for 90 days, and the statement always.
    expect(await reads(fern, fern, "2027-08-01T18:00:00Z")).toMatchObject({
      back: [],
      month: "fake",
      statement: { fake: 173 },
    });
  });

  it("is that nothing of a month was paid when all of it went back, also after a later payday", async () => {
    const { hopper } = await march();
    await end((await held(hopper)).id, "fake");
    await sent(hopper, 900);
    expect(await reads(hopper, hopper)).toMatchObject({
      held: [],
      back: [[MARCH, 2103]],
      month: "fake",
      statement: { paid: null, coming: null, fake: 2103 },
    });
  });
});

describe("held money and a payday", () => {
  // The list was made before the hold, so the least amount isn't asked again.
  it.each([
    ["one account's plays", 203, 2577],
    ["a whole game", 1540, 1441],
    ["the whole month", 3235, null],
  ] as const)("sends only what isn't held of %s", async (what, cents, sends) => {
    const { fern, moss, members } = await march();
    await payee(fern);
    const payout = await listed(),
      made = await held(
        fern,
        what === "the whole month" ? {} : { game: moss, people: what === "a whole game" ? null : [members[0]!] },
        PAYDAY,
      );
    const out = await goesOut(payout);
    expect([made.cents, typeof out === "string" ? out : out.cents]).toEqual([cents, sends ?? "left_out"]);
    expect([await payable(fern), (await books.accounts())[`held:${made.id}`]]).toEqual([[0], -cents]);
  });

  it.each([1, 2, 3])("never sends what is held when both come at once, time %i", async () => {
    const { fern, friend } = await march();
    await payee(fern);
    const payout = await listed(),
      owed = await owedOf(fern);
    const [out, taken] = await Promise.all([goesOut(payout), hold(fern, { owed }, PAYDAY)]),
      accounts = await books.accounts();
    // One of the two came first, and the other found what it left.
    if (typeof taken === "string")
      expect([taken, out, accounts["payouts:sending"], await payable(fern, friend)]).toMatchObject([
        "moved",
        { cents: 2750 },
        -2750,
        [0, 485],
      ]);
    else
      expect([taken.cents, out, accounts["payouts:sending"], await payable(fern, friend)]).toEqual([
        3235,
        "left_out",
        undefined,
        [0, 0],
      ]);
    expect(await db.moneyHold.count()).toBe(typeof taken === "string" ? 0 : 1);
  });

  it.each([
    ["pay", 0],
    ["fake", -2103],
  ] as const)(
    "keeps what is held whole when a payout that came back had arrived after all, and %s leaves them at %i",
    async (how, left) => {
      const { hopper } = await march();
      await sent(hopper, 2103);
      const payout = (await db.payout.findFirstOrThrow()).id;
      await moves(payout, ["returned"]);
      const { id, cents } = await held(hopper);
      expect([cents, await payable(hopper)]).toEqual([2103, [0]]);
      await moves(payout, ["sent", "paid"]);
      // They have the money, and as much is held, so they owe it until the hold ends.
      expect([await payable(hopper), (await books.accounts())[`held:${id}`], await hold(hopper)]).toEqual([
        [-2103],
        -2103,
        "held",
      ]);
      await end(id, how);
      expect([
        await payable(hopper),
        (await books.accounts())[`held:${id}`],
        (await books.entries())[`payout:${payout}:arrived:2`],
      ]).toEqual([[left], undefined, "2027-04"]);
    },
  );
});
