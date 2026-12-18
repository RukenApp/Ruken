import { systemClock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { safeNext } from "../accounts/accounts.ts";
import { CoinflowAdapter } from "./coinflow.ts";
import { FakeCoinflowAdapter } from "./fake-coinflow.ts";
import type { PaymentProvider } from "./payment.ts";
import { membershipRepository } from "./repository.ts";

export { backFromPaywall, gameSlugOfNext } from "./next.ts";
export { premiumAccess } from "./access.ts";
export type { PaymentProvider } from "./payment.ts";

export function providerOf(root: Pick<AppRoot, "auth" | "payments">): PaymentProvider {
  return root.auth.production ? new CoinflowAdapter(root.payments) : new FakeCoinflowAdapter();
}

export function membershipOf(root: Pick<AppRoot, "auth" | "payments">, rows = membershipRepository(), clock = systemClock) {
  const provider = providerOf(root);
  return {
    async checkout(userId: string, body: unknown) {
      if (!body || typeof body !== "object") return null;
      const { method, paymentToken, next, idempotencyKey, prepare } = body as Record<string, unknown>;
      if (typeof idempotencyKey !== "string" || !/^[\w-]{1,128}$/.test(idempotencyKey) ||
          (paymentToken !== undefined && typeof paymentToken !== "string")) return null;
      if (provider.kind !== "fake") return { ok: false, reason: "unavailable" } as const;
      const { sessionId } = await provider.createCheckout({ userId, idempotencyKey, plan: "monthly", amountCents: 0 });
      if (prepare === true) return { ok: true, sessionId } as const;
      if (method !== "card" && method !== "apple_pay" && method !== "google_pay" && method !== "crypto") return null;
      const result = await provider.confirmZeroDollarCheckout({ sessionId, method, paymentToken });
      if (!result.ok) return result;
      const destination = await rows.complete({
        userId, provider: provider.kind, providerSessionId: sessionId, providerSubscriptionId: result.subscriptionId,
        returnTo: safeNext(typeof next === "string" ? next : null),
      }, new Date(clock.epochMs()));
      if (!destination) return { ok: false, reason: "unavailable" } as const;
      return { ok: true, location: "/join/done?next=" + encodeURIComponent(destination) } as const;
    },
    async webhook(request: Request) {
      const event = await provider.verifyWebhook(request);
      if (!event.ok) return false;
      await rows.receive(event.deliveryId, event.payload, new Date(clock.epochMs()));
      return true;
    },
  };
}
