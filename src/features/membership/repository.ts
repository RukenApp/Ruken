import { systemClock } from "../../lib/clock.ts";
import { prisma, type PrismaClient } from "../../lib/server/db.ts";
import type { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import { premiumAccess } from "./access.ts";
import { writtenBy, type Press } from "./mine.ts";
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

/** Holds the person's account until the transaction ends, so two presses or two tabs take turns. False unless it is active. */
const holdMember = async (tx: Prisma.TransactionClient, userId: string) =>
  (await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "User" WHERE id = ${userId} AND status = 'active' FOR UPDATE`).length > 0;

/** Counts one press against this person's hour. In the press's own transaction, so one that fails on our side is not counted. */
const countPress = (tx: Prisma.TransactionClient, userId: string) =>
  createRateLimiter(tx as PrismaClient, systemClock).hit(`api:membership:${userId}`, { max: 10, windowMs: 60 * 60_000 });

const OWN = {
  state: true, isBetaFree: true, currentPeriodEnd: true, pastDueSince: true,
  user: { select: { membershipCharges: { orderBy: { paidAt: "desc" }, take: 1, select: { cents: true } } } },
} satisfies Prisma.PremiumMembershipSelect;

export function membershipRepository(db = prisma()) {
  return {
    async complete(input: Completed, now: Date) {
      const { userId, provider, providerSessionId, providerSubscriptionId, returnTo } = input;
      return db.$transaction(async tx => {
        // Two tabs can submit different keys before either sees the membership.
        if (!await holdMember(tx, userId)) return null;
        const prior = await tx.checkoutIntent.findUnique({ where: { providerSessionId } });
        if (prior) return prior.userId === userId && prior.state === "completed" ? prior.returnTo : null;
        const membership = await tx.premiumMembership.findUnique({ where: { userId } });
        if (premiumAccess(membership, +now)) return returnTo;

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

    own: (userId: string) => db.premiumMembership.findUnique({ where: { userId }, select: OWN }),

    /** Cancels or keeps a membership and answers with it as it is then. 404 when the account isn't active. */
    press: (userId: string, press: Press, now: Date) => db.$transaction(async tx => {
      if (!await holdMember(tx, userId)) return 404 as const;
      const limit = await countPress(tx, userId);
      if (!limit.allowed) return { limited: limit.retryAfterSeconds };
      const where = { userId };
      const row = await tx.premiumMembership.findUnique({ where, select: OWN });
      const data = row && writtenBy(press, row, now);
      return { row: data ? await tx.premiumMembership.update({ where, data, select: OWN }) : row };
    }),

    receive: (deliveryId: string, payload: unknown, receivedAt: Date) =>
      keepPaymentEvent({ provider: "coinflow", deliveryId, payload }, receivedAt, db),
  };
}
