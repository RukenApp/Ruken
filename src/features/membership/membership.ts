import { systemClock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { safeNext } from "../accounts/accounts.ts";
import { CoinflowAdapter } from "./coinflow.ts";
import { FakeCoinflowAdapter } from "./fake-coinflow.ts";
import { fakeRefunds } from "./fake-refunds.ts";
import { mineOf, type Press } from "./mine.ts";
import type { PaymentProvider } from "./payment.ts";
import type { Refunds } from "./ports.ts";
import { membershipRepository } from "./repository.ts";

export { backFromPaywall, gameSlugOfNext } from "./next.ts";
export { premiumAccess } from "./access.ts";
export type { PaymentProvider } from "./payment.ts";
export type { Refunds } from "./ports.ts";
export { keepPaymentEvent, takePaymentEvent, type PaymentEvent } from "./repository.ts";

export function providerOf(root: Pick<AppRoot, "auth" | "payments">): PaymentProvider {
  return root.auth.production ? new CoinflowAdapter(root.payments) : new FakeCoinflowAdapter();
}

const refundsOff: Refunds = { name: "off", payments: async () => [], refund: async () => "refused" };
/** Production gives nothing back until Slice 9, and never the fake. */
export const refundsOf = (root: Pick<AppRoot, "auth">): Refunds => root.auth.production ? refundsOff : fakeRefunds();

export function membershipOf(root: Pick<AppRoot, "auth" | "payments">, rows = membershipRepository(), clock = systemClock, makeId = () => crypto.randomUUID()) {
  return {
    async mine(userId: string) {
      return mineOf(await rows.own(userId), clock.epochMs());
    },
    /** One press on Cancel or Keep. It asks no provider for anything, and the answer is what the person has after it. */
    async press(userId: string, press: Press) {
      const limit = await rows.limit(userId);
      if (!limit.allowed) return { limited: limit.retryAfterSeconds };
      const now = new Date(clock.epochMs());
      const row = await rows.press(userId, press, now);
      return row === undefined ? 404 : { result: mineOf(row, +now) };
    },
    async joinBeta(userId: string, body: unknown) {
      if (!body || typeof body !== "object" || Array.isArray(body)) return null;
      const { idempotencyKey, next } = body as Record<string, unknown>;
      if (idempotencyKey !== undefined && (typeof idempotencyKey !== "string" || !/^[\w-]{1,128}$/.test(idempotencyKey))) return null;
      if (next !== undefined && next !== null && typeof next !== "string") return null;

      const key = idempotencyKey ?? makeId();
      const destination = await rows.complete({
        userId, provider: "beta", providerSessionId: "beta:" + userId + ":" + key,
        providerSubscriptionId: "beta:sub:" + userId + ":" + key,
        returnTo: safeNext(typeof next === "string" ? next : null),
      }, new Date(clock.epochMs()));
      if (!destination) return { ok: false, reason: "unavailable" } as const;
      return { ok: true, location: "/join/done?next=" + encodeURIComponent(destination) } as const;
    },
    async checkout(userId: string, body: unknown) {
      if (!body || typeof body !== "object") return null;
      const { method, paymentToken, next, idempotencyKey, prepare } = body as Record<string, unknown>;
      if (typeof idempotencyKey !== "string" || !/^[\w-]{1,128}$/.test(idempotencyKey) ||
          (paymentToken !== undefined && typeof paymentToken !== "string")) return null;
      const provider = providerOf(root);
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
      const event = await providerOf(root).verifyWebhook(request);
      if (!event.ok) return false;
      await rows.receive(event.deliveryId, event.payload, new Date(clock.epochMs()));
      return true;
    },
  };
}
