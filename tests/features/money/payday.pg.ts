import { afterAll, beforeAll, beforeEach, describe, expect, it, spyOn } from "bun:test";
import { payoutsOf, taxFormsOf } from "../../../src/features/money/adapters.ts";
import { toMonth } from "../../../src/features/money/calendar.ts";
import { PAY_STATES, type PayState } from "../../../src/features/money/pay-state.ts";
import { askForPayday } from "../../../src/features/money/payday.ts";
import type { Payouts, TaxForms } from "../../../src/features/money/ports.ts";
import { inLedger, postEntry, type LedgerLine, type LedgerTx } from "../../../src/features/money/store/ledger.ts";
import {
  approvePayday,
  buildPayday,
  PaydayRefused,
  payeesOf,
  peopleOwed,
  stopPayday,
  whoIsPaid,
  type AgreedList,
} from "../../../src/features/money/store/payday.ts";
import { asRequest, booksIn } from "../../support/books.ts";
import { empty } from "../../support/empty.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// The payday list for March 2027. Ways are fixed at midnight as 10 April begins in Chicago, 05:00 UTC, and it is sent from Thursday 15 April on.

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
  await empty(db, "PayRun", "PayoutWay", "PayoutPerson", "AccountHold", "ShareAsk", "StaffAsk");
});

const NOW = new Date("2027-04-12T16:00:00Z"),
  MARCH = toMonth("2027-03"),
  EARLY = new Date("2027-03-20T12:00:00Z"),
  LATE = new Date("2027-04-10T05:00:00Z");
const at = (now: Date) => new TestClock(now.toISOString());
let made = 0;
const way = (userId: string, addedAt = EARLY, more: { refusedAt?: Date; confirmAskedAt?: Date } = {}) =>
  db.payoutWay.create({
    data: { id: "way" + ++made, userId, kind: "bank", token: "fake-bank:" + made, last4: "4417", addedAt, ...more },
  });
/** An adult with a bank, a passed check and a form that is done. */
async function payee(
  more: { adultOn?: Date; check?: "waiting" | "failed" | "passed"; tax?: "none" | "done"; ways?: false } = {},
) {
  const userId = await books.person(),
    { adultOn = new Date("2015-01-01"), check = "passed", tax = "done" } = more;
  await db.user.update({ where: { id: userId }, data: { adultOn } });
  await db.payoutPerson.create({ data: { userId, check, checkAt: EARLY, tax, taxAt: EARLY } });
  if (more.ways !== false) await way(userId);
  return userId;
}
/** Money that moves on an account someone is paid from, in the open month. */
const moves = (key: string, ...lines: LedgerLine[]) =>
  asRequest(db, () =>
    inLedger(async tx => {
      await tx.ledgerPeriod.createMany({ data: { period: "2027-04" }, skipDuplicates: true });
      await postEntry(tx, { key: `fix:${key}`, period: toMonth("2027-04"), kind: "correction", lines });
    }),
  );
const leaves = (userId: string) =>
  db.moneyLeaving.create({ data: { userId, lastDay: new Date("2027-04-11"), at: NOW } });
/** A studio lost this much to disputes in a month that isn't final. */
const loses = (makerUserId: string, cents: number, period = "2027-04") =>
  db.studioLine.create({
    data: { makerUserId, period, kind: "dispute", refId: "loss" + ++made, cents: -cents, at: NOW },
  });

const inTurn = <T>(work: (tx: LedgerTx) => Promise<T>) => asRequest(db, () => inLedger(work));
/** What the staff's ask does: the list, and the ask it goes with. */
const start = (
  askId: string,
  {
    by = "staff",
    ready = 10_000_00,
    now = NOW,
    heardAt = now,
  }: { by?: string; ready?: number; now?: Date; heardAt?: Date } = {},
) =>
  inTurn(async tx => {
    const list = await buildPayday(tx, askId, by, { readyCents: ready, heardAt }, at(now));
    await tx.staffAsk.create({
      data: { id: askId, kind: "payday", why: "March is final.", askedById: by, askedAt: now },
    });
    return list;
  });
