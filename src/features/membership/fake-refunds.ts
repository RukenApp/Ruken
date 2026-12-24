import type { Refunds } from "./ports.ts";
import { membershipRepository } from "./repository.ts";

/** Gives back the payments of the fake provider, which are kept in the same tables as real ones. No money is behind them. */
export const fakeRefunds = (rows = membershipRepository()): Refunds => ({
  name: "fake",
  payments: userId => rows.payments(userId, "fake"),
  async refund(paymentId, key) {
    const payment = await rows.payment(paymentId, "fake");
    if (!payment) return "refused";
    const [sent] = payment.membershipRefunds;
    return !sent || sent.id === key ? "refunded" : "already";
  },
});
