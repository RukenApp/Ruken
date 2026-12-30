import { expect } from "bun:test";
import { addMonths, paydayOf } from "../../../../src/features/money/calendar.ts";
import { BANK, cashAsked, ownMoney } from "../../../support/cash-out.ts";
import { checkedMonth, closedMonth, twoBack } from "../../../support/closed-month.ts";
import { rowKey } from "../../../../src/features/staff/staff.ts";
import { codeApps, numbersNow, sealKey } from "../../../support/code-app.ts";
import { disputed } from "../../../support/dispute.ts";
import { finalMonth, heldOf } from "../../../support/final-month.ts";
import { creatorMonth } from "../../../support/creator-statement.ts";
import { aStatement } from "../../../support/statement.ts";
import { lastMonth, listed, lostPay, owing, toStart, walletOf } from "../../../support/payday.ts";
import type { TestDatabase } from "../../accounts/database.ts";
import type { Drive } from "./drive.ts";

const months = "POST /api/staff/money/months/[month=month]/",
  room = "money",
  why = "It agrees with Coinflow.",
  check = expect.any(String) as string;
const words = "They bought it and played it.",
  standing = "api:staff:standing:";
/** Everyone these presses are made by, with numbers that count. */
const pressers = ["jobmoney", "jobread_only"];

/** Books with a payment and no fix that waits, everyone's numbers, and the newest ask for a fix. */
async function fixable(db: TestDatabase["prisma"]) {
  await disputed(db);
  await codeApps(db, ...pressers);
  await db.staffAsk.updateMany({
    where: { kind: "money_fix", answer: null },
    data: { answer: "taken_back", answeredAt: new Date(), answeredById: "nobody" },
  });
  return (
    (await db.staffAsk.findFirst({ where: { kind: "money_fix" }, orderBy: [{ askedAt: "desc" }, { id: "desc" }] }))
      ?.id ?? null
  );
}

/** Last month is final and owes one person, and everyone's numbers count. */
async function payable(db: TestDatabase["prisma"]) {
  await owing(db, ["press-payee", 50_000]);
  await codeApps(db, ...pressers);
  return { kind: "payday", id: paydayOf(lastMonth()) };
}