const yes = (askId: string, agreed: AgreedList, by = "second", alone = false) =>
  inTurn(tx => approvePayday(tx, askId, agreed, { userId: by, alone }, at(NOW)));
const stop = (which: { id: string } | { askId: string }) =>
  inTurn(tx => stopPayday(tx, which, "The bank is closed.", "stopper", at(NOW)));
/** Why it was refused, or what else went wrong. */
const refused = (press: Promise<unknown>) =>
  press.then(
    () => null,
    error => (error instanceof PaydayRefused ? error.problem : error),
  );
const runs = () =>
  db.payRun.findMany({
    orderBy: [{ period: "asc" }, { createdAt: "asc" }],
    include: { payouts: { orderBy: { userId: "asc" } } },
  });
const states = async () => (await runs()).map(run => [run.state, ...run.payouts.map(({ state }) => state)]);
const theAsk = (id: string) => db.staffAsk.findUniqueOrThrow({ where: { id } });
/** A payout that the provider was asked to make, and nobody knows yet whether it did. */
const sending = (runId: string, userId: string, cents: number) =>
  db.payout.update({
    where: { runId_userId: { runId, userId } },
    data: { state: "sending", sentCents: cents, sendingAt: NOW },
  });

describe("who is on the list", () => {
  it("is everyone who can be paid, and everyone else has the first reason why not", async () => {
    // Everyone is owed $25, which is the least there is, but for those whose reason is the amount.
    const who: Record<Exclude<PayState, "off">, string> = {
      suspended: await payee(),
      "in-flight": await payee(),
      owes: await payee(),
      nothing: await payee(),
      "under-18": await payee({ adultOn: new Date("2027-04-13") }),
      "no-way": await payee({ ways: false }),
      "bank-no": await payee({ ways: false }),
      confirm: await payee({ ways: false }),
      checking: await payee({ check: "waiting" }),
      "check-no": await payee({ check: "failed" }),
      tax: await payee({ tax: "none" }),
      "next-time": await payee({ ways: false }),
      small: await payee(),
      "pay-no": await payee(),
      ready: await payee(),
    };
    expect(Object.keys(who)).toEqual(PAY_STATES.filter(state => state !== "off"));
    await db.accountHold.create({
      data: { userId: who.suspended, kind: "for_good", reason: "fraud", fromAt: EARLY, madeById: "staff" },
    });
    await db.payRun.create({
      data: {
        kind: "makers",
        period: "2027-02",
        state: "approved",
        askId: "february",
        count: 1,
        totalCents: 100n,
        listHash: "h",
        startsOn: new Date("2027-03-15"),
        createdById: "staff",
        createdAt: EARLY,
        payouts: {
          create: {
            userId: who["in-flight"],
            wayId: "way",
            cents: 100,
            sentCents: 100,
            state: "sending",
            createdAt: EARLY,
          },
        },
      },
    });
    for (const [period, reason] of [
      ["2026-12", "person"],
      ["2027-01", "other"],
    ] as const)
      await db.payRun.create({
        data: {
          kind: "makers",
          period,
          state: "done",
          askId: period,
          count: 1,
          totalCents: 100n,
          listHash: "h",
          startsOn: EARLY,
          createdById: "staff",
          createdAt: EARLY,
          payouts: {
            create: {
              userId: who["pay-no"],
              wayId: "way",
              cents: 100,
              sentCents: 100,
              state: "failed",
              reason,
              createdAt: EARLY,
            },
          },
        },
      });
    await leaves(who.nothing);
    await loses(who.nothing, 2501);
    await way(who["bank-no"], EARLY, { refusedAt: NOW });
    await way(who.confirm, EARLY, { confirmAskedAt: NOW });
    await way(who["next-time"], LATE);
    // A way saved too late changes nothing for someone with an older one.
    await way(who.ready, LATE);
    const cents = (state: string) => (state === "owes" ? -5 : state === "small" ? 2499 : 2500);
    await books.final(MARCH, ...Object.entries(who).map(([state, userId]): [string, number] => [userId, cents(state)]));

    const list = await start("ask");
    expect(
      Object.fromEntries(
        list.people.map(({ userId, state }) => [Object.entries(who).find(([, id]) => id === userId)![0], state]),
      ),
    ).toEqual(Object.fromEntries((Object.keys(who) as PayState[]).map(state => [state, state])));
    expect(
      list.people
        .filter(({ wayId }) => wayId)
        .map(({ userId }) => userId)
        .sort(),
    ).toEqual([who.ready, who["pay-no"]].sort());
    expect(list).toMatchObject({ month: MARCH, startsOn: "2027-04-15", count: 2, totalCents: 5000n, closed: [] });
    // The bank they had as the 10th began, and not the one they saved since.
    const { id: wayId } = await db.payoutWay.findFirstOrThrow({
      where: { userId: who.ready },
      orderBy: { addedAt: "asc" },
    });
    expect((await runs()).at(-1)).toMatchObject({
      id: list.runId,
      kind: "makers",
      period: MARCH,
      state: "asked",
      askId: "ask",
      count: 2,
      totalCents: 5000n,
      listHash: list.hash,
      startsOn: new Date("2027-04-15"),
      createdById: "staff",
      createdAt: NOW,
      payouts: expect.arrayContaining([
        expect.objectContaining({ userId: who.ready, wayId, cents: 2500, sentCents: null, state: "ready" }),
      ]),
    });
    // The page reads the same later.
    expect(await inTurn(tx => whoIsPaid(tx, MARCH, at(NOW)))).toEqual(list.people);
  });

  it("pays one person in three studios once, and nobody what is held", async () => {
    const [three, held] = [await payee(), await payee()];
    await books.final(MARCH, [three, 1000], [three, 1200], [held, 9000], [three, 800]);
    await moves("hold", [`maker:${held}:payable`, 4000n], ["held:one", -4000n]);
    expect((await start("ask")).totalCents).toBe(8000n);
    expect((await runs())[0]!.payouts.map(({ userId, cents }) => [userId, cents]).sort()).toEqual(
      [
        [three, 3000],
        [held, 5000],
      ].sort(),
    );
  });

  it("keeps back what open months already take from someone who is leaving, and has no least amount for them", async () => {
    const [leaver, stays, partner, small] = [await payee(), await payee(), await payee(), await payee()];
    // The leaver has 30% of their partner's studio.
    const { id: askId } = await db.shareAsk.create({
      data: { studioUserId: partner, state: "agreed", askedAt: EARLY, endedAt: EARLY },
    });
    await db.splitVersion.create({
      data: {
        studioUserId: partner,
        fromPeriod: "2027-01",
        askId,
        at: EARLY,
        shares: {
          create: [
            { userId: leaver, percent: 30 },
            { userId: partner, percent: 70 },
          ],
        },
      },
    });
    await books.final(MARCH, [leaver, 5000], [stays, 5000], [partner, 5000], [small, 1]);
    for (const userId of [leaver, small]) await leaves(userId);
    for (const userId of [leaver, stays]) await loses(userId, 1200);
    await loses(partner, 1000);
    // A month above zero is no reason to pay more: it can still go down. And after their last day the partner's month is the partner's alone.
    await db.studioLine.create({
      data: { makerUserId: leaver, period: "2027-05", kind: "dispute_back", refId: "back", cents: 900, at: NOW },
    });
    await loses(partner, 700, "2027-05");
    const owed = Object.fromEntries(
      (await start("ask")).people.map(({ userId, state, owedCents }) => [userId, [state, owedCents]]),
    );
    expect(owed).toEqual({
      [leaver]: ["ready", 3500n],
      [stays]: ["ready", 5000n],
      [partner]: ["ready", 5000n],
      [small]: ["ready", 1n],
    });
    // The send reads the same about one person.
    expect(await inTurn(tx => peopleOwed(tx, at(NOW), leaver))).toMatchObject([
      { userId: leaver, owedCents: 3500n, leaving: true },
    ]);
    expect(await inTurn(tx => peopleOwed(tx, at(NOW), "nobody"))).toEqual([]);
    // Their own page reads it too, and has someone who is owed nothing.
    const none = await books.person(),
      pages = await inTurn(tx => payeesOf([leaver, none], at(NOW), tx));
    expect([pages.get(leaver)?.owedCents, pages.get(none)?.owedCents]).toEqual([3500n, 0n]);
  });

  it("says that someone who is gone has no way to be paid", async () => {
    const gone = await books.person();
    await db.user.update({ where: { id: gone }, data: { status: "deleted", adultOn: null } });
    await books.final(MARCH, [gone, 5000]);
    expect(await inTurn(tx => whoIsPaid(tx, MARCH, at(NOW)))).toEqual([
      { userId: gone, owedCents: 5000n, state: "no-way", wayId: null },
    ]);
  });
});

