import { createHmac, timingSafeEqual } from "node:crypto";
import type { AppRoot } from "../../lib/server/root.ts";
import type { PaymentProvider } from "./payment.ts";

export class CoinflowAdapter implements PaymentProvider {
  readonly kind = "coinflow";
  constructor(private readonly config: AppRoot["payments"]) {}

  async createCheckout(): Promise<never> {
    if (!this.config.apiKey || !this.config.merchantId) throw new Error("Coinflow unavailable");
    // Decision 6: even configured production stays closed until the $0 sandbox check.
    throw new Error("Zero-dollar checkout unavailable");
  }

  async confirmZeroDollarCheckout() {
    return { ok: false, reason: "unavailable" } as const;
  }

  async verifyWebhook(request: Request) {
    const invalid = { ok: false } as const;
    const match = /^t=(\d+),v1=([a-f0-9]{64})$/.exec(request.headers.get("coinflow-signature") ?? "");
    if (!match || !this.config.webhookSecret) return invalid;
    const body = await request.text();
    const expected = createHmac("sha256", this.config.webhookSecret)
      .update(match[1] + "." + body)
      .digest();
    if (!timingSafeEqual(expected, Buffer.from(match[2]!, "hex"))) return invalid;
    try {
      const payload = JSON.parse(body);
      // Checkout events share a purchase id across distinct lifecycle events.
      const deliveryId =
        payload.deliveryId ??
        payload.id ??
        (typeof payload.eventType === "string" && typeof payload.data?.id === "string"
          ? payload.eventType + ":" + payload.data.id
          : null);
      if (typeof deliveryId !== "string" || !deliveryId.trim()) return invalid;
      return { ok: true, deliveryId, payload: payload as unknown } as const;
    } catch {
      return invalid;
    }
  }
}
