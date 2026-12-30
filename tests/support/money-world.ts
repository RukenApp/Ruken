import { chicagoDayOf } from "../../src/lib/clock.ts";
import { monthOf, type Month } from "../../src/features/money/calendar.ts";
import type { Asked } from "../../src/features/money/looks.ts";
import { readyNow } from "../../src/features/money/store/cash-out.ts";
import { postDisputes } from "../../src/features/money/store/disputes.ts";
import { addFix } from "../../src/features/money/store/fixes.ts";
import { endHold, holdMoney, holdToEnd, studioMonth, type HoldEnd } from "../../src/features/money/store/holds.ts";
import { postPayments, postRefunds } from "../../src/features/money/store/incoming.ts";
import { inLedger, type LedgerTx } from "../../src/features/money/store/ledger.ts";
import {
  approveCashOut,
  approvePayday,
  buildCashOut,
  buildPayday,
  holdPayout,
  movePayout,
  PaydayRefused,
  payoutsDue,
  setAside,
} from "../../src/features/money/store/payday.ts";
import { moneyPage, statementPage } from "../../src/features/money/store/statements.ts";
import type { TestDatabase } from "../features/accounts/database.ts";
import { asRequest, booksIn, moneyDay, takingsSaying } from "./books.ts";
import { empty } from "./empty.ts";
import { goesFinal, shared } from "./final-month.ts";
import { TestClock } from "./test-clock.ts";

/**
 * Everything that can happen to makers' money, each by the store's own function, so that a test can put any two after one another. It has a time
 * of its own, and a minute passes with each thing that happens. Nobody comes back from one test in the next.
 */
