import { systemClock } from "../../lib/clock.ts";
import { prisma, type PrismaClient } from "../../lib/server/db.ts";
import type { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import { appendRecord, type NewLine } from "../record/record.ts";
import { premiumAccess } from "./access.ts";
import { covers, refundable, writtenBy, type Press } from "./mine.ts";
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
  user: { select: {
    membershipCharges: { orderBy: { paidAt: "desc" }, take: 1, select: { id: true, cents: true, periodStart: true, periodEnd: true,
      refundIntent: { select: { id: true } }, membershipRefunds: { select: { id: true } } } },
    membershipRefunds: { orderBy: { at: "desc" }, take: 1, select: { at: true } },
    _count: { select: { membershipCharges: { where: { refundIntent: { isNot: null } } } } },
  } },
} satisfies Prisma.PremiumMembershipSelect;

/** Holds an account's money until the transaction ends, whatever its status: a refund can outlive the account it is for. */
const holdMoney = (tx: Prisma.TransactionClient, userId: string) => tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR NO KEY UPDATE`;

/**
 * Starts one payment's refund: saves it before the provider is asked, with the line the staff record gets when the money goes.
 * One that was started already stays as it is. Call `finishRefund` once this has been kept. The refusal is null when it can go on.
 */
export async function startRefund(tx: Prisma.TransactionClient, { userId, chargeId, line }: { userId: string; chargeId: string; line: NewLine }) {
  await holdMoney(tx, userId);
  const charge = await tx.membershipCharge.findFirst({ where: { id: chargeId, userId }, select: { membershipRefunds: { select: { id: true } } } });
  if (!charge) return "missing" as const;
  if (charge.membershipRefunds.length) return "already" as const;
  await tx.membershipRefundIntent.createMany({ data: [{ chargeId, line: JSON.parse(JSON.stringify(line)), askedAt: line.at }], skipDuplicates: true });
  return null;
}
/** The payments of one person whose refund was started and has no answer yet. */
export const refundsStarted = async (db: Prisma.TransactionClient, userId: string) =>
  (await db.membershipRefundIntent.findMany({ where: { charge: { userId } }, select: { chargeId: true } })).map(({ chargeId }) => chargeId);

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

    /** Starts a member's own refund, if the rule lets them have one. `chargeId` is null when it doesn't. */
    askRefund: (userId: string, now: Date) => db.$transaction(async tx => {
      if (!await holdMember(tx, userId)) return 404 as const;
      const limit = await countPress(tx, userId);
      if (!limit.allowed) return { limited: limit.retryAfterSeconds };
      const charge = refundable(await tx.premiumMembership.findUnique({ where: { userId }, select: OWN }), now);
      if (charge) await startRefund(tx, { userId, chargeId: charge.id, line: {
        at: now, actor: "system", action: "refund.done", room: "find", subjectKind: "account", subjectId: userId, detail: { cents: charge.cents },
      } });
      return { chargeId: charge?.id ?? null };
    }),

    /** The refund of one payment that was started and has no answer yet. */
    startedRefund: (chargeId: string) => db.membershipRefundIntent.findUnique({ where: { chargeId },
      select: { id: true, charge: { select: { userId: true, providerPaymentId: true } } } }),
    allStarted: () => db.membershipRefundIntent.findMany({ orderBy: { askedAt: "asc" }, select: { chargeId: true } }),
    wentBack: async (chargeId: string) => await db.membershipRefund.count({ where: { chargeId } }) > 0,

    /**
     * Keeps the provider's answer to one started refund. It looks for the refund it asked about by its id, never by the payment.
     * If that is gone, someone else kept an answer first, and a newer one can be on its way: this writes and deletes nothing.
     */
    keepRefund: (id: string, userId: string, went: boolean, at: Date) => db.$transaction(async tx => {
      await holdMoney(tx, userId);
      const started = await tx.membershipRefundIntent.findUnique({ where: { id }, select: { line: true, charge: true } });
      if (!started) return;
      await tx.membershipRefundIntent.delete({ where: { id } });
      if (!went) return;
      const { charge, line } = started;
      await tx.membershipRefund.create({ data: { id, chargeId: charge.id, userId, cents: charge.cents, at } });
      await appendRecord(tx, { ...line as unknown as NewLine, at });
      // An older payment, or one from before they joined again free, leaves today's membership alone.
      if (covers(charge, at)) await tx.premiumMembership.updateMany({
        where: { userId, isBetaFree: false, state: { not: "ended" } }, data: { state: "ended", cancelAt: at },
      });
    }),

    /** What the fake provider knows: its payments that have not gone back, the newest first, and one of them by its own id. */
    payments: (userId: string, provider: string) => db.membershipCharge.findMany({
      where: { userId, provider, membershipRefunds: { none: {} } }, orderBy: { paidAt: "desc" }, select: { id: true, paidAt: true, cents: true } }),
    payment: (providerPaymentId: string, provider: string) => db.membershipCharge.findFirst({
      where: { providerPaymentId, provider }, select: { membershipRefunds: { select: { id: true } } } }),

    receive: (deliveryId: string, payload: unknown, receivedAt: Date) =>
      keepPaymentEvent({ provider: "coinflow", deliveryId, payload }, receivedAt, db),
  };
}