describe("there is no list", () => {
  it("while no month is final, for nobody, or for more than the provider holds ready", async () => {
    expect(await refused(start("ask"))).toBe("no-month");
    await books.close("2027-02");
    expect(await refused(start("ask"))).toBe("no-month");
    await db.ledgerPeriod.update({ where: { period: "2027-02" }, data: { state: "final", finalAt: NOW } });
    expect(await refused(start("ask"))).toBe("nobody");
    await books.final(MARCH, [await payee(), 3000], [await payee(), 4000]);
    expect(await start("ask", { ready: 6999 }).catch(error => error)).toMatchObject({
      problem: "short",
      missingCents: 1n,
    });
    expect([await runs(), await db.staffAsk.count()]).toEqual([[], 0]);
    expect(await start("ask", { ready: 7000 })).toMatchObject({ count: 2, totalCents: 7000n });
  });

  it("when what the provider holds was heard over two minutes ago", async () => {
    await books.final(MARCH, [await payee(), 3000]);
    const before = (ms: number) => new Date(NOW.getTime() - ms);
    expect(await refused(start("ask", { heardAt: before(120_001) }))).toBe("old");
    expect(await runs()).toEqual([]);
    expect(await start("ask", { heardAt: before(120_000) })).toMatchObject({ count: 1 });
  });

  it("when the payday has one: two presses are one list, also at one moment and after the yes", async () => {
    await books.final(MARCH, [await payee(), 3000]);
    const both = await Promise.all([refused(start("one")), refused(start("two"))]);
    expect(both.sort()).toEqual(["already", null]);
    const [run] = await runs();
    expect(await db.staffAsk.findMany({ select: { id: true } })).toEqual([{ id: run!.askId }]);
    await yes(run!.askId, { count: 1, totalCents: 3000n, hash: run!.listHash });
    expect(await refused(start("three"))).toBe("already");
    expect(await states()).toEqual([["approved", "ready"]]);
  });
});