export function moneyWorld(db: TestDatabase["prisma"]) {
  const books = booksIn(db);
  let now = new Date(0),
    made = 0;
  const passes = () => (now = new Date(now.getTime() + 60_000));
  const clock = () => new TestClock(now.toISOString());
  const inTurn = <T>(work: (tx: LedgerTx) => Promise<T>) => {
    passes();
    return asRequest(db, () => inLedger(work));
  };
  const post = () => asRequest(db, () => postPayments(moneyDay(takingsSaying(), now)));
  const owedOf = (studio: string, month: Month) => asRequest(db, () => inLedger(tx => studioMonth(tx, studio, month)));
  const seen = (userId: string) => asRequest(db, () => moneyPage(userId, { on: true, open: true }, clock()));
  const statement = (id: string, userId: string) => asRequest(db, () => statementPage(id, userId, clock()));

  return {
    books,
    owedOf,
    seen,
    statement,
    now: () => now,
    /** Empties the books and begins at this moment. Ruken has a bank and keeps nothing back. */
    async begin(at: string) {
      await books.clear();
      await empty(db, "RukenWay", "RukenReserve");
      await db.rukenWay.create({
        data: {
          id: "ruken-bank",
          kind: "bank",
          token: "fake-bank:ruken",
          last4: "7781",
          byId: "staff",
          at: new Date(at),
        },
      });
      now = new Date(at);
    },
    /** Time goes on to noon of this day in Chicago, or an hour later in summer. */
    to(day: string) {
      now = new Date(`${day}T18:00:00Z`);
    },
    /** Someone who can be paid: an adult with a bank, a passed check and a form that is done. */
    async payee() {
      const userId = await books.person(),
        at = new Date("2027-01-04T12:00:00Z");
      await db.user.update({ where: { id: userId }, data: { adultOn: new Date("2015-01-01") } });
      await db.payoutPerson.create({ data: { userId, check: "passed", checkAt: at, tax: "done", taxAt: at } });
      await db.payoutWay.create({
        data: { userId, kind: "bank", token: "fake-bank:" + userId, last4: "4417", addedAt: at },
      });
      return userId;
    },
    /** Someone buys the extra of a game: 319 for its studio, 136 for Ruken and 44 of fee. */
    async sale(maker: string, game: string) {
      passes();
      const id = await books.sale(game, maker, now.toISOString());
      await post();
      return id;
    },
    /** Someone new pays $9.99, or `cents`, 470 of the $9.99 for the pool, and plays this game for an hour. Half of the 470 is for the maker who brought them, if one did. */
    async member(game: string, broughtBy?: string, cents = 999) {
      passes();
      const userId = await books.person();
      if (broughtBy) await books.brought(userId, broughtBy, now.toISOString());
      const id = await books.charge(now.toISOString(), { userId, cents });
      await books.played(userId, game, chicagoDayOf(now.getTime()), 3600);
      await post();
      return id;
    },
    async refund(charge: string) {
      passes();
      await books.refund(charge, now.toISOString());
      return asRequest(db, () => postRefunds(moneyDay(takingsSaying(), now)));
    },
    /** The bank says something of a payment. */
    async bank(payment: string, state: "open" | "won" | "lost") {
      passes();
      const paymentId = "pay-" + payment,
        { cents } = await db.moneyIn.findUniqueOrThrow({ where: { paymentId } });
      const said = {
        id: "dp-" + payment,
        paymentId,
        cents,
        feeCents: 0,
        reason: "fraudulent",
        openedAt: now,
        respondBy: new Date(now.getTime() + 864e6),
        state,
      };
      const { posted } = await asRequest(db, () =>
        postDisputes(moneyDay({ ...takingsSaying(), disputes: async () => [said] }, now)),
      );
      if (posted !== 1) throw new Error(`Nothing was posted of ${payment}, ${state}`);
    },
    fix: (makerUserId: string, cents: number, about = monthOf(now.getTime())) =>
      inTurn(tx => addFix(tx, "fix" + ++made, { makerUserId, cents, about, says: "Put right." }, now)),
    /** From this month on a studio is shared like this. */
    shares(studio: string, from: Month, percents: Record<string, number>) {
      passes();
      return shared(db, studio, from, percents, now);
    },
    final(month: Month) {
      passes();
      return goesFinal(db, month, now);
    },

    /** Two people agree to a month's list. False when it has nobody. */
    async lists(month: Month) {
      const askId = "list" + ++made;
      const list = await inTurn(tx =>
        buildPayday(tx, askId, "staff", { readyCents: 100_000_00, heardAt: now }, clock()),
      ).catch((error: unknown) => {
        if (error instanceof PaydayRefused && error.problem === "nobody") return null;
        throw error;
      });
      if (list?.month && list.month !== month) throw new Error(`The list is for ${list.month}`);
      if (list) await inTurn(tx => approvePayday(tx, askId, list, { userId: "second", alone: false }, clock()));
      return !!list;
    },
    /** Sets aside all that may go now. Answers each payout that is on its way, by whose it is. */
    async sends() {
      const out: Record<string, string> = {};
      for (const id of await asRequest(db, () => payoutsDue(clock()))) {
        passes();
        const sent = await asRequest(db, () => setAside(id, clock()));
        if (typeof sent === "object") out[sent.person] = id;
      }
      return out;
    },
    /** Two people cash out all that is ready for Ruken, and it is on its way. Answers how much that is: nothing while nothing is ready, or one before it hasn't gone yet. */
    async cashesOut() {
      if (await db.payRun.count({ where: { kind: "ruken", state: { in: ["asked", "approved"] } } })) return 0;
      const cents = Number((await asRequest(db, () => readyNow())).ready.readyCents),
        askId = "cash" + ++made;
      if (!cents) return 0;
      const heard = () => ({ readyCents: 100_000_00, heardAt: now });
      await inTurn(tx => buildCashOut(tx, askId, "staff", { cents, wayId: "ruken-bank" }, heard(), clock()));
      await inTurn(tx => approveCashOut(tx, askId, { userId: "second", alone: false }, clock()));
      const { id } = await db.payout.findFirstOrThrow({ where: { run: { askId } }, select: { id: true } });
      passes();
      const sent = await asRequest(db, () => setAside(id, clock(), heard()));
      if (typeof sent !== "object") throw new Error(`Ruken's cash-out didn't go: ${sent}`);
      return sent.cents;
    },
    /** The provider says what became of a payout, one step after another. */
    moves: (payout: string, ...to: Asked[]) =>
      inTurn(async tx =>
        movePayout(tx, await holdPayout(tx, payout), to, { providerId: "co:" + payout, reason: "bank", now }),
      ),

    /** Holds what a page that was read just now would ask for: all of a studio's month, or one game's share. Answers the hold's id, or why there is none. */
    hold: (studio: string, month: Month, game: string | null = null) =>
      inTurn(async tx => {
        const owed = (await studioMonth(tx, studio, month))?.owed ?? 0,
          held = await holdMoney(tx, { studio, month, game, people: null, says: "plays", owed }, "checker", now);
        return typeof held === "string" ? { why: held } : { id: held.id };
      }),
    /** Two people end one. False when it can't end so. */
    end: (hold: string, how: HoldEnd) =>
      inTurn(async tx => {
        const asked = await holdToEnd(tx, hold, how);
        if (typeof asked === "string") return false;
        await endHold(tx, hold, how, { askId: "ask" + ++made, cents: asked.cents }, now);
        return true;
      }),

    /** Their account is gone, as it is once the 80 days are over: whatever they are owed still, nobody can pay them. Today is their last day. */
    async leaves(userId: string) {
      passes();
      await db.moneyLeaving.create({ data: { userId, lastDay: new Date(chicagoDayOf(now.getTime())), at: now } });
      await db.payoutWay.deleteMany({ where: { userId } });
      await db.payoutPerson.deleteMany({ where: { userId } });
      await db.user.update({ where: { id: userId }, data: { status: "deleted" } });
    },

    /** What each of these is owed. Below zero they owe it. */
    async owed(...people: string[]) {
      const accounts = await books.accounts();
      return people.map(id => 0 - (accounts[`maker:${id}:payable`] ?? 0));
    },
    /** What someone reads of a studio's month: how it stands on Money and since when it is paid, and on its statement when it was or will be paid and what went back. */
    async reads(userId: string, studio: string, month: Month) {
      const { id } = await db.statement.findUniqueOrThrow({
        where: { makerUserId_period: { makerUserId: studio, period: month } },
        select: { id: true },
      });
      const page = (await seen(userId))!,
        row = page.studios.flatMap(({ statements }) => statements).find(one => one.id === id)!,
        one = (await statement(id, userId))!;
      return {
        owed: page.pay!.cents,
        held: page.pay!.held.reduce((all, { cents }) => all + cents, 0),
        money: [row.mine, row.paidOn],
        statement: {
          paid: one.paid,
          coming: one.coming,
          fake: one.fake,
          mine: one.people.find(({ you }) => you)!.mine,
        },
      };
    },
  };
}
