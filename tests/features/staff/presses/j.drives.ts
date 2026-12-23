import { expect } from "bun:test";
import { chicagoDayOf } from "../../../../src/lib/clock.ts";
import type { Drive } from "./drive.ts";

/** Unit J's presses. A question is a new one each time, and with no service it is kept all the same. */
export const drives: Drive[] = [
  { press: "POST /api/staff/ai/ask", action: "ai.ask", room: "desk", limit: "api:staff:ask:", again: true, make: async () =>
    ({ params: {}, body: { question: "How many reports are open?" }, aiCallId: expect.any(String) as string }) },
  { press: "PUT /api/staff/owner/away", action: "owner.away", room: "owner", same: true, make: async db => {
    await db.staffAway.deleteMany();
    const day = (ahead: number) => chicagoDayOf(Date.now() + ahead * 86_400_000), body = { do: "away", from: day(0), until: day(7), cover: "job-lead" };
    return { params: {}, body, stale: { ...body, cover: "job-checker" }, detail: { on: true } };
  } },
];