describe("the second yes", () => {
  it("is for the list that is kept, and no other", async () => {
    const [one, two] = [await payee(), await payee()];
    await books.final(MARCH, [one, 3000], [two, 4000]);
    const first = await start("first");
    for (const wrong of [{ count: 1 }, { totalCents: 6999n }, { hash: "0".repeat(64) }])
      expect(await refused(yes("first", { ...first, ...wrong }))).toBe("changed");
    // The same people, amounts and ways are the same list.
    await stop({ id: first.runId });
    const again = await start("again");
    expect(again.hash).toBe(first.hash);

    // Each of these is as many people and as much money as before.
    const swap = () => moves("swap", [`maker:${one}:payable`, -1000n], [`maker:${two}:payable`, 1000n]);
    const moved = () => way(one, new Date("2027-04-01T12:00:00Z"));
    let last = again;
    for (const change of [swap, moved]) {
      await stop({ id: last.runId });
      await change();
      const next = await start("after" + ++made);
      expect(next).toMatchObject({ count: first.count, totalCents: first.totalCents });
      expect(next.hash).not.toBe(last.hash);
      const { askId } = await db.payRun.findUniqueOrThrow({ where: { id: next.runId } });
      expect(await refused(yes(askId, last))).toBe("changed");
      last = next;
    }
    // The first list is over, whatever was agreed about it.
    expect(await refused(yes("first", first))).toBe("over");
    expect(await refused(yes("no such ask", first))).toBe("over");
    expect((await states()).map(([state]) => state).sort()).toEqual(["asked", "stopped", "stopped", "stopped"]);
  });

  it("is for the list as it was made, whatever changed since: the send looks at each person again", async () => {
    const [moved, refusedBank, asked, held, suspended] = [
      await payee(),
      await payee(),
      await payee(),
      await payee(),
      await payee(),
    ];
    await books.final(MARCH, ...[moved, refusedBank, asked, held, suspended].map((id): [string, number] => [id, 3000]));
    const list = await start("ask"),
      before = (await runs())[0]!.payouts;
    await way(moved, new Date("2027-04-12T17:00:00Z"));
    await db.payoutWay.updateMany({ where: { userId: refusedBank }, data: { refusedAt: NOW } });
    await db.payoutWay.updateMany({ where: { userId: asked }, data: { confirmAskedAt: NOW } });
    await moves("hold", [`maker:${held}:payable`, 1000n], ["held:one", -1000n]);
    await db.accountHold.create({
      data: { userId: suspended, kind: "for_good", reason: "fraud", fromAt: EARLY, madeById: "staff" },
    });
    await yes("ask", list);
    expect((await runs())[0]).toMatchObject({ state: "approved", count: 5, totalCents: 15000n });
    expect((await runs())[0]!.payouts).toEqual(before);
  });

  it("sends nothing, and is given once", async () => {
    await books.final(MARCH, [await payee(), 3000]);
    const list = await start("ask"),
      before = await books.accounts();
    await yes("ask", list);
    expect((await runs())[0]).toMatchObject({
      state: "approved",
      approvedAt: NOW,
      endedAt: null,
      payouts: [{ state: "ready", sentCents: null }],
    });
    expect([await books.accounts(), await db.payoutCall.count()]).toEqual([before, 0]);
    expect(await refused(yes("ask", list))).toBe("over");
  });

  it("isn't the asker's own, unless they are alone, and then also with their own pay on the list", async () => {
    const asker = await payee(),
      other = await payee();
    await books.final(MARCH, [asker, 3000], [other, 3000]);
    const list = await start("ask", { by: asker });
    expect(await refused(yes("ask", list, asker))).toBe("own");
    expect(await states()).toEqual([["asked", "ready", "ready"]]);
    // Someone else may, with their own pay on it: the asker's hand is on that.
    await yes("ask", list, other);
    await stop({ askId: "ask" });
    const alone = await start("alone", { by: asker });
    await yes("alone", alone, asker, true);
    expect(await db.payRun.findUnique({ where: { id: alone.runId }, include: { payouts: true } })).toMatchObject({
      state: "approved",
      payouts: expect.arrayContaining([expect.objectContaining({ userId: asker, state: "ready" })]),
    });
  });
});

