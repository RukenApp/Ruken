import { prisma } from "../../lib/server/db.ts";
import type { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { premiumAccess } from "./access.ts";
import type { PaymentProvider } from "./payment.ts";

interface Completed {
  userId: string;
  provider: PaymentProvider["kind"] | "beta";
  providerSessionId: string;
  providerSubscriptionId: string;
  returnTo: string;
}

export type PaymentEvent = { provider: "coinflow" | "fake"; deliveryId: string; payload: unknown };

/** Keeps a provider's event before anything is done about it. One that is sent again changes nothing. */
export async function keepPaymentEvent({ provider, deliveryId, payload }: PaymentEvent, receivedAt: Date, db: Prisma.TransactionClient = prisma()) {
  await db.webhookInbox.createMany({
    data: [{ provider, deliveryId, payload: payload as Prisma.InputJsonValue, receivedAt }],
    skipDuplicates: true,
  });
}

/**
 * Holds a kept event until the transaction ends, so two takers of one event take turns. The second sees `done`, and the reason
 * the first kept in `error` if it could do nothing. `finish` marks it done. Take it before the buyer's `User` row, never after.
 */
export async function takePaymentEvent(tx: Prisma.TransactionClient, deliveryId: string) {
  const [event] = await tx.$queryRaw<{ done: boolean; error: string | null }[]>`
    SELECT "processedAt" IS NOT NULL AS done, error FROM "WebhookInbox" WHERE "deliveryId" = ${deliveryId} FOR UPDATE`;
  return event && {
    ...event,
    async finish(processedAt: Date, error: string | null = null) {
      await tx.webhookInbox.update({ where: { deliveryId }, data: { processedAt, error } });
    },
  };
}

export function membershipRepository(db = prisma()) {
  return {
    async complete(input: Completed, now: Date) {
      const { userId, provider, providerSessionId, providerSubscriptionId, returnTo } = input;
      return db.$transaction(async tx => {
        // Two tabs can submit different keys before either sees the membership.
        const payer = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "User" WHERE id = ${userId} AND status = 'active' FOR UPDATE`;
        if (!payer.length) return null;
        const prior = await tx.checkoutIntent.findUnique({ where: { providerSessionId } });
        if (prior) return prior.userId === userId && prior.state === "completed" ? prior.returnTo : null;
        const membership = await tx.premiumMembership.findUnique({ where: { userId } });
        if (premiumAccess(membership, +now)) return returnTo;
        if (membership && membership.state !== "ended") return null;

        const plan = "monthly";
        const intent = await tx.checkoutIntent.create({ data: {
          userId, provider, providerSessionId, plan, state: "completed", returnTo, completedAt: now,
        } });
        const start = { userId, provider, providerSubscriptionId, plan } as const;
        const active = { ...start, state: "active", isBetaFree: true, currentPeriodEnd: now,
          pastDueSince: null, cancelAt: null, stripeSubscriptionId: null } as const;
        await tx.premiumMembership.upsert({ where: { userId }, create: active, update: active });
        await tx.membershipStart.create({ data: { ...start, checkoutIntentId: intent.id, startedAt: now } });
        return returnTo;
      });
    },

    receive: (deliveryId: string, payload: unknown, receivedAt: Date) =>
      keepPaymentEvent({ provider: "coinflow", deliveryId, payload }, receivedAt, db),
  };
}
