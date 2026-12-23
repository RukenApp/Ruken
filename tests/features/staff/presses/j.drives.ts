import { expect } from "bun:test";
import type { Drive } from "./drive.ts";

/** Unit J's presses. A question is a new one each time, and with no service it is kept all the same. */
export const drives: Drive[] = [
  { press: "POST /api/staff/ai/ask", action: "ai.ask", room: "desk", limit: "api:staff:ask:", again: true, make: async () =>
    ({ params: {}, body: { question: "How many reports are open?" }, aiCallId: expect.any(String) as string }) },
];