/** Close a month. A check is written down before its line, so both presses that make one are `later`. The one that asks has a line for its own check too. */
export const drives: Drive[] = [
  {
    press: months + "check",
    action: "month.check",
    room,
    limit: "api:staff:month:",
    later: true,
    make: async db => {
      const { month } = await closedMonth(db);
      return {
        params: { month },
        body: { last: null },
        stale: { last: "another" },
        subject: { kind: "month", id: month },
        detail: { check, agrees: true, differences: 0 },
      };
    },
  },
  {
    press: months + "file",
    action: "month.file",
    room,
    limit: "api:staff:month:",
    again: true,
    alone: true,
    make: async db => {
      const { books } = await closedMonth(db),
        month = addMonths(twoBack(), -1);
      await books.final(month, [await books.person(), 500]);
      return { params: { month }, body: { save: true }, subject: { kind: "month", id: month }, detail: { lines: 2 } };
    },
  },
  {
    press: months + "final",
    action: "ask.make",
    room,
    limit: "api:staff:month:",
    later: true,
    also: ["month.check"],
    make: async db => {
      const { month } = await closedMonth(db),
        { id } = await checkedMonth(db, month);
      return {
        params: { month },
        body: { check: id, saw: [], alone: false },
        stale: { check: "another", saw: [], alone: false },
        subject: { kind: "month", id: month },
        why,
      };
    },
  },
  // Its own check finds a payout that is on its way, so nothing is asked.
  {
    press: months + "final",
    action: "month.check",
    room,
    limit: "api:staff:month:",
    later: true,
    status: 409,
    make: async db => {
      const { month } = await closedMonth(db),
        { id } = await checkedMonth(db, month),
        at = new Date();
      const run = await db.payRun.create({
        data: {
          kind: "ruken",
          period: "1911-01",
          state: "approved",
          askId: "ask-own",
          count: 1,
          totalCents: 500,
          listHash: "h",
          startsOn: at,
          createdById: "staff",
          createdAt: at,
        },
      });
      await db.payout.create({
        data: {
          id: "own",
          runId: run.id,
          wayId: "way",
          cents: 500,
          sentCents: 500,
          state: "sending",
          sendingAt: at,
          createdAt: at,
        },
      });
      return {
        params: { month },
        body: { check: id, saw: [], alone: false },
        stale: { check: "another", saw: [], alone: false },
        subject: { kind: "month", id: month },
        detail: { check, agrees: false, differences: 1 },
      };
    },
  },
  {
    press: "PUT /api/staff/asks/[id=id]",
    action: "month.final",
    room,
    limit: "api:staff:standing:",
    make: async db => {
      const { month } = await closedMonth(db),
        seen = await checkedMonth(db, month);
      const { id } = await db.staffAsk.create({
        data: {
          kind: "money_final",
          subjectKind: "month",
          subjectId: month,
          why,
          payload: { ...JSON.parse(JSON.stringify(seen)), first: [] },
          askedById: "joblead",
          askedAt: new Date(),
        },
      });
      return { params: { id }, body: { do: "yes" }, subject: { kind: "month", id: month }, detail: { check: seen.id } };
    },
  },
  // Disputes. Whatever Coinflow is told comes before the line, and is told again when the line couldn't be kept.
  {
    press: "PUT /api/staff/money/disputes/[dispute=id]",
    action: "dispute.fight",
    room,
    limit: standing,
    make: async db => {
      const { id } = await disputed(db);
      return {
        params: { dispute: id },
        body: { fight: words },
        subject: { kind: "dispute", id },
        why: words,
        detail: { cents: 499 },
      };
    },
  },
  {
    press: "PUT /api/staff/money/disputes/[dispute=id]",
    action: "ask.make",
    room,
    limit: standing,
    make: async db => {
      const { id } = await disputed(db);
      await codeApps(db, ...pressers);
      return {
        params: { dispute: id },
        body: { giveBack: true, why: words, code: await numbersNow(), alone: false },
        subject: { kind: "dispute", id },
        why: words,
        detail: { cents: 499 },
      };
    },
  },
  {
    press: "PUT /api/staff/asks/[id=id]",
    action: "dispute.give_back",
    room,
    limit: standing,
    make: async db => {
      const dispute = await disputed(db);
      await codeApps(db, ...pressers);
      const { id } = await db.staffAsk.create({
        data: {
          kind: "money_give_back",
          subjectKind: "dispute",
          subjectId: dispute.id,
          why: words,
          payload: { cents: 499, first: [dispute.buyer, dispute.studio] },
          askedById: "joblead",
          askedAt: new Date(),
        },
      });
      return {
        params: { id },
        body: { do: "yes", code: await numbersNow() },
        subject: { kind: "dispute", id: dispute.id },
        detail: { cents: 499 },
      };
    },
  },
  // A fix of Ruken's books.
  {
    press: "POST /api/staff/money/fixes",
    action: "ask.make",
    room,
    limit: standing,
    make: async db => {
      const last = await fixable(db),
        body = { against: "books", cents: 25, why: words, code: await numbersNow(), alone: false, last };
      return {
        params: {},
        body,
        stale: { ...body, last: "another" },
        subject: { kind: "money_fix", id: "books" },
        why: words,
        detail: { cents: 25 },
      };
    },
  },
  {
    press: "PUT /api/staff/asks/[id=id]",
    action: "money.fix",
    room,
    limit: standing,
    make: async db => {
      await fixable(db);
      const subject = { kind: "money_fix", id: "books" };
      const { id } = await db.staffAsk.create({
        data: {
          kind: "money_fix",
          subjectKind: subject.kind,
          subjectId: subject.id,
          why: words,
          payload: { cents: 25, first: [] },
          askedById: "joblead",
          askedAt: new Date(),
        },
      });
      return { params: { id }, body: { do: "yes", code: await numbersNow() }, subject, detail: { cents: 25 } };
    },
  },
  // A payday.
  {
    press: "POST /api/staff/money/payday",
    action: "ask.make",
    room,
    limit: "api:staff:month:",
    make: async db => {
      const subject = await payable(db),
        body = { code: await numbersNow(), alone: false, list: await toStart(db) };
      return {
        params: {},
        body,
        stale: { ...body, list: { ...body.list, cents: body.list.cents + 1 } },
        subject,
        why: expect.stringMatching(/^[A-Z][a-z]+ \d{4}'s pay\.$/) as string,
      };
    },
  },
  {
    press: "PUT /api/staff/asks/[id=id]",
    action: "payday.approve",
    room,
    limit: standing,
    make: async db => {
      const subject = await payable(db),
        { askId, list } = await listed(db, "joblead"),
        body = { do: "yes", code: await numbersNow(), list };
      return { params: { id: askId }, body, stale: { ...body, list: { ...list, cents: list.cents + 1 } }, subject };
    },
  },
  {
    press: "PUT /api/staff/money/payday/[run=id]",
    action: "payday.stop",
    room,
    limit: "api:staff:month:",
    make: async db => {
      const subject = await payable(db),
        { runId } = await listed(db, "joblead");
      return {
        params: { run: runId },
        body: { stop: true, why: words },
        subject,
        why: words,
        detail: { leftOut: 1, sending: 0 },
      };
    },
  },
  // A payout nobody can explain. Coinflow is asked first, and what it said is kept whatever becomes of the press, so all three are `later`.
  {
    press: "PUT /api/staff/money/payouts/[payout=id]",
    action: "payout.look",
    room,
    limit: standing,
    later: true,
    again: true,
    make: async db => {
      const { id } = await lostPay(db, "press-lost");
      return {
        params: { payout: id },
        body: { look: true },
        subject: { kind: "payout", id },
        detail: { state: "sending" },
      };
    },
  },
  {
    press: "PUT /api/staff/money/payouts/[payout=id]",
    action: "ask.make",
    room,
    limit: standing,
    later: true,
    make: async db => {
      const { id } = await lostPay(db, "press-lost");
      await codeApps(db, ...pressers);
      return {
        params: { payout: id },
        body: {
          coinflowSays: "not_sent",
          reference: null,
          why: words,
          code: await numbersNow(),
          alone: false,
          search: "none",
        },
        subject: { kind: "payout", id },
        why: words,
        detail: { said: "never-sent" },
      };
    },
  },
  {
    press: "PUT /api/staff/asks/[id=id]",
    action: "payout.said",
    room,
    limit: standing,
    later: true,
    make: async db => {
      const payout = await lostPay(db, "press-lost"),
        payload = {
          said: "arrived",
          number: "co-1",
          stands: { state: "sending", turn: 0, search: "none" },
          cents: 50_000,
          first: ["press-lost"],
        };
      await codeApps(db, ...pressers);
      const { id } = await db.staffAsk.create({
        data: {
          kind: "money_said",
          subjectKind: "payout",
          subjectId: payout.id,
          why: words,
          payload,
          askedById: "joblead",
          askedAt: new Date(),
        },
      });
      return {
        params: { id },
        body: { do: "yes", code: await numbersNow() },
        subject: { kind: "payout", id: payout.id },
        detail: { said: "arrived" },
      };
    },
  },
  // Held payouts. A Checker holds too, and only those who may move money end one.
  {
    press: "POST /api/staff/money/holds",
    action: "hold.make",
    room: "money_held",
    limit: standing,
    make: async db => {
      const { studio, month, game, one } = await finalMonth(db),
        body = {
          studio,
          month,
          game,
          people: [rowKey(sealKey, month, game)(one)],
          reason: "plays",
          note: words,
          owed: 1175,
        };
      return {
        params: {},
        body,
        stale: { ...body, owed: 1174 },
        subject: { kind: "hold", id: expect.any(String) as string },
        why: words,
        detail: { cents: 671, reason: "plays" },
      };
    },
  },
  {
    press: "POST /api/staff/money/plays",
    action: "account.whose",
    room: "money_held",
    limit: "api:staff:whose:",
    again: true,
    alone: true,
    make: async db => {
      const { studio, month, game, one } = await finalMonth(db),
        body = { studio, month, game, account: rowKey(sealKey, month, game)(one), why: "money" };
      return {
        params: {},
        body,
        stale: { ...body, account: "another" },
        subject: { kind: "account", id: one },
        why: "Money",
        detail: { why: "money" },
      };
    },
  },
  // Read only sees a payment and opens nobody's account.
  {
    press: "POST /api/staff/money/payments/[payment=id]",
    action: "account.whose",
    room,
    limit: "api:staff:whose:",
    again: true,
    alone: true,
    by: "money",
    make: async db => {
      const { id, buyer } = await disputed(db),
        { moneyInId } = await db.moneyDispute.findUniqueOrThrow({ where: { id } });
      return {
        params: { payment: moneyInId },
        body: { why: "money" },
        subject: { kind: "account", id: buyer },
        why: "Money",
        detail: { why: "money" },
      };
    },
  },
  {
    press: "PUT /api/staff/money/holds/[hold=id]",
    action: "ask.make",
    room: "money_held",
    limit: standing,
    make: async db => {
      const { id } = await heldOf(db, await finalMonth(db));
      await codeApps(db, ...pressers);
      return {
        params: { hold: id },
        body: { end: "pay", why: words, code: await numbersNow(), alone: false },
        subject: { kind: "hold", id },
        why: words,
        detail: { cents: 1175, end: "pay" },
      };
    },
  },
  ...(["pay", "fake"] as const).map((end): Drive => ({
    press: "PUT /api/staff/asks/[id=id]",
    action: "hold." + end,
    room: "money_held",
    limit: standing,
    make: async db => {
      const month = await finalMonth(db),
        hold = await heldOf(db, month);
      await codeApps(db, ...pressers);
      const { id } = await db.staffAsk.create({
        data: {
          kind: end === "pay" ? "money_hold_paid" : "money_hold_fake",
          subjectKind: "hold",
          subjectId: hold.id,
          why: words,
          payload: { cents: hold.cents, first: [month.studio, month.sharer] },
          askedById: "joblead",
          askedAt: new Date(),
        },
      });
      return {
        params: { id },
        body: { do: "yes", code: await numbersNow() },
        subject: { kind: "hold", id: hold.id },
        detail: { cents: 1175, end },
      };
    },
  })),
  {
    press: "PUT /api/staff/money/questions/[question=id]",
    action: "question.answer",
    room,
    limit: "api:staff:standing:",
    make: async db => {
      const mark = crypto.randomUUID(),
        { id: maker } = await db.user.create({ data: { name: "Fern", email: mark + "@example.test" } }),
        statementId = await aStatement(db, { maker, period: "1911-01" });
      const { id } = await db.statementQuestion.create({
        data: { statementId, lineKey: "fans", userId: maker, says: "Why so few?", askedAt: new Date() },
      });
      return {
        params: { question: id },
        body: { answer: "Four fans paid that month." },
        subject: { kind: "account", id: maker },
      };
    },
  },
  {
    press: "PUT /api/staff/money/questions/[question=id]",
    action: "question.answer",
    room,
    limit: standing,
    make: async db => {
      const { id: userId } = await db.user.create({
        data: { name: "Fern", email: crypto.randomUUID() + "@example.test" },
      });
      const statementId = await creatorMonth(db, userId, null, "studio", "game");
      const { id } = await db.creatorQuestion.create({
        data: { statementId, lineKey: "players-back", userId, says: "What changed?", askedAt: new Date() },
      });
      return {
        params: { question: id },
        body: { answer: "A payment went back." },
        subject: { kind: "account", id: userId },
      };
    },
  },
  // Whether a new wallet is really theirs.
  {
    press: "POST /api/staff/money/people/[id=id]/confirm",
    action: "money.confirm",
    room,
    limit: standing,
    make: async db => {
      const id = "press-wallet";
      // The wallet is for last month's payday, so that is the month that has to be final.
      await owing(db, [id, 50_000]);
      await db.payoutWay.deleteMany({ where: { userId: id } });
      await walletOf(db, id);
      return { params: { id }, body: { ask: true }, subject: { kind: "account", id } };
    },
  },
  // Ruken's cash-out, where it goes and what is kept back.
  {
    press: "POST /api/staff/money/cash-out",
    action: "ask.make",
    room,
    limit: "api:staff:month:",
    make: async db => {
      await ownMoney(db, 50_000);
      await codeApps(db, ...pressers);
      const body = { cents: 20_000, way: BANK, code: await numbersNow(), alone: false };
      return {
        params: {},
        body,
        stale: { ...body, cents: 50_001 },
        subject: { kind: "cash_out", id: "ruken" },
        why: "Ruken's own share.",
        detail: { cents: 20_000 },
      };
    },
  },
  {
    press: "PUT /api/staff/asks/[id=id]",
    action: "cash_out.approve",
    room,
    limit: standing,
    make: async db => {
      await ownMoney(db, 50_000);
      await codeApps(db, ...pressers);
      return {
        params: { id: await cashAsked(db, "joblead", 20_000) },
        body: { do: "yes", code: await numbersNow() },
        subject: { kind: "cash_out", id: "ruken" },
        detail: { cents: 20_000 },
      };
    },
  },
  {
    press: "PUT /api/staff/money/cash-out/[run=id]",
    action: "cash_out.stop",
    room,
    limit: "api:staff:month:",
    make: async db => {
      await ownMoney(db, 50_000);
      const { id } = await db.payRun.findFirstOrThrow({ where: { askId: await cashAsked(db, "joblead", 20_000) } });
      return {
        params: { run: id },
        body: { stop: true, why: words },
        subject: { kind: "cash_out", id: "ruken" },
        why: words,
        detail: { cents: 20_000 },
      };
    },
  },
  {
    press: "PUT /api/staff/money/way",
    action: "ask.make",
    room,
    limit: standing,
    hides: "Where Ruken's money goes wasn't saved",
    make: async db => {
      await ownMoney(db, 50_000);
      await codeApps(db, "jobowner");
      return {
        params: {},
        body: { kind: "bank", code: await numbersNow(), alone: false },
        subject: { kind: "ruken_way", id: "bank" },
        why: "Where Ruken's money goes.",
      };
    },
  },
  {
    press: "PUT /api/staff/asks/[id=id]",
    action: "cash_out.way",
    room,
    limit: standing,
    make: async db => {
      await ownMoney(db, 50_000);
      const subject = { kind: "ruken_way", id: "bank" };
      const { id } = await db.staffAsk.create({
        data: {
          kind: "money_way",
          subjectKind: subject.kind,
          subjectId: subject.id,
          why: "Where Ruken's money goes.",
          payload: { bank: "fake-bank:ruken", last4: "7781", first: [] },
          askedById: "jobowner",
          askedAt: new Date(),
        },
      });
      return { params: { id }, body: { do: "yes" }, subject };
    },
  },
  {
    press: "PUT /api/staff/money/reserve",
    action: "cash_out.keep",
    room,
    limit: standing,
    same: true,
    make: async db => {
      await ownMoney(db, 50_000);
      return {
        params: {},
        body: { costsCents: 60_000, backCents: 5_000 },
        subject: { kind: "ruken_reserve", id: "ruken" },
        detail: { costs: 60_000, back: 5_000 },
      };
    },
  },
];
