import { expect, it } from "bun:test";
import { premiumAccess, PAST_DUE_GRACE_MS } from "../../../src/features/membership/access.ts";

const end = PAST_DUE_GRACE_MS + 100;
const paid = { currentPeriodEnd: new Date(end), pastDueSince: null, state: "active" } as const;

it("only active beta rows last indefinitely", () => {
  expect(premiumAccess(null, 0)).toBe(false);
  expect(premiumAccess({ ...paid, isBetaFree: true }, end + 1)).toBe(true);
  for (const state of ["ended", "canceling", "past_due"] as const)
    expect(premiumAccess({ ...paid, state, isBetaFree: true }, 0)).toBe(false);
});

it("paid access stops at the earlier of grace and period end", () => {
  for (const state of ["active", "canceling", "past_due"] as const) {
    expect(premiumAccess({ ...paid, state }, end - 1)).toBe(true);
    expect(premiumAccess({ ...paid, state }, end)).toBe(false);
  }
  const late = { ...paid, state: "past_due", pastDueSince: new Date(0) } as const;
  expect(premiumAccess(late, PAST_DUE_GRACE_MS - 1)).toBe(true);
  expect(premiumAccess(late, PAST_DUE_GRACE_MS)).toBe(false);
  expect(premiumAccess({ ...late, currentPeriodEnd: new Date(1) }, 1)).toBe(false);
  expect(premiumAccess({ ...paid, state: "ended" }, 0)).toBe(false);
});