describe("a list that ends", () => {
  it.each(["no", "taken_back", "stop", "stop after the yes"] as const)(
    "by %s frees the month at once, and pays nobody",
    async how => {
      const userId = await payee();
      await books.final(MARCH, [userId, 3000]);
      const list = await start("ask");
      if (how === "stop after the yes") await yes("ask", list);
      // The staff's answer is written first, in the same transaction.
      const answered = { answeredById: "second", answeredAt: NOW };
      if (how === "no" || how === "taken_back")
        await db.staffAsk.update({ where: { id: "ask" }, data: { answer: how, ...answered } });
      if (how === "stop after the yes")
        await db.staffAsk.update({ where: { id: "ask" }, data: { answer: "yes", ...answered } });
      expect(await stop(how === "no" || how === "taken_back" ? { askId: "ask" } : { id: list.runId })).toEqual({
        leftOut: 1,
        sending: 0,
      });
      expect((await runs())[0]).toMatchObject({
        state: "stopped",
        why: "The bank is closed.",
        endedAt: NOW,
        payouts: [{ state: "left_out", reason: "stopped", endedAt: NOW }],
      });
      // Only a Stop takes back an ask that still waits. An answer that was given stays.
      expect(await theAsk("ask")).toMatchObject(
        how === "stop"
          ? { answer: "taken_back", answeredById: "stopper", answeredAt: NOW }
          : { answer: how === "stop after the yes" ? "yes" : how, ...answered },
      );
      expect([await refused(stop({ id: list.runId })), await refused(yes("ask", list))]).toEqual(["over", "over"]);
      expect(await start("next")).toMatchObject({ count: 1, totalCents: 3000n });
    },
  );

  it("can't call back what is on its way, and the next list leaves that person out", async () => {
    const [gone, waits] = [await payee(), await payee()];
    await books.final(MARCH, [gone, 3000], [waits, 4000]);
    const list = await start("ask");
    await yes("ask", list);
    await sending(list.runId, gone, 3000);
    expect(await stop({ id: list.runId })).toEqual({ leftOut: 1, sending: 1 });
    // They earn more meanwhile, and still wait until it is known what became of the first.
    const next = await start("next");
    expect(next).toMatchObject({ count: 1, totalCents: 4000n });
    expect(next.people.find(({ userId }) => userId === gone)).toMatchObject({ state: "in-flight", wayId: null });
    expect((await db.payout.findMany({ where: { runId: list.runId } })).map(({ state }) => state).sort()).toEqual([
      "left_out",
      "sending",
    ]);
  });

  it("is stopped or was never approved, when a yes and a Stop come at one moment", async () => {
    await books.final(MARCH, [await payee(), 3000]);
    const list = await start("ask");
    const [said] = await Promise.all([refused(yes("ask", list)), stop({ id: list.runId })]);
    expect([null, "over"]).toContain(said);
    expect(await states()).toEqual([["stopped", "left_out"]]);
  });
});

