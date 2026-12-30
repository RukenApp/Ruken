import { afterAll, beforeAll, beforeEach, expect, it, setDefaultTimeout } from "bun:test";
import { purgeDueAccounts, requestDeletion } from "../../../src/features/accounts/deletion.ts";
import { payoutsOf } from "../../../src/features/money/adapters.ts";
import { gate } from "../../../src/features/creators/creators.ts";
import { addMonths, toMonth, type Month } from "../../../src/features/money/calendar.ts";
import { sendNext } from "../../../src/features/money/payday.ts";
import { askPool } from "../../../src/features/money/store/creator-pool.ts";
import { postDisputes } from "../../../src/features/money/store/disputes.ts";
import {
  creatorMonth,
  endHold,
  gameMonth,
  gameShares,
  heldMoney,
  HOLD_ASKS,
  holdCreator,
  HoldGone,
  holdMoney,
  HoldOver,
  holdsNamed,
  holdToEnd,
  StudioHeld,
  studioMonth,
} from "../../../src/features/money/store/holds.ts";
import { postPayments, postRefunds } from "../../../src/features/money/store/incoming.ts";
import { inLedger, openMonth, postEntry, type LedgerTx } from "../../../src/features/money/store/ledger.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import { everyoneOwed } from "../../../src/features/money/store/who-paid.ts";
import { heldKey } from "../../../src/features/money/questions.ts";
import { youngShares } from "../../../src/features/money/store/months.ts";
import { moneyHome, moneyNews } from "../../../src/features/money/store/news.ts";
import { askAboutLine } from "../../../src/features/money/store/questions.ts";
import {
  approvePayday,
  buildPayday,
  creatorLooks,
  listOf,
  payeesOf,
  whoIsPaid,
} from "../../../src/features/money/store/payday.ts";
import { makeFinal, moneyPage, nextPay, statementPage } from "../../../src/features/money/store/statements.ts";
import { paydayRoom, staffLoad, whoRoom } from "../../../src/features/staff/staff.ts";
import { load as studioInbox } from "../../../src/routes/make/inbox/+page.server.ts";
import { moneyFormat, moneyNotice } from "../../../src/features/studio/studio.ts";
import { pickMoneyPageWords } from "../../../src/lib/words/moneypages/index.ts";
import { atWork } from "../../support/press.ts";
import { asRequest, booksIn, moneyDay, takingsSaying } from "../../support/books.ts";
import { empty } from "../../support/empty.ts";
import { shared } from "../../support/final-month.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { shownClip } from "../../support/posts.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

setDefaultTimeout(60_000);
const MARCH = toMonth("2027-03"),
  APRIL = toMonth("2027-04"),
  MAY = toMonth("2027-05");
const paid = "2027-03-12T18:00:00Z",
  back = "2027-04-11T17:59:59Z";
const at = (month: Month, day = 12) => new Date(`${month}-${day}T18:00:00Z`);
let database: TestDatabase, db: TestDatabase["prisma"], books: ReturnType<typeof booksIn>;
let creator: string, maker: string, game: string, clip: string, player: string, charge: string, sale: string;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  books = booksIn(db);
});
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  await books.clear();
  await empty(db, "PoolAsk", "PlayerBrought", "StaffAsk", "PayoutPerson", "PayoutWay");
  creator = await books.person();
  maker = await books.person();
  game = await books.game(maker);
  clip = await shownClip(db as unknown as PrismaClient, creator, game);
  expect(
    await asRequest(db, () => askPool(maker, { percent: 20, clips: 70 }, new TestClock("2027-02-01T18:00:00Z"))),
  ).toMatchObject({ agreed: true });
});

const ledger = <T>(work: (tx: LedgerTx) => Promise<T>) => asRequest(db, () => inLedger(work));
const owed = async (id: string) => -((await books.accounts())[`maker:${id}:payable`] ?? 0) || 0;
const lines = async () =>
  (await db.creatorLine.findMany({ orderBy: { period: "asc" } })).map(row => [row.period, row.kind, row.cents]);

async function close(period: Month) {
  await books.close(period);
  const entries = await db.journalEntry.count({ where: { period } }),
    now = at(addMonths(period, 1), 10);
  await db.monthCheck.create({
    data: {
      period,
      entries,
      oursCents: 0n,
      theirsCents: 0n,
      waitingCents: 0n,
      waitingBackCents: 0n,
      goneCents: 0n,
      backCents: 0n,
      differences: [],
      agrees: true,
      byId: "staff",
      at: now,
    },
  });
  return now;
}
async function finish(period: Month) {
  const now = await close(period);
  return ledger(tx => makeFinal(tx, period, now));
}

/** Two extras and one membership each make $11.08 per player. At 20% the payment's $1.88 limit wins. */
async function earned(count = 1, until = "2027-04-11T18:00:00Z", otherPay = 0) {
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
  expect(await owed(creator)).toBe(otherPay + count * 188);
  return charges;
}

