import { expect } from "bun:test";
import { addMonths } from "../../../../src/features/money/calendar.ts";
import { checkedMonth, closedMonth, twoBack } from "../../../support/closed-month.ts";
import { aStatement } from "../../../support/statement.ts";
import type { Drive } from "./drive.ts";

const months = "POST /api/staff/money/months/[month=month]/", room = "money", why = "It agrees with Coinflow.", check = expect.any(String) as string;

/** Close a month. A check is written down before its line, so both presses that make one are `later`. The one that asks has a line for its own check too. */
export const drives: Drive[] = [
  { press: months + "check", action: "month.check", room, limit: "api:staff:month:", later: true, make: async db => {
    const { month } = await closedMonth(db);
    return { params: { month }, body: { last: null }, stale: { last: "another" }, subject: { kind: "month", id: month }, detail: { check, agrees: true, differences: 0 } };
  } },
  { press: months + "file", action: "month.file", room, limit: "api:staff:month:", again: true, alone: true, make: async db => {
    const { books } = await closedMonth(db), month = addMonths(twoBack(), -1);
    await books.final(month, [await books.person(), 500]);
    return { params: { month }, body: { save: true }, subject: { kind: "month", id: month }, detail: { lines: 2 } };
  } },
  { press: months + "final", action: "ask.make", room, limit: "api:staff:month:", later: true, also: ["month.check"], make: async db => {
    const { month } = await closedMonth(db), { id } = await checkedMonth(db, month);
    return { params: { month }, body: { check: id, saw: [], alone: false }, stale: { check: "another", saw: [], alone: false }, subject: { kind: "month", id: month }, why };
  } },
  // Its own check finds a payout that is on its way, so nothing is asked.
  { press: months + "final", action: "month.check", room, limit: "api:staff:month:", later: true, status: 409, make: async db => {
    const { month } = await closedMonth(db), { id } = await checkedMonth(db, month), at = new Date();
    const run = await db.payRun.create({ data: { kind: "ruken", period: "1911-01", state: "approved", askId: "ask-own", count: 1, totalCents: 500, listHash: "h", startsOn: at, createdById: "staff", createdAt: at } });
    await db.payout.create({ data: { id: "own", runId: run.id, wayId: "way", cents: 500, sentCents: 500, state: "sending", sendingAt: at, createdAt: at } });
    return { params: { month }, body: { check: id, saw: [], alone: false }, stale: { check: "another", saw: [], alone: false }, subject: { kind: "month", id: month }, detail: { check, agrees: false, differences: 1 } };
  } },
  { press: "PUT /api/staff/asks/[id=id]", action: "month.final", room, limit: "api:staff:standing:", make: async db => {
    const { month } = await closedMonth(db), seen = await checkedMonth(db, month);
    const { id } = await db.staffAsk.create({ data: { kind: "money_final", subjectKind: "month", subjectId: month, why, payload: { ...JSON.parse(JSON.stringify(seen)), first: [] }, askedById: "job-lead", askedAt: new Date() } });
    return { params: { id }, body: { do: "yes" }, subject: { kind: "month", id: month }, detail: { check: seen.id } };
  } },
  { press: "PUT /api/staff/money/questions/[question=id]", action: "question.answer", room, limit: "api:staff:standing:", make: async db => {
    const mark = crypto.randomUUID(), { id: maker } = await db.user.create({ data: { name: "Fern", email: mark + "@example.test" } }), statementId = await aStatement(db, { maker, period: "1911-01" });
    const { id } = await db.statementQuestion.create({ data: { statementId, lineKey: "fans", userId: maker, says: "Why so few?", askedAt: new Date() } });
    return { params: { question: id }, body: { answer: "Four fans paid that month." }, subject: { kind: "account", id: maker } };
  } },
];
