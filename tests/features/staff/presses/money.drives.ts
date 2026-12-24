import { expect } from "bun:test";
import { addMonths } from "../../../../src/features/money/calendar.ts";
import { checkedMonth, closedMonth, twoBack } from "../../../support/closed-month.ts";
import type { Drive } from "./drive.ts";

const months = "POST /api/staff/money/months/[month=month]/", room = "money", why = "It agrees with the provider.", check = expect.any(String) as string;

/** Close a month. A check is written down before its line, so both presses that make one are `later`. */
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
  { press: months + "final", action: "ask.make", room, limit: "api:staff:month:", later: true, make: async db => {
    const { month } = await closedMonth(db), { id } = await checkedMonth(db, month);
    return { params: { month }, body: { check: id }, stale: { check: "another" }, subject: { kind: "month", id: month }, why };
  } },
  { press: "PUT /api/staff/asks/[id=id]", action: "month.final", room, limit: "api:staff:standing:", make: async db => {
    const { month } = await closedMonth(db), seen = await checkedMonth(db, month);
    const { id } = await db.staffAsk.create({ data: { kind: "money_final", subjectKind: "month", subjectId: month, why, payload: { ...JSON.parse(JSON.stringify(seen)), first: [] }, askedById: "job-lead", askedAt: new Date() } });
    return { params: { id }, body: { do: "yes" }, subject: { kind: "month", id: month }, detail: { check: seen.id } };
  } },
];
