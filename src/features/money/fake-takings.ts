import { addMonths, startOf } from "./calendar.ts";
import type { Takings } from "./ports.ts";
import type { FakeRows } from "./store/fake-rows.ts";

/** Money that came in, with no provider behind it. It keeps nothing, so its report is our own rows and the books always agree. */
export const fakeTakings = (rows: Pick<FakeRows, "between">): Takings => ({
  name: "fake",
  // 2.9% to the nearest cent and 30 cents, as the price list has it. Giving a payment back costs nothing more.
  costs: async ({ cents }) => ({ feeCents: Math.round((cents * 29) / 1000) + 30, taxCents: 0, refundFeeCents: 0 }),
  disputes: async () => [],
  answer: async () => "done",
  report: month => rows.between(startOf(`${month}-01`), startOf(`${addMonths(month, 1)}-01`)),
});
