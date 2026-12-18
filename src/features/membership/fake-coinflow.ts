import type { Confirmation, PaymentProvider } from "./payment.ts";

export class FakeCoinflowAdapter implements PaymentProvider {
  readonly kind = "fake";

  async createCheckout({ userId, idempotencyKey }: Parameters<PaymentProvider["createCheckout"]>[0]) {
    const sessionId = "fake:" + userId + ":" + idempotencyKey;
    return { sessionId, clientToken: sessionId };
  }

  async confirmZeroDollarCheckout({ sessionId, method, paymentToken }: Confirmation) {
    if (method === "card" && paymentToken !== "fake-card")
      return { ok: false, reason: "declined" } as const;
    if (method === "crypto" && paymentToken !== "approved")
      return { ok: false, reason: "wallet_cancelled" } as const;
    return { ok: true, customerId: "customer:" + sessionId, subscriptionId: "sub:" + sessionId } as const;
  }

  async verifyWebhook() {
    return { ok: false } as const;
  }
}