describe("a newer month's list", () => {
  const MAY = new Date("2027-05-12T16:00:00Z");

  it.each([false, true])("closes the one before, and has what that one didn't send, approved %p", async approved => {
    const [gone, waits] = [await payee(), await payee()];
    await books.final(MARCH, [gone, 3000], [waits, 4000]);
    const march = await start("march");
    if (approved) {
      await yes("march", march);
      await sending(march.runId, gone, 3000);
    }
    await books.final("2027-04", [waits, 500]);
    const april = await start("april", { now: MAY });
    expect(april).toMatchObject({
      month: "2027-04",
      startsOn: "2027-05-17",
      closed: ["2027-03"],
      count: approved ? 1 : 2,
      totalCents: approved ? 4500n : 7500n,
    });
    expect((await runs())[0]).toMatchObject({
      period: MARCH,
      state: "stopped",
      why: "The list for 2027-04 took its place",
      endedAt: MAY,
    });
    expect((await runs())[0]!.payouts.map(({ state }) => state).sort()).toEqual([
      "left_out",
      approved ? "sending" : "left_out",
    ]);
    expect(await theAsk("march")).toMatchObject({ answer: "taken_back", answeredById: "staff" });
    // Nobody can go back to it.
    expect(await refused(yes("march", march))).toBe("over");
  });

  it("closes one that was asked for and has nobody left on it, so its ask doesn't wait for good", async () => {
    const [gone, waits] = [await payee(), await payee()];
    await books.final(MARCH, [gone, 3000]);
    await start("march");
    // Their account was deleted.
    await db.payout.updateMany({ where: { userId: gone }, data: { state: "left_out", reason: "gone", endedAt: NOW } });
    await books.final("2027-04", [waits, 3000]);
    expect((await start("april", { now: MAY })).closed).toEqual(["2027-03"]);
    expect((await runs())[0]).toMatchObject({ state: "stopped", payouts: [{ state: "left_out", reason: "gone" }] });
    expect(await theAsk("march")).toMatchObject({ answer: "taken_back" });
  });

  it("leaves one alone that has nothing left to send, and one that it can't take the place of", async () => {
    const [gone, waits] = [await payee(), await payee()];
    await books.final(MARCH, [gone, 3000]);
    const march = await start("march");
    await yes("march", march);
    await books.final("2027-04", [waits, 3000]);
    expect(await refused(start("april", { now: MAY, ready: 1 }))).toBe("short");
    expect(await states()).toEqual([["approved", "ready"]]);
    await sending(march.runId, gone, 3000);
    expect((await start("april", { now: MAY })).closed).toEqual([]);
    expect(await states()).toEqual([
      ["approved", "sending"],
      ["asked", "ready"],
    ]);
  });
});

