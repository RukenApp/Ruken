import { expect, test } from "bun:test";
import { watchLeaving } from "../../../src/features/shell/leaving.ts";
import { WAIT_BUDGET_MS } from "../../../src/lib/machines/budget.ts";
import { fakeClock } from "../../support/clock.ts";

test("a page is leaving from the moment it starts to go, until the wait budget shows it stayed", () => {
  const page = new EventTarget();
  const clock = fakeClock();
  const leaving = watchLeaving(page, clock);
  expect(leaving()).toBe(false);
  page.dispatchEvent(new Event("beforeunload"));
  expect(leaving()).toBe(true);
  clock.advance(WAIT_BUDGET_MS - 1);
  // Going again starts the wait again.
  page.dispatchEvent(new Event("beforeunload"));
  clock.advance(WAIT_BUDGET_MS - 1);
  expect(leaving()).toBe(true);
  clock.advance(1);
  expect(leaving()).toBe(false);
});
