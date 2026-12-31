import { systemClock } from "../../lib/clock.ts";
import { isOff, type Hidden } from "../../lib/hidden.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { safeNext } from "../accounts/accounts.ts";
import { CoinflowAdapter } from "./coinflow.ts";
import { FakeCoinflowAdapter } from "./fake-coinflow.ts";
import { fakeRefunds } from "./fake-refunds.ts";
import { mineOf, refundedOf, type Press } from "./mine.ts";
import { premiumAccess, type AccessFields } from "./access.ts";
import type { PaymentProvider } from "./payment.ts";
import type { Refunds } from "./ports.ts";
import { membershipRepository } from "./repository.ts";

export { backFromPaywall, gameSlugOfNext, isBuying, playOfNext } from "./next.ts";
export { premiumAccess } from "./access.ts";
export type { PaymentProvider } from "./payment.ts";
export type { Refunds } from "./ports.ts";
export {
  endLostDays,
  keepPaymentEvent,
  refundsStarted,
  startRefund,
  takePaymentEvent,
  type PaymentEvent,
} from "./repository.ts";

/** Whether someone may play every game. While memberships are off, an account is all it takes. */
export const playsAll = (root: { hides?: ReadonlySet<Hidden> }, membership: AccessFields | null) =>
  isOff(root, "store") || premiumAccess(membership, systemClock.epochMs());

export function providerOf(root: Pick<AppRoot, "auth" | "payments">): PaymentProvider {
  return root.auth.production ? new CoinflowAdapter(root.payments) : new FakeCoinflowAdapter();
}

const refundsOff: Refunds = { name: "off", payments: async () => [], refund: async () => "refused" };
/** Production gives nothing back until paid launch, and never the fake. */
export const refundsOf = (root: Pick<AppRoot, "auth">, rows = membershipRepository()): Refunds =>
  root.auth.production ? refundsOff : fakeRefunds(rows);

/**
 * Asks the provider about a refund that was started, and keeps its answer. Call it outside any transaction, so nothing is locked
 * while the provider takes its time. An answer that never comes throws and leaves the refund started, for the next press or the
 * hourly run to finish with the same key. It answers with what is true after it, whoever finished it.
 */
export async function finishRefund(
  refunds: Refunds,
  chargeId: string,
  rows = membershipRepository(),
  clock = systemClock,
) {
  // `off` says no to everything, and its no would forget a refund that is on its way.
  const started = refunds.name === "off" ? null : await rows.startedRefund(chargeId);
  if (started) {
    const answer = await refunds.refund(started.charge.providerPaymentId, started.id);
    await rows.keepRefund(started, answer !== "refused", new Date(clock.epochMs()));
  }
  return (await rows.wentBack(chargeId)) ? "refunded" : "refused";
}

/** Finishes every refund whose answer was lost, for the hourly run. It tries them all, and then throws if one still has no answer. */
export async function finishRefunds(refunds: Refunds, rows = membershipRepository(), clock = systemClock) {
  const lost: unknown[] = [];
  for (const { chargeId } of await rows.allStarted())
    await finishRefund(refunds, chargeId, rows, clock).catch(cause => lost.push(cause));
  if (lost.length) throw new AggregateError(lost, "Refunds with no answer");
}

export function membershipOf(
  root: Pick<AppRoot, "auth" | "payments">,
  rows = membershipRepository(),
  clock = systemClock,
  makeId = () => crypto.randomUUID(),
  refunds = refundsOf(root, rows),
) {
  const canRefund = refunds.name !== "off";
  return {
    async mine(userId: string) {
      return mineOf(await rows.own(userId), clock.epochMs(), canRefund);
    },
    /** One press on Cancel or Keep. It asks no provider for anything, and the answer is what the person has after it. */
    async press(userId: string, press: Press) {
      const now = new Date(clock.epochMs());
      const left = await rows.press(userId, press, now);
      return left === 404 || "limited" in left ? left : { result: mineOf(left.row, +now, canRefund) };
    },
    /**
     * Gives back the payment for the days they are in, and ends the membership unless another payment covers them or later ones. The server finds
     * the payment. 409 when the provider says no, and nothing changed. Any other press that has nothing to give back answers with what is there.
     */
    async refund(userId: string) {
      const asked = canRefund ? await rows.askRefund(userId, new Date(clock.epochMs())) : { chargeId: null };
      if (asked === 404 || "limited" in asked) return asked;
      if (asked.chargeId && (await finishRefund(refunds, asked.chargeId, rows, clock)) === "refused")
        return 409 as const;
      const row = await rows.own(userId),
        now = clock.epochMs();
      return { result: refundedOf(row, new Date(now)) ?? mineOf(row, now, canRefund) };
    },
    /** `broughtBy` is the maker whose link they join from, as the caller looked them up. */
    async joinBeta(userId: string, body: unknown, broughtBy: string | null = null) {
      if (!body || typeof body !== "object" || Array.isArray(body)) return null;
      const { idempotencyKey, next } = body as Record<string, unknown>;
      if (
        idempotencyKey !== undefined &&
        (typeof idempotencyKey !== "string" || !/^[\w-]{1,128}$/.test(idempotencyKey))
      )
        return null;
      if (next !== undefined && next !== null && typeof next !== "string") return null;

      const key = idempotencyKey ?? makeId();
      const destination = await rows.complete(
        {
          userId,
          provider: "beta",
          providerSessionId: "beta:" + userId + ":" + key,
          providerSubscriptionId: "beta:sub:" + userId + ":" + key,
          broughtBy,
          returnTo: safeNext(typeof next === "string" ? next : null),
        },
        new Date(clock.epochMs()),
      );
      if (!destination) return { ok: false, reason: "unavailable" } as const;
      return { ok: true, location: "/join/done?next=" + encodeURIComponent(destination) } as const;
    },
    async checkout(userId: string, body: unknown) {
      if (!body || typeof body !== "object") return null;
      const { method, paymentToken, next, idempotencyKey, prepare } = body as Record<string, unknown>;
      if (
        typeof idempotencyKey !== "string" ||
        !/^[\w-]{1,128}$/.test(idempotencyKey) ||
        (paymentToken !== undefined && typeof paymentToken !== "string")
      )
        return null;
      const provider = providerOf(root);
      if (provider.kind !== "fake") return { ok: false, reason: "unavailable" } as const;
      const { sessionId } = await provider.createCheckout({ userId, idempotencyKey, plan: "monthly", amountCents: 0 });
      if (prepare === true) return { ok: true, sessionId } as const;
      if (method !== "card" && method !== "apple_pay" && method !== "google_pay" && method !== "crypto") return null;
      const result = await provider.confirmZeroDollarCheckout({ sessionId, method, paymentToken });
      if (!result.ok) return result;
      const destination = await rows.complete(
        {
          userId,
          provider: provider.kind,
          providerSessionId: sessionId,
          providerSubscriptionId: result.subscriptionId,
          returnTo: safeNext(typeof next === "string" ? next : null),
        },
        new Date(clock.epochMs()),
      );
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
