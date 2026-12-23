import { systemClock } from "../../lib/clock.ts";
import type { Refunds } from "./ports.ts";

const DAY = 864e5;
/** Each payment that went back, and the key that sent it. It lasts as long as the process does. */
const back = new Map<string, string>();

/** Two made-up payments for every account, the newest first. No money is behind them. */
export const fakeRefunds = (clock = systemClock): Refunds => ({
  name: "fake",
  async payments(userId) {
    return [2, 1].map(n => ({ id: `pay-${n}-${userId}`, paidAt: new Date(clock.epochMs() - (68 - 30 * n) * DAY), cents: 999 }))
      .filter(({ id }) => !back.has(id));
  },
  async refund(paymentId, key) {
    if (!/^pay-[12]-/.test(paymentId)) return "refused";
    const sent = back.get(paymentId);
    if (sent) return sent === key ? "refunded" : "already";
    back.set(paymentId, key);
    return "refunded";
  },
});