describe("what the provider is asked before a list", () => {
  const root = { auth: { production: false } } as never;
  let asked: string[];
  beforeEach(() => {
    asked = [];
  });
  const free = async () =>
    (
      await db.$queryRaw<
        { free: boolean }[]
      >`SELECT pg_try_advisory_xact_lock(hashtextextended('money:ledger', 0)) AS free`
    )[0]!.free;
  /** Everyone's check has passed by now and their form is done, unless `person` says something else. */
  const ask = (
    ports: { person?: Payouts["person"]; held?: Payouts["held"]; state?: TaxForms["state"] } = {},
    clock = at(NOW),
  ) =>
    asRequest(db, () =>
      askForPayday(
        root,
        clock,
        {
          ...payoutsOf(root),
          held: async () => {
            asked.push("held " + (await free()));
            return { readyCents: 7000, comingCents: 5, owedCents: 5 };
          },
          person: async userId => {
            asked.push("check " + userId);
            return { check: "passed", bank: null };
          },
          ...ports,
        },
        {
          ...taxFormsOf(root),
          state: async userId => {
            asked.push("tax " + userId);
            return { state: "done" };
          },
          ...ports,
        },
      ),
    );
  const checks = async (userId: string) => {
    const row = await db.payoutPerson.findUnique({ where: { userId } });
    return [row?.check, row?.tax];
  };

  it("is about those the list would pay if they were good, and who weren't when last asked about", async () => {
    const good = await payee(),
      checking = await payee({ check: "waiting" }),
      form = await payee({ tax: "none" }),
      nowhere = await payee({ check: "waiting", ways: false }),
      owes = await payee({ check: "waiting" });
    const small = await payee({ check: "waiting" }),
      refusedBank = await payee({ check: "waiting" }),
      suspended = await payee({ check: "waiting" });
    await db.payoutWay.updateMany({ where: { userId: refusedBank }, data: { refusedAt: NOW } });
    await db.accountHold.create({
      data: { userId: suspended, kind: "for_good", reason: "fraud", fromAt: EARLY, madeById: "staff" },
    });
    const fresh = await books.person(),
      leaver = await payee({ check: "waiting" }),
      gone = await payee({ check: "waiting" });
    await way(fresh);
    await db.user.update({ where: { id: fresh }, data: { adultOn: new Date("2015-01-01") } });
    await db.user.update({ where: { id: leaver }, data: { status: "pending_deletion" } });
    await db.user.update({ where: { id: gone }, data: { status: "deleted" } });
    await db.payoutWay.deleteMany({ where: { userId: gone } });
    // Nobody is asked while no month is final.
    expect(await ask()).toEqual({ readyCents: 7000, heardAt: NOW, notAsked: 0 });
    expect(asked.splice(0)).toEqual(["held true"]);
    await books.final(
      MARCH,
      ...[good, checking, form, nowhere, fresh, leaver, gone, refusedBank, suspended].map((id): [string, number] => [
        id,
        3000,
      ]),
      [owes, -3000],
      [small, 2499],
    );
    expect(await ask()).toEqual({ readyCents: 7000, heardAt: NOW, notAsked: 0 });
    expect(asked.pop()).toBe("held true");
    expect(asked.sort()).toEqual(
      ["check " + checking, "check " + fresh, "check " + leaver, "tax " + form, "tax " + fresh].sort(),
    );
    for (const userId of [checking, form, fresh, leaver]) expect(await checks(userId)).toEqual(["passed", "done"]);
    for (const userId of [nowhere, owes, gone, small, refusedBank, suspended])
      expect(await checks(userId)).toEqual(["waiting", "done"]);
  });

  it("asks again about a good check or form that is over 30 days old, and believes the answer", async () => {
    const [fresh, oldCheck, oldForm] = [await payee(), await payee(), await payee()],
      days = (n: number) => new Date(NOW.getTime() - n * 864e5);
    await db.payoutPerson.update({ where: { userId: fresh }, data: { checkAt: days(30), taxAt: days(30) } });
    await db.payoutPerson.update({ where: { userId: oldCheck }, data: { checkAt: days(31) } });
    await db.payoutPerson.update({ where: { userId: oldForm }, data: { taxAt: days(31) } });
    await books.final(MARCH, ...[fresh, oldCheck, oldForm].map((id): [string, number] => [id, 3000]));
    await ask({ person: async () => ({ check: "failed", bank: null }) });
    expect(asked).toEqual(["tax " + oldForm, "held true"]);
    expect(await Promise.all([fresh, oldCheck, oldForm].map(checks))).toEqual([
      ["passed", "done"],
      ["failed", "done"],
      ["passed", "done"],
    ]);
    // What was just said is new again, so only the one that isn't good any more is asked about.
    asked = [];
    await ask();
    expect(asked).toEqual(["check " + oldCheck, "held true"]);
  });

  it("reaches everyone after a few presses, however long someone's answer takes, and says about how many nothing new is known", async () => {
    const people: string[] = [];
    for (let n = 0; n < 11; n++) people.push(await payee({ check: "waiting" }));
    await books.final(MARCH, ...people.map((id): [string, number] => [id, 3000]));
    const clock = at(NOW),
      silent = new Set(people);
    const person: Payouts["person"] = async userId => {
      if (!silent.has(userId)) return { check: "passed", bank: null };
      clock.advance({ seconds: 21 });
      return { down: true };
    };
    // Two of them use up the 40 seconds, and nothing is known about those two either.
    expect(await ask({ person }, clock)).toMatchObject({ notAsked: 11 });
    for (const userId of people.slice(2)) silent.delete(userId);
    for (let press = 0; press < 12; press++) {
      clock.advance({ minutes: 1 });
      await ask({ person }, clock);
    }
    expect(
      (await db.payoutPerson.findMany({ where: { check: "waiting" } })).map(({ userId }) => userId).sort(),
    ).toEqual(people.slice(0, 2).sort());
  });

  it("keeps what was said last about someone it can't say, and what became good meanwhile, and holds up nobody", async () => {
    const [silent, broken, meanwhile, fine, unkept, purged] = [
      await payee({ check: "waiting" }),
      await payee({ check: "waiting" }),
      await payee({ check: "waiting" }),
      await payee({ check: "waiting" }),
      await payee({ check: "waiting" }),
      await payee({ check: "waiting" }),
    ];
    await books.final(
      MARCH,
      ...[silent, broken, meanwhile, fine, unkept, purged].map((id): [string, number] => [id, 3000]),
    );
    const person: Payouts["person"] = async userId => {
      if (userId === silent) return { down: true };
      if (userId === broken) throw new Error("no answer");
      // No column takes this, so keeping it fails.
      if (userId === unkept) return { check: "no such answer" as never, bank: null };
      if (userId === purged) {
        await db.payoutPerson.delete({ where: { userId } });
        await db.user.update({ where: { id: userId }, data: { status: "deleted" } });
      }
      if (userId !== meanwhile) return { check: "passed", bank: null };
      // They finished the form while an older answer was on its way.
      await db.payoutPerson.update({
        where: { userId },
        data: { check: "passed", checkAt: new Date(NOW.getTime() + 1) },
      });
      return { check: "waiting", bank: null };
    };
    const log = spyOn(console, "error").mockImplementation(() => {});
    try {
      // The two who got no answer, and the one whose answer wasn't kept.
      expect(await ask({ person })).toEqual({ readyCents: 7000, heardAt: NOW, notAsked: 3 });
      expect(log.mock.calls).toEqual([["What was said about someone before a payday was not kept"]]);
    } finally {
      log.mockRestore();
    }
    expect(await Promise.all([silent, broken, meanwhile, fine, unkept, purged].map(checks))).toEqual([
      ["waiting", "done"],
      ["waiting", "done"],
      ["passed", "done"],
      ["passed", "done"],
      ["waiting", "done"],
      [undefined, undefined],
    ]);
  });

  it("is refused when the provider can't say what it holds, and asks nobody while money is off", async () => {
    await books.final(MARCH, [await payee({ check: "waiting" }), 3000]);
    expect(await refused(ask({ held: async () => ({ down: true }) }))).toBe("down");
    expect(await refused(ask({ held: () => Promise.reject(new Error("no answer")) }))).toBe("down");
    asked = [];
    expect(await refused(asRequest(db, () => askForPayday({ auth: { production: true } } as never, at(NOW))))).toBe(
      "off",
    );
    expect([asked, await runs()]).toEqual([[], []]);
  });
});
