import type { StorePayments } from "./ports.ts";

/**
 * Pays with no money behind it, by the rules of membership's fake. It remembers nothing: the session holds the amount, and the
 * payment is named after the key, so one key is one payment and two keys are two, as at a real provider.
 */
export const fakePayments: StorePayments = {
  name: "fake",
  open: async ({ id, cents }) => ({ sessionId: `fake:${id}:${cents}` }),
  async pay(sessionId, { method, token }, key) {
    const cents = /^fake:.+:(\d+)$/.exec(sessionId)?.[1];
    if (!cents) throw new Error("The fake never opened this session");
    if (method === "card" && token !== "fake-card") return { refused: "declined" };
    if (method === "crypto" && token !== "approved") return { refused: "wallet_no" };
    return { paid: { deliveryId: "fake:event:" + key, sessionId, paymentId: "fake:payment:" + key, cents: Number(cents) } };
  },
};