const postBack = () => asRequest(db, () => postRefunds(moneyDay(takingsSaying(), at(APRIL))));
async function refund() {
  await books.refund(charge, back);
  await postBack();
}
async function turn(state: "lost" | "won", month = APRIL, extra = false) {
  const answer = await asRequest(db, () =>
    postDisputes(
      moneyDay(
        {
          ...takingsSaying(),
          disputes: async () => [
            {
              id: "case",
              paymentId: "pay-" + (extra ? sale : charge),
              cents: extra ? 499 : 999,
              feeCents: 0,
              reason: "fraudulent",
              openedAt: at(APRIL),
              respondBy: at(MAY),
              state,
            },
          ],
        },
        at(month),
      ),
    ),
  );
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
    const taken = await holdMoney(
      tx,
      { studio: maker, month: MARCH, game, people: [player], says: "plays", owed: 920 },
      "staff",
      at(APRIL),
    );
    expect(taken).toMatchObject({ cents: 282 });
    expect((await gameMonth(tx, maker, MARCH, game))?.left).toBe(0n);
    expect((await studioMonth(tx, maker, MARCH))?.owed).toBe(638);
  });
  expect(await owed(creator)).toBe(188);
});

it("writes one difference at each final through four turns, and no line while the month is open", async () => {
  await earned();
  for (let i = 0; i < 4; i++) {
    const month = addMonths(APRIL, i),
      lost = i % 2 === 0;
    await turn(lost ? "lost" : "won", month);
    expect(await db.creatorLine.count()).toBe(i);
    await finish(month);
    expect(await owed(creator)).toBe(lost ? 0 : 188);
    expect(await owed(maker)).toBe(lost ? 1108 : 920);
    const row = await db.creatorStatement.findFirstOrThrow({ where: { period: month } });
    const cents = lost ? -188 : 188;
    expect(row.document).toEqual({
      month,
      creatorUserId: creator,
      cents,
      lines: [{ key: lost ? "players-back" : "players-again", players: "few", cents }],
    });
    const latest = await db.moneyBack.findFirstOrThrow({ orderBy: { turn: "desc" } });
    expect(await db.creatorLine.findFirst({ where: { period: month } })).toMatchObject({
      kind: lost ? "player_back" : "player_again",
      cents: 188,
      refId: latest.id,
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
  await expect(
    ledger(async tx => {
      await makeFinal(tx, APRIL, now);
      expect(await tx.creatorLine.count()).toBe(1);
      throw new Error("stopped before commit");
    }),
  ).rejects.toThrow("stopped before commit");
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
  await db.creatorPost.update({
    where: { id: clip },
    data: { state: "taken_down", why: "other", downById: "staff", downAt: at(APRIL) },
  });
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
const leaving = (userId: string, lastDay: string) =>
  db.moneyLeaving.create({ data: { userId, lastDay: new Date(lastDay), at: new Date(lastDay) } });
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

async function hold(cents = 188, people: string[] | null = null, expected = 188) {
  const made = await ledger(tx =>
    holdCreator(
      tx,
      { studio: maker, creator, month: MARCH, people, says: "plays", owed: expected },
      "staff",
      at(APRIL),
    ),
  );
  if (typeof made === "string") throw new Error(made);
  expect(made.cents).toBe(cents);
  return made.id;
}

// Force a particular partial amount for tests of later lines. Real proportional holds are tested separately.
async function partial(cents: number) {
  return ledger(async tx => {
    const { id } = await tx.moneyHold.create({
      data: {
        studioUserId: creator,
        period: MARCH,
        cents,
        says: "plays",
        byId: "staff",
        at: at(APRIL),
        parts: { create: { userId: creator, cents } },
        creator: {
          create: { studioUserId: maker, players: { create: { gameId: game, playerUserId: player, cents } } },
        },
      },
    });
    await postEntry(tx, {
      key: `hold:${id}`,
      kind: "correction",
      period: await openMonth(tx, APRIL),
      lines: [
        [`maker:${creator}:payable`, BigInt(cents)],
        [`held:${id}`, -BigInt(cents)],
      ],
    });
    return id;
  });
}
async function end(id: string, how: "pay" | "fake", second = "second", first = "first") {
  await ledger(async tx => {
    const now = at(await openMonth(tx, APRIL), 14),
      { cents } = await tx.moneyHold.findUniqueOrThrow({ where: { id } });
    const ask = await tx.staffAsk.create({
      data: {
        kind: HOLD_ASKS[how],
        subjectKind: "hold",
        subjectId: id,
        why: "Checked the plays",
        payload: { cents },
        askedById: first,
        askedAt: now,
        answer: "yes",
        answeredById: second,
        answeredAt: now,
        doneAlone: first === second,
      },
    });
    await endHold(tx, id, how, { askId: ask.id, cents }, now);
  });
}
async function studioHold(studio = maker, owed = 920) {
  const made = await ledger(tx =>
    holdMoney(tx, { studio, month: MARCH, game: null, people: null, says: "plays", owed }, "staff", at(APRIL)),
  );
  if (typeof made === "string") throw new Error(made);
  return made.id;
}

it("a creator who makes games and shares a third studio has just one part held, on neither studio statement", async () => {
  const third = await books.person(),
    friend = await books.person(),
    own = await books.game(creator),
    other = await books.game(third);
  await shared(db, third, MARCH, { [third]: 60, [creator]: 40 });
  await shared(db, creator, MARCH, { [creator]: 60, [friend]: 40 });
  for (const played of [own, other]) {
    const userId = await books.person();
    await books.charge(paid, { userId });
    await books.played(userId, played, "2027-03-13", 900);
  }
  // Each of the other two games has its own member payment.
  await earned(1, undefined, 470);
  await db.user.updateMany({
    where: { id: { in: (await db.playDay.findMany()).map(day => day.userId) } },
    data: { createdAt: new Date(paid) },
  });
  const id = await hold(),
    now = at(APRIL),
    clock = clockAt(13);
  expect(await owed(creator)).toBe(470);
  expect(await due()).toBe(470n);
  expect(await ledger(tx => creatorMonth(tx, creator, maker, MARCH))).toMatchObject({ owed: 0 });
  expect(await ledger(tx => holdToEnd(tx, id, "pay", now))).toMatchObject({ cents: 188, people: [creator] });
  await asRequest(db, async () => {
    expect(await holdsNamed([id])).toMatchObject([
      { studioUserId: creator, source: maker, people: [creator], accounts: 1 },
    ]);
    expect(await heldMoney(now)).toMatchObject([
      {
        id,
        people: [creator],
        pay: { source: maker, studioFirst: false, players: [{ came: new Date(paid), cents: 188 }] },
      },
    ]);
    expect((await youngShares(MARCH)).map(row => row.gameId).sort()).toEqual([game, own, other].sort());
    for (const who of [maker, creator, third, friend]) {
      const page = await moneyPage(who, { on: true, open: true }, clock);
      expect(page?.pay?.held).toEqual(who === creator ? [{ id, creator: true, cents: 188, says: "plays" }] : []);
      expect((await moneyNews(who, true, clock)).news.filter(n => n.kind === "held").length).toBe(
        Number(who === creator),
      );
      for (const statement of page!.studios.flatMap(s => s.statements)) {
        expect(statement.mine).not.toBe("part");
        const detail = await statementPage(statement.id, who, clock);
        expect(detail?.people.some(p => p.mine === "part")).toBe(false);
        expect(
          await askAboutLine(who, { statement: statement.id, line: heldKey(id), says: "Which plays?" }, clock),
        ).toBeNull();
      }
    }
  });
  for (const [studio, played, total, kept] of [
    [creator, own, 470, 470],
    [third, other, 470, 470],
    [maker, game, 920, 282],
  ] as const) {
    expect((await ledger(tx => studioMonth(tx, studio, MARCH)))?.owed).toBe(total);
    expect((await ledger(tx => gameMonth(tx, studio, MARCH, played)))?.left).toBe(BigInt(kept));
    await studioHold(studio, total);
  }
  expect(await ledger(tx => holdToEnd(tx, id, "fake", now))).toBe("studio");
  await expect(end(id, "fake")).rejects.toBeInstanceOf(StudioHeld);
  expect((await asRequest(db, () => heldMoney(now))).find(h => h.id === id)?.pay?.studioFirst).toBe(true);
});

it("a second hold cannot take a ticked player twice, even when two staff act together", async () => {
  await earned(3);
  const take = (expected: number) =>
    ledger(tx =>
      holdCreator(
        tx,
        { studio: maker, creator, month: MARCH, people: [player], says: "plays", owed: expected },
        "staff",
        at(APRIL),
      ),
    );
  const both = await Promise.all([take(564), take(564)]);
  expect(both).toContain("moved");
  expect(await take(376)).toBe("held");
  expect(await db.creatorHoldPlayer.findMany()).toMatchObject([{ playerUserId: player, cents: 188 }]);
  await hold(376, null, 376);
  expect(await db.creatorHoldPlayer.count()).toBe(3);
  expect(await owed(creator)).toBe(0);
});

it("rounds by person across games and keeps the player anonymous after the tap ages out", async () => {
  const second = await books.game(maker),
    other = await shownClip(db as unknown as PrismaClient, creator, second);
  const people = [await books.person(), await books.person()].sort();
  for (const userId of people) {
    await books.charge(paid, { userId });
    for (const [gameId, postId] of [
      [game, clip],
      [second, other],
    ] as const) {
      await db.playerBrought.create({ data: { playerUserId: userId, gameId, postId, at: new Date(paid) } });
      await books.played(userId, gameId, "2027-03-13", 900);
    }
  }
  await asRequest(db, () => postPayments(moneyDay(takingsSaying(), at(APRIL, 10))));
  await finish(MARCH);
  await ledger(async tx =>
    postEntry(tx, {
      key: "payout:earlier:start",
      period: await openMonth(tx, APRIL),
      kind: "correction",
      lines: [
        [`maker:${creator}:payable`, 2n],
        ["payouts:sending", -2n],
      ],
    }),
  );
  const id = await hold(186, null, 186);
  await db.playerBrought.deleteMany();
  expect(await asRequest(db, () => holdsNamed([id]))).toMatchObject([{ accounts: 2 }]);
  const [row] = await asRequest(db, () => heldMoney(at(APRIL)));
  expect(row?.pay?.players).toMatchObject([
    { cents: 93, came: null },
    { cents: 93, came: null },
  ]);
  for (const who of people) expect(JSON.stringify(row)).not.toContain(`"${who}"`);
});

it("covering a refund from a fake hold never makes another player's paid earnings holdable again", async () => {
  await earned(2);
  // The last player and charge belong together. Hold that player and send the other player's entire part.
  const id = await hold(188, [player], 376);
  await ledger(async tx =>
    postEntry(tx, {
      key: "payout:second:start",
      period: await openMonth(tx, APRIL),
      kind: "correction",
      lines: [
        [`maker:${creator}:payable`, 188n],
        ["payouts:sending", -188n],
      ],
    }),
  );
  await refund();
  await finish(APRIL);
  await end(id, "fake");
  expect(await owed(creator)).toBe(0);

  const other = await books.person(),
    theirs = await books.game(other);
  await shared(db, other, MAY, { [other]: 20, [creator]: 80 });
  await books.sale(theirs, other, at(MAY).toISOString());
  await asRequest(db, () => postPayments(moneyDay(takingsSaying(), at(addMonths(MAY, 1), 10))));
  await finish(MAY);
  expect(await owed(creator)).toBeGreaterThan(0);
  await ledger(async tx => {
    expect(await creatorMonth(tx, creator, maker, MARCH)).toMatchObject({ owed: 0 });
    expect(
      await holdCreator(
        tx,
        { studio: maker, creator, month: MARCH, people: null, says: "plays", owed: 0 },
        "staff",
        at(addMonths(MAY, 1)),
      ),
    ).toBe("sent");
  });
});

for (const paidOut of [1, 314]) {
  it(`takes no more than is left after ${paidOut} cents went out, ties by lower player id`, async () => {
    await earned(3);
    await ledger(async tx =>
      postEntry(tx, {
        key: "payout:earlier:start",
        period: await openMonth(tx, APRIL),
        kind: "correction",
        lines: [
          [`maker:${creator}:payable`, BigInt(paidOut)],
          ["payouts:sending", -BigInt(paidOut)],
        ],
      }),
    );
    const id = await hold(564 - paidOut, null, 564 - paidOut);
    const parts = await db.creatorHoldPlayer.findMany({ where: { holdId: id }, orderBy: { playerUserId: "asc" } });
    expect(parts.map(p => p.cents)).toEqual(paidOut === 1 ? [188, 188, 187] : [84, 83, 83]);
    await end(id, "fake");
    expect(await owed(creator)).toBe(0);
    expect((await books.accounts(`hold:${id}:fake`))[`studios:${APRIL}`]).toBe(paidOut - 564);
  });
}

it("keeps a departed creator's entire part and its players together until a finding", async () => {
  await earned();
  const id = await hold();
  await cleared(creator);
  expect(await ledger(tx => holdToEnd(tx, id, "pay", at(APRIL)))).toBe("gone");
  await expect(end(id, "pay")).rejects.toBeInstanceOf(HoldGone);
  expect(await asRequest(db, () => heldMoney(at(APRIL)))).toMatchObject([
    { id, stays: 188, people: [creator], pay: { source: maker, players: [{ cents: 188 }] } },
  ]);
  await end(id, "fake");
  expect(await lines()).toEqual([[APRIL, "fake", 188]]);
});

it("neither signer can be the creator, a past or present sharer, or the only person deciding", async () => {
  const old = await books.person(),
    next = await books.person();
  await shared(db, maker, MARCH, { [maker]: 60, [old]: 40 });
  await earned();
  const id = await hold();
  await shared(db, maker, APRIL, { [maker]: 60, [next]: 40 });
  for (const who of [creator, maker, old, next]) {
    await expect(end(id, "fake", who)).rejects.toBeInstanceOf(HoldOver);
    await expect(end(id, "pay", "second", who)).rejects.toBeInstanceOf(HoldOver);
  }
  await expect(end(id, "pay", "first")).rejects.toBeInstanceOf(HoldOver);
  await expect(
    ledger(tx => endHold(tx, id, "fake", { askId: "missing", cents: 188 }, at(APRIL))),
  ).rejects.toBeInstanceOf(HoldOver);
  expect(await db.staffAsk.count()).toBe(0);
  await end(id, "pay");
  expect(await owed(creator)).toBe(188);
});

/** Section 7.5, from the events alone. A closed account's frozen part still belongs to that account.
 * A finding can only send to the pool what no previous final has already taken. */
type Event = "hold" | "refund" | "reverse" | "final" | "fake" | "pay" | "maker leaves" | "creator leaves";
function resultOf(events: Event[], studioFake: boolean) {
  let makerHere = true,
    creatorHere = true,
    refunded = false,
    atLastFinal = false,
    fake = false,
    pool = 0;
  for (const event of events) {
    if (event === "maker leaves") makerHere = false;
    if (event === "creator leaves") creatorHere = false;
    if (event === "refund") refunded = true;
    if (event === "reverse") refunded = false;
    if (event === "final" && makerHere && creatorHere) atLastFinal = refunded;
    if (event === "fake") {
      fake = true;
      if (!atLastFinal && (!makerHere || studioFake)) pool = 188;
    }
  }
  const lost = fake || atLastFinal ? 188 : 0;
  return { creator: 188 - lost, studio: lost - pool, pool };
}

async function checkEvents(events: Event[], studioFake: boolean) {
  await earned();
  if (studioFake) await end(await studioHold(), "fake");
  let id = "",
    period = APRIL;
  for (const event of events) {
    switch (event) {
      case "hold":
        id = await hold();
        break;
      case "maker leaves":
        await leaving(maker, "2027-03-31");
        break;
      case "creator leaves":
        await cleared(creator);
        break;
      // Refunds are permanent. Use the same payment's dispute for the reversible cases.
      case "refund":
        if (events.includes("reverse")) await turn("lost");
        else await refund();
        break;
      case "reverse":
        await turn("won", period);
        break;
      case "final":
        await finish(period);
        period = addMonths(period, 1);
        break;
      case "fake":
        await end(id, "fake");
        break;
      case "pay":
        if ((await ledger(tx => holdToEnd(tx, id, "pay", at(period)))) === "gone")
          await expect(end(id, "pay")).rejects.toBeInstanceOf(HoldGone);
        else await end(id, "pay");
        break;
    }
  }
  const accounts = await books.accounts(),
    moved = await books.accounts(`hold:${id}:fake`);
  const pool =
    -Object.entries(moved).reduce((sum, [key, cents]) => (key.startsWith("pool:premium:") ? sum + cents : sum), 0) || 0;
  const studio = (await db.creatorLine.findMany()).reduce(
    (n, line) => n + (line.kind === "fake_pool" ? 0 : line.kind === "player_again" ? -line.cents : line.cents),
    0,
  );
  const actual = { creator: (await owed(creator)) - (accounts[`held:${id}`] ?? 0), studio, pool };
  expect(actual).toEqual(resultOf(events, studioFake));
  expect((await db.creatorLine.findMany({ where: { kind: "fake_pool" } })).reduce((n, line) => n + line.cents, 0)).toBe(
    pool,
  );
  if (!events.includes("maker leaves")) expect(await owed(maker)).toBe((studioFake ? 0 : 920) + studio);
}

for (const how of ["fake", "pay"] as const) {
  const orders: Event[][] = [
    ["refund", "hold", how, "final"],
    ["hold", "refund", how, "final"],
    ["hold", how, "refund", "final"],
    ["hold", "refund", "final", how, "final"],
  ];
  for (const order of orders)
    for (const studioFake of [false, true])
      for (const reversed of [false, true]) {
        const steps: Event[] = reversed ? [...order, "reverse", "final"] : order;
        const cases = [steps];
        for (const gone of ["maker leaves", "creator leaves"] as const) {
          for (let i = 0; i < steps.length; i++) cases.push([...steps.slice(0, i), gone, ...steps.slice(i)]);
        }
        for (const events of cases)
          it(`${studioFake ? "studio fake, " : ""}${events.join(", ")} gives the independent 7.5 result`, () =>
            checkEvents(events, studioFake));
      }
}

for (const order of [
  "refund first",
  "hold first",
  "fake first",
  "let go",
  "studio fake",
  "studio fake first",
  "maker gone",
  "maker leaves later",
] as const) {
  it(`returns $1.88 only once, ${order}`, async () => {
    await earned();
    const pool = order.startsWith("studio fake") || order === "maker gone";
    const beforeHold =
      order === "refund first" || order === "maker gone" || order === "maker leaves later" || order === "let go";
    const afterHold = order === "fake first" || order === "studio fake first";
    if (order === "maker gone") await leaving(maker, "2027-03-31");
    if (beforeHold) await refund();
    const id = await hold();
    if (!beforeHold && !afterHold) await refund();
    const studioFake = order.startsWith("studio fake");
    if (studioFake) await end(await studioHold(), "fake");
    await end(id, order === "let go" ? "pay" : "fake");
    if (afterHold) await refund();
    if (order === "maker leaves later") await leaving(maker, "2027-03-31");
    await finish(APRIL);
    expect(await owed(creator)).toBe(0);
    expect(await owed(maker)).toBe(studioFake ? 0 : pool ? 920 : 1108);
    expect(await lines()).toEqual([[APRIL, pool ? "fake_pool" : order === "let go" ? "player_back" : "fake", 188]]);
    expect((await books.accounts())["pool:premium:2027-05"]).toBe(studioFake ? 282 - 920 : pool ? 282 : 470);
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
  await end(id, "fake");
  await finish(MAY);
  expect(await owed(creator)).toBe(0);
  expect(await owed(maker)).toBe(1108);
  expect(await lines()).toEqual([[APRIL, "player_back", 188]]);
});

it("a reversal restores only genuine play across two partial fake holds, one before the loss and one after its line", async () => {
  await earned();
  await end(await partial(50), "fake");
  const second = await partial(30);
  await turn("lost");
  await finish(APRIL);
  expect(await owed(creator)).toBe(-30);
  await end(second, "fake");
  await turn("won", MAY);
  await finish(MAY);
  expect(await owed(creator)).toBe(108);
  expect(await owed(maker)).toBe(1000);
  expect((await lines()).filter(([, kind]) => kind !== "fake")).toEqual([
    [APRIL, "player_back", 138],
    [MAY, "player_again", 108],
  ]);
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
  await db.payoutWay.create({
    data: { userId, kind: "bank", token: "fake-bank:" + userId, last4: "4417", addedAt: early },
  });
  if (cents)
    await ledger(async tx => {
      await postEntry(tx, {
        key: `fix:other:${userId}`,
        period: await openMonth(tx, APRIL),
        kind: "correction",
        lines: [
          ["platform:costs", BigInt(cents)],
          [`maker:${userId}:payable`, -BigInt(cents)],
        ],
      });
    });
}

const due = async (clock = clockAt(12)) => (await ledger(tx => payeesOf([creator], clock, tx))).get(creator)!.owedCents;
const page = (clock: TestClock, id = creator) => asRequest(db, () => moneyPage(id, { on: true, open: true }, clock));
it("counts a maker who also earns creator pay once and uses the same waits and holds in both rooms", async () => {
  await earned();
  await ready(3000);
  await ready(3000, maker);
  const userId = await books.person(),
    staff = await atWork(db, userId, "money");
  const event = {
    params: {},
    locals: { viewer: { userId }, staff, root: { auth: { production: false }, staff: {} } },
  } as never;
  const rooms = (clock: TestClock, pool = true) =>
    asRequest(db, () =>
      staffLoad(event, "money_see", async access => ({
        pay: await paydayRoom({ ...access, pool }, null, null, clock),
        who: await whoRoom({ ...access, pool }, clock),
      })),
    );
  const { pay, who } = await rooms(clockAt(10));
  expect(pay.people).toHaveLength(2);
  expect(pay.creators).toEqual({ listed: 1, sent: 0 });
  expect(pay.next?.count).toBe(pay.people.length);
  expect(pay.next?.cents).toBe(pay.people.reduce((sum, row) => sum + row.cents, 0));
  expect(who.tabs.ready.map(row => row.cents)).toEqual(pay.people.map(row => row.cents));
  expect(who.tabs.ready.find(row => row.id === creator)?.cents).toBe(3000);
  expect((await rooms(clockAt(12))).who.tabs.ready.find(row => row.id === creator)?.cents).toBe(3188);
  await hold();
  const held = await rooms(clockAt(13));
  expect(held.who.tabs.held).toMatchObject([{ id: creator, cents: 188, creatorCents: 188 }]);
  expect(held.pay.owed?.held).toBe(188);
  expect(held.pay.people.map(row => row.cents)).toContain(3000);
  const shut = await rooms(clockAt(13), false);
  expect(shut.pay.people).toEqual(held.pay.people);
  expect(shut.pay).not.toHaveProperty("creators");
  expect(shut.who.tabs.held[0]).not.toHaveProperty("creatorCents");
  expect(shut.pay.look?.some(row => row.kind === "few" || row.kind === "players")).toBe(false);
});

it("flags one person in three games, and drops the counts after three more final months", async () => {
  const userId = await books.person();
  await db.user.update({ where: { id: userId }, data: { createdAt: new Date("2026-01-01") } });
  await books.charge(paid, { userId });
  for (const gameId of [game, await books.game(maker), await books.game(maker)]) {
    const postId = gameId === game ? clip : await shownClip(db as unknown as PrismaClient, creator, gameId);
    await db.playerBrought.create({ data: { playerUserId: userId, gameId, postId, at: new Date(paid) } });
    await books.played(userId, gameId, "2027-03-13", 900);
  }
  await asRequest(db, () => postPayments(moneyDay(takingsSaying(), at(APRIL, 10))));
  await finish(MARCH);
  const looks = (month: Month) => asRequest(db, () => creatorLooks(month));
  expect(await looks(MARCH)).toEqual([
    { id: creator, open: true, people: 1, games: 3, few: true, young: false, refunded: false },
  ]);
  await finish(APRIL);
  await finish(MAY);
  expect(await looks(MAY)).toHaveLength(1);
  const june = addMonths(MAY, 1);
  await finish(june);
  expect(await looks(june)).toEqual([]);
});

it("leaves eleven people in one game alone until three different players get refunds", async () => {
  const charges = await earned(11);
  await db.user.updateMany({
    where: { id: { in: (await db.playerCounted.findMany()).map(p => p.playerUserId) } },
    data: { createdAt: new Date("2026-01-01") },
  });
  const looks = () => asRequest(db, () => creatorLooks(MARCH));
  expect(await looks()).toEqual([]);
  for (const id of charges.slice(0, 2)) await books.refund(id, back);
  await postBack();
  expect(await looks()).toEqual([]);
  await books.refund(charges[2]!, back);
  await postBack();
  expect(await looks()).toEqual([
    { id: creator, open: true, people: 11, games: 1, few: false, young: false, refunded: true },
  ]);
});

it("keeps a deleted creator's flag without a name or an account link", async () => {
  await earned();
  await ready(3000, maker);
  await db.user.update({ where: { id: player }, data: { createdAt: new Date(paid) } });
  await db.user.update({ where: { id: creator }, data: { status: "deleted" } });
  const userId = await books.person(),
    staff = await atWork(db, userId, "money");
  const event = {
    params: {},
    locals: { viewer: { userId }, staff, root: { auth: { production: false }, staff: {} } },
  } as never;
  const room = await asRequest(db, () =>
    staffLoad(event, "money_see", access => paydayRoom({ ...access, pool: true }, null, null, clockAt(12))),
  );
  expect(room.look?.find(row => row.kind === "players")).toEqual({
    kind: "players",
    id: creator,
    open: false,
    name: null,
    young: true,
    refunded: false,
  });
});

it("counts a new player in three games once alongside two older accounts", async () => {
  const games = [game, await books.game(maker), await books.game(maker)];
  for (const recent of [true, false, false]) {
    const userId = await books.person();
    await db.user.update({ where: { id: userId }, data: { createdAt: new Date(recent ? paid : "2026-01-01") } });
    await books.charge(paid, { userId });
    for (const gameId of recent ? games : [game]) {
      const postId = gameId === game ? clip : await shownClip(db as unknown as PrismaClient, creator, gameId);
      await db.playerBrought.create({ data: { playerUserId: userId, gameId, postId, at: new Date(paid) } });
      await books.played(userId, gameId, "2027-03-13", 900);
    }
  }
  await asRequest(db, () => postPayments(moneyDay(takingsSaying(), at(APRIL, 10))));
  await finish(MARCH);
  expect(await db.playerCounted.count({ where: { creatorUserId: creator } })).toBe(5);
  expect(await asRequest(db, () => creatorLooks(MARCH))).toEqual([]);
});

it("needs strictly more than half under 30 days at the final", async () => {
  await earned(2);
  const ids = (await db.playerCounted.findMany()).map(row => row.playerUserId);
  await db.user.updateMany({ where: { id: { in: ids } }, data: { createdAt: new Date(paid) } });
  await db.user.update({ where: { id: ids[0]! }, data: { createdAt: new Date("2027-03-11T18:00:00Z") } });
  expect(await asRequest(db, () => creatorLooks(MARCH))).toEqual([]);
  await db.user.update({ where: { id: ids[0]! }, data: { createdAt: new Date(paid) } });
  expect(await asRequest(db, () => creatorLooks(MARCH))).toMatchObject([{ id: creator, young: true, few: false }]);
});

it("shows each pool ask and final creator month once, even with payouts off, and neither behind a shut gate", async () => {
  expect(gate({ auth: { production: true } }, "pool")).toBe(false);
  await earned();
  const studio = await books.person(),
    clock = clockAt(13);
  await books.game(studio);
  await shared(db, studio, APRIL, { [studio]: 60, [creator]: 40 });
  const ask = await asRequest(db, () => askPool(studio, { percent: 20, clips: 70 }, clockAt(12)));
  if (!("asked" in ask)) throw new Error("Expected a pool question");
  const words = pickMoneyPageWords("en"),
    format = moneyFormat(words.locale);
  await asRequest(db, async () => {
    const { news, missed } = await moneyNews(creator, false, clock, true);
    expect(missed).toEqual([]);
    expect(news.map(one => moneyNotice(one, words, format).href)).toEqual([
      "/studio/money/creators/" + ask.asked,
      "/studio/creator/earned/2027-03",
    ]);
    expect(news).toMatchObject([{ kind: "pool" }, { kind: "earned", cents: 188 }]);
    const { row, toLookAt } = moneyHome(creator, false, clock, true);
    await row;
    expect(await toLookAt).toBe(2);
    expect((await moneyNews(creator, false, clock, false)).news).toEqual([]);
    expect((await moneyNews(maker, false, clock, true)).news).toEqual([]);
    const url = new URL("https://test.ruken.invalid/make/inbox");
    const page = (await studioInbox({
      url,
      request: new Request(url),
      setHeaders: () => {},
      depends: () => {},
      parent: async () => ({ languages: ["en"] }),
      locals: { viewer: { userId: creator }, root: { auth: { production: true } } },
    } as never)) as { inbox: unknown; money: unknown[] };
    expect(page.inbox).not.toBeNull();
    expect(page.money).toEqual([]);
  });
});

const preview = (clock: TestClock) => ledger(tx => whoIsPaid(tx, MARCH, clock));
const list = (clock: TestClock) =>
  ledger(async tx => {
    const now = new Date(clock.epochMs());
    const built = await buildPayday(tx, "ask", "staff", { readyCents: 100_000, heardAt: now }, clock);
    await tx.staffAsk.create({
      data: {
        id: "ask",
        kind: "payday",
        why: "March is final.",
        askedById: "staff",
        askedAt: now,
        answer: "yes",
        answeredById: "second",
        answeredAt: now,
      },
    });
    await approvePayday(tx, "ask", built, { userId: "second", alone: false }, clock);
    return built;
  });

async function sent() {
  const root = { auth: { production: false } } as never,
    calls: [string, number][] = [];
  await asRequest(db, () =>
    sendNext(root, clockAt(15), {
      ...payoutsOf(root),
      send: async ({ person, cents, key }) => {
        calls.push([person, cents]);
        return { sent: "fake:" + key };
      },
    }),
  );
  return calls;
}

it("lists the last pay below $25 less the returned payment, then keeps the unpaid books without a name on day 80", async () => {
  await earned(2);
  await ready();
  const { id: statementId } = await db.creatorStatement.findFirstOrThrow({
    where: { creatorUserId: creator, period: MARCH },
  });
  await db.creatorQuestion.create({
    data: {
      statementId,
      lineKey: "players",
      userId: creator,
      says: "My private question",
      askedAt: at(APRIL, 10),
      answer: "A private answer",
      answeredAt: at(APRIL, 11),
      answeredById: "staff",
    },
  });
  const clock = new TestClock("2027-03-28T18:00:00Z"),
    files = new MemoryFileStore();
  await requestDeletion({ prisma: db, clock }, creator);
  clock.advance({ days: 15 });
  const purge = () =>
    purgeDueAccounts({
      prisma: db,
      clock,
      files,
      secret: "test-secret-that-is-long-enough",
      money: leavers(true, clock, db, true),
    });
  expect(await purge()).toBe(0);
  await end(await partial(50), "pay");
  await refund();
  expect(await due(clock)).toBe(188n);
  await finish(APRIL);
  expect(await lines()).toEqual([[APRIL, "player_back", 188]]);
  clock.set("2027-06-15T18:00:00Z");
  const people = await ledger(tx => whoIsPaid(tx, MAY, clock));
  expect(people.find(row => row.userId === creator)).toMatchObject({ state: "ready", owedCents: 188n });
  const retained = async () => ({
    counted: await db.playerCounted.findMany({ orderBy: { playerUserId: "asc" } }),
    lines: await db.creatorLine.findMany(),
    statements: await db.creatorStatement.findMany({ orderBy: { period: "asc" } }),
    versions: await db.poolVersion.findMany(),
    holds: await db.creatorHold.findMany(),
    players: await db.creatorHoldPlayer.findMany(),
  });
  const before = await retained();
  for (const rows of Object.values(before)) expect(rows.length).toBeGreaterThan(0);
  clock.set("2027-06-30T18:00:00Z");
  expect(await purge()).toBe(0);
  expect(await db.creatorQuestion.count()).toBe(1);
  clock.advance({ days: 1 });
  expect(await purge()).toBe(1);
  expect(await retained()).toEqual(before);
  expect([await db.creatorQuestion.count(), await db.playerBrought.count()]).toEqual([0, 0]);
  expect(await db.user.findUnique({ where: { id: creator } })).toMatchObject({ status: "deleted", name: "Deleted" });
  const staff = await asRequest(db, () => everyoneOwed(MAY, clock));
  expect(staff.find(row => row.userId === creator)).toMatchObject({ gone: true, state: "no-way", cents: 188 });
});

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
  expect((await preview(new TestClock(back))).find(row => row.userId === creator)).toMatchObject({
    state: "small",
    owedCents: 2400n,
  });
  expect(await list(clockAt(11))).toMatchObject({ count: 1, totalCents: 2588n });
  await turn("lost");
  expect(await sent()).toEqual([[creator, 2400]]);
});

it("keeps back only what an open hold left, and takes a partial fake finding off the future refund", async () => {
  await earned();
  await ready(3000);
  const id = await partial(50);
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
  await partial(50);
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
  const second = await books.game(maker),
    other = await books.person();
  player = await books.person();
  charge = await books.charge(paid, { userId: player });
  for (const [gameId, who] of [
    [game, creator],
    [second, other],
  ] as const) {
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
  const other = await books.person(),
    clock = clockAt(12);
  await ready(3000, other);
  const bytes = async () => {
    const row = (await preview(clock)).find(one => one.userId === other)!;
    expect(row).toMatchObject({ owedCents: 3000n, state: "ready" });
    return JSON.stringify([await page(clock, other), row, listOf(MARCH, [row])], (_, value) =>
      typeof value === "bigint" ? String(value) : value,
    );
  };
  const before = await bytes();
  await refund();
  expect(await bytes()).toBe(before);
  await list(clock);
  expect(await sent()).toEqual([[other, 3000]]);
});
