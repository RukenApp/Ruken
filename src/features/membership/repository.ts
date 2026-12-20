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

    async receive(deliveryId: string, payload: unknown, receivedAt: Date) {
      await db.webhookInbox.createMany({
        data: [{ provider: "coinflow", deliveryId, payload: payload as Prisma.InputJsonValue, receivedAt }],
        skipDuplicates: true,
      });
    },
  };
}
