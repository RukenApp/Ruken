export interface PaymentProvider {
  kind: "coinflow" | "fake";
  createCheckout(input: {
    userId: string;
    plan: "monthly";
    amountCents: 0;
    idempotencyKey: string;
  }): Promise<{ sessionId: string; clientToken: string; embedUrl?: string }>;
  confirmZeroDollarCheckout(input: {
    sessionId: string;
    method: "card" | "apple_pay" | "google_pay" | "crypto";
    paymentToken?: string;
  }): Promise<
    | { ok: true; customerId: string; subscriptionId: string }
    | { ok: false; reason: "declined" | "wallet_cancelled" | "unavailable" }
  >;
  verifyWebhook(request: Request): Promise<{ ok: true; deliveryId: string; payload: unknown } | { ok: false }>;
}

export type Confirmation = Parameters<PaymentProvider["confirmZeroDollarCheckout"]>[0];
export type Method = Confirmation["method"];

// Only the simulated outcome crosses the network. Card fields stay on the device.
export function fakeCardToken(number: string) {
  const digits = number.replace(/[ -]/g, "");
  if (!/^\d{13,19}$/.test(digits)) return null;
  return digits.endsWith("0002") ? "fake-declined" : "fake-card";
}
