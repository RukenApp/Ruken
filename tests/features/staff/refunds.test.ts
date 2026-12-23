import { expect, it } from "bun:test";
import { refundStep } from "../../../src/features/staff/refunds.ts";

const now = new Date("2026-12-23T12:00:00Z");
const ask = (over: Partial<Parameters<typeof refundStep>[0]> = {}) =>
  refundStep({ mayRefund: true, payments: 1, refundedAt: null, mayAnswer: false, alone: false, ...over }, now);

it("lets one person give one payment back alone, the first time in 12 months", () => {
  expect(ask()).toBe("refund");
  // Being able to say yes, or having nobody to ask, changes nothing about a first one.
  expect(ask({ mayAnswer: true, alone: true })).toBe("refund");
});

it("gives nothing to someone who may not refund, whatever else they may do", () => {
  expect(ask({ mayRefund: false })).toBeNull();
  expect(ask({ mayRefund: false, mayAnswer: true, alone: true })).toBeNull();
});

it("asks Money about more than one payment, and about a second refund inside 12 months", () => {
  expect(ask({ payments: 2 })).toBe("ask");
  expect(ask({ refundedAt: now })).toBe("ask");
  expect(ask({ refundedAt: new Date("2025-12-23T12:00:01Z") })).toBe("ask");
  expect(ask({ refundedAt: new Date("2025-12-23T12:00:00Z") })).toBe("refund");
});

it("is enough alone only for someone who could say yes, when nobody else could", () => {
  const second = { refundedAt: now };
  expect(ask({ ...second, mayAnswer: true })).toBe("ask");
  expect(ask({ ...second, alone: true })).toBe("ask");
  expect(ask({ ...second, mayAnswer: true, alone: true })).toBe("alone");
});
