import { describe, expect, it } from "bun:test";
import { toMonth } from "../../../src/features/money/calendar.ts";
import {
  isListed,
  PAY_STATES,
  payState,
  wayFor,
  wayState,
  type Payee,
  type PayState,
  type SavedWay,
} from "../../../src/features/money/pay-state.ts";

// November's payday: ways are fixed at midnight as 10 December begins in Chicago, 06:00 UTC.
const NOVEMBER = toMonth("2026-11"),
  FIXED = Date.parse("2026-12-10T06:00:00Z");
const way = (addedAt: string | number, more: Partial<SavedWay> = {}): SavedWay => ({
  addedAt: new Date(addedAt),
  refusedAt: null,
  confirmAskedAt: null,
  confirmedAt: null,
  ...more,
});
const good = way("2026-11-20T12:00:00Z"),
  late = way("2026-12-12T12:00:00Z"),
  then = new Date("2026-12-01T12:00:00Z");
const ready: Payee = {
  off: false,
  onHold: false,
  inFlight: false,
  owedCents: 2500n,
  under18: false,
  ways: [good],
  check: "passed",
  tax: "done",
  leaving: false,
  refusedTwice: false,
};
const state = (more: Partial<Payee>, at?: "list" | "send") => payState({ ...ready, ...more }, NOVEMBER, at);

describe("can this person be paid now", () => {
  /** What makes each state true on its own, in the order they are asked. */
  const reasons: [PayState, Partial<Payee>][] = [
    ["off", { off: true }],
    ["suspended", { onHold: true }],
    ["in-flight", { inFlight: true }],
    ["owes", { owedCents: -1n }],
    ["nothing", { owedCents: 0n }],
    ["under-18", { under18: true }],
    ["no-way", { ways: [] }],
    ["bank-no", { ways: [{ ...good, refusedAt: then }] }],
    ["confirm", { ways: [{ ...good, confirmAskedAt: then }] }],
    ["checking", { check: "waiting" }],
    ["check-no", { check: "failed" }],
    ["tax", { tax: "none" }],
    ["next-time", { ways: [late] }],
    ["small", { owedCents: 2499n }],
    ["pay-no", { refusedTwice: true }],
    ["ready", {}],
  ];

  it("has a reason here for each state, in the order they are asked", () =>
    expect(reasons.map(([name]) => name)).toEqual([...PAY_STATES]));

  it.each(reasons)("says %s", (name, reason) => expect(state(reason)).toBe(name));

  it("says the first reason that fits, when there are two", () => {
    // Laid over each other, the earlier one last. One that is about the same fact replaces the other.
    reasons.forEach(([name, reason], at) => {
      for (const [, later] of reasons.slice(at + 1)) expect(state({ ...later, ...reason }), name).toBe(name);
    });
  });

  it("asks for a form that needs fixing, and tells someone never checked what to do", () => {
    expect(state({ tax: "fix" })).toBe("tax");
    expect(state({ check: "none" })).toBe("check-no");
  });

  it("pays a wallet once it was confirmed after the last time it was asked about", () => {
    const asked = { ...good, confirmAskedAt: then };
    expect(state({ ways: [{ ...asked, confirmedAt: new Date(then.getTime() + 1) }] })).toBe("ready");
    expect(state({ ways: [{ ...asked, confirmedAt: new Date(then.getTime() - 1) }] })).toBe("confirm");
  });

  it("has no least amount for someone who is leaving", () =>
    expect(state({ owedCents: 1n, leaving: true })).toBe("ready"));

  it("pays one person in the worked month, while the other two wait for $25", () => {
    expect([2750n, 485n, 2103n].map(owedCents => state({ owedCents }))).toEqual(["ready", "small", "small"]);
  });

  it("has someone who was refused twice on the list, and nobody else who isn't ready", () =>
    expect(PAY_STATES.filter(isListed)).toEqual(["pay-no", "ready"]));

  it("asks at the send about everything but the 10th, the least amount and what was refused before", () => {
    expect(state({ ways: [late], owedCents: 1n, refusedTwice: true }, "send")).toBe("ready");
    for (const [name, reason] of reasons)
      if (!["next-time", "small", "pay-no"].includes(name)) expect(state(reason, "send")).toBe(name);
  });
});

describe("what still stands in the way of a pay", () => {
  const ask = (more: Partial<Payee>, at?: "list" | "send") =>
    wayState({ under18: false, ways: [good], check: "passed", tax: "done", ...more }, NOVEMBER, at);

  it("is the first of the things a person can put right, whatever they are owed", () => {
    expect([
      ask({}),
      ask({ ways: [] }),
      ask({ ways: [{ ...good, refusedAt: then }] }),
      ask({ ways: [{ ...good, confirmAskedAt: then }] }),
      ask({ check: "waiting" }),
      ask({ check: "none" }),
      ask({ tax: "fix" }),
    ]).toEqual(["ready", "no-way", "bank-no", "confirm", "checking", "check-no", "tax"]);
  });

  it("is someone's age before any of them, as on a payday", () => {
    for (const more of [{}, { ways: [] }, { check: "none" }, { tax: "none" }] as const)
      expect([ask({ ...more, under18: true }), ask({ ...more, under18: true }, "list")]).toEqual([
        "under-18",
        "under-18",
      ]);
  });

  it("asks about the newest way whenever it was saved, or about one month's payday", () => {
    expect([ask({ ways: [late] }), ask({ ways: [late] }, "list")]).toEqual(["ready", "next-time"]);
  });
});

describe("the way a payday uses", () => {
  it("is the newest one saved before midnight as the 10th begins, in Chicago", () => {
    const last = way(FIXED - 1),
      tooLate = way(FIXED);
    expect(wayFor([tooLate, good, last], NOVEMBER)).toBe(last);
    expect(wayFor([tooLate], NOVEMBER)).toBeNull();
    expect(wayFor([tooLate], toMonth("2026-12"))).toBe(tooLate);
    expect(wayFor([], NOVEMBER)).toBeNull();
  });

  it("stays the old one when a new one was saved too late", () => expect(state({ ways: [late, good] })).toBe("ready"));

  it("is the next payday's when the old one was refused or left unconfirmed, and a new one came too late", () => {
    expect(state({ ways: [{ ...good, refusedAt: then }, late] })).toBe("next-time");
    expect(state({ ways: [{ ...good, confirmAskedAt: then }, late] })).toBe("next-time");
  });
});
