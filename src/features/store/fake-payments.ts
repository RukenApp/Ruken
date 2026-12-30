import type { StorePayments } from "./ports.ts";

type Answer = Awaited<ReturnType<StorePayments["pay"]>>;
/** The first answer to each key, whatever is asked with that key later. It lasts as long as the process does. */
const answers = new Map<string, Answer>();

/**
 * Pays with no money behind it, by the rules of membership's fake. The session holds the amount, and the payment is named after
 * the key, so one key is one payment and two keys are two, as at a real provider.
 */
export const fakePayments: StorePayments = {
  name: "fake",
  open: async ({ id, cents }) => ({ sessionId: `fake:${id}:${cents}` }),
  async pay(sessionId, { method, token }, key) {
    const cents = /^fake:.+:(\d+)$/.exec(sessionId)?.[1];
    if (!cents) throw new Error("The fake never opened this session");
    let answer = answers.get(key);
    if (!answer) {
      if (method === "card" && token !== "fake-card") answer = { refused: "declined" };
      else if (method === "crypto" && token !== "approved") answer = { refused: "wallet_no" };
      else
        answer = {
          paid: { deliveryId: "fake:event:" + key, sessionId, paymentId: "fake:payment:" + key, cents: Number(cents) },
        };
      answers.set(key, answer);
    }
    return answer;
  },
};
