import { systemClock } from "../../lib/clock.ts";
import { prisma, type PrismaClient } from "../../lib/server/db.ts";
import type { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import { appendRecord, type NewLine } from "../record/record.ts";
import { premiumAccess } from "./access.ts";
import { refundable, wentBack, writtenBy, type Own, type Press } from "./mine.ts";
import type { PaymentProvider } from "./payment.ts";

interface Completed {
  userId: string;
  provider: PaymentProvider["kind"] | "beta";
  providerSessionId: string;
  providerSubscriptionId: string;
  returnTo: string;
  /** The maker whose link they join from. It is kept only for someone's first membership ever, because no other one counts for a maker. */
  broughtBy?: string | null;
}

export type PaymentEvent = { provider: "coinflow" | "fake"; deliveryId: string; payload: unknown };

/** Keeps a provider's event before anything is done about it. One that is sent again changes nothing. */
export async function keepPaymentEvent(
  { provider, deliveryId, payload }: PaymentEvent,
  receivedAt: Date,
  db: Prisma.TransactionClient = prisma(),
) {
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
  return (
    event && {
      ...event,
      async finish(processedAt: Date, error: string | null = null) {
        await tx.webhookInbox.update({ where: { deliveryId }, data: { processedAt, error } });
      },
    }
  );
}

/**
 * Holds the person's account until the transaction ends, so two presses or two tabs take turns. False unless it is active. It lets a
 * row that names them be added meanwhile, or two makers who join from each other's links would each wait for the other.
 */
const holdMember = async (tx: Prisma.TransactionClient, userId: string) =>
  (
    await tx.$queryRaw<
      { id: string }[]
    >`SELECT id FROM "User" WHERE id = ${userId} AND status = 'active' FOR NO KEY UPDATE`
  ).length > 0;

/** Counts one press against this person's hour. In the press's own transaction, so one that fails on our side is not counted. */
const countPress = (tx: Prisma.TransactionClient, userId: string) =>
  createRateLimiter(tx as PrismaClient, systemClock).hit(`api:membership:${userId}`, {
    max: 10,
    windowMs: 60 * 60_000,
  });

const OWN = {
  state: true,
  isBetaFree: true,
  currentPeriodEnd: true,
  pastDueSince: true,
  user: {
    select: {
      membershipCharges: {
        orderBy: { paidAt: "desc" },
        select: {
          id: true,
          cents: true,
          periodStart: true,
          periodEnd: true,
          refundIntent: { select: { id: true } },
          membershipRefunds: { select: { id: true } },
        },
      },
      membershipRefunds: { orderBy: { at: "desc" }, take: 1, select: { at: true } },
    },
  },
} satisfies Prisma.PremiumMembershipSelect;

/** Holds an account's money until the transaction ends, whatever its status: a refund can outlive the account it is for. */
const holdMoney = (tx: Prisma.TransactionClient, userId: string) =>
  tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR NO KEY UPDATE`;

/** The lines a started refund keeps: the one of whoever started it, then one for each person on staff who pressed for it after them. */
const linesOf = (line: Prisma.JsonValue) => [line].flat() as unknown as NewLine[];
const STARTED = {
  id: true,
  line: true,
  charge: {
    select: { id: true, userId: true, providerPaymentId: true, cents: true, periodStart: true, periodEnd: true },
  },
} satisfies Prisma.MembershipRefundIntentSelect;
type Started = Prisma.MembershipRefundIntentGetPayload<{ select: typeof STARTED }>;

/**
 * Starts one payment's refund: saves it before the provider is asked, with the line the staff record gets when the answer comes.
 * One that was started already goes on with its own key, and someone else on staff who presses for it adds their line. Call
 * `finishRefund` once this has been kept. The refusal is null when it can go on.
 */
export async function startRefund(
  tx: Prisma.TransactionClient,
  { userId, chargeId, line }: { userId: string; chargeId: string; line: NewLine },
) {
  await holdMoney(tx, userId);
  const charge = await tx.membershipCharge.findFirst({
    where: { id: chargeId, userId },
    select: { membershipRefunds: { select: { id: true } }, refundIntent: { select: { id: true, line: true } } },
  });
  if (!charge) return "missing" as const;
  if (wentBack(charge)) return "already" as const;
  const started = charge.refundIntent,
    lines = started ? linesOf(started.line) : [];
  // Everything that writes a started refund holds the same lock, so nothing comes between the read and this.
  const data = { line: JSON.parse(JSON.stringify([...lines, line])) };
  if (!started) await tx.membershipRefundIntent.create({ data: { ...data, chargeId, askedAt: line.at } });
  else if (line.actor === "person" && !lines.some(({ actorId }) => actorId === line.actorId))
    await tx.membershipRefundIntent.update({ where: { id: started.id }, data });
  return null;
}
/** The payments of one person whose refund was started and has no answer yet. */
export const refundsStarted = async (db: Prisma.TransactionClient, userId: string) =>
  (await db.membershipRefundIntent.findMany({ where: { charge: { userId } }, select: { chargeId: true } })).map(
    ({ chargeId }) => chargeId,
  );

/** Ends the days that no payment covers any more: each one was given back, or is in `lost`. Only while the person's money is held. */
async function endUnpaidDays(tx: Prisma.TransactionClient, userId: string, at: Date, lost: readonly string[] = []) {
  const membership = { userId, isBetaFree: false, state: { not: "ended" } } as const;
  const last = await tx.membershipCharge.findFirst({
    where: { userId, id: { notIn: [...lost] }, membershipRefunds: { none: {} }, periodEnd: { gt: at } },
    orderBy: { periodEnd: "desc" },
    select: { periodEnd: true },
  });
  if (!last) {
    await tx.premiumMembership.updateMany({ where: membership, data: { state: "ended", cancelAt: at } });
    return;
  }
  // Another payment is for today or for days to come, so they stay a member to the last day still paid for, and never for longer
  // than they had. The days before it starts are theirs too: ending now would lose what they paid for.
  const until = last.periodEnd;
  await tx.premiumMembership.updateMany({
    where: { ...membership, currentPeriodEnd: { gt: until } },
    data: { currentPeriodEnd: until },
  });
  await tx.premiumMembership.updateMany({
    where: { ...membership, cancelAt: { gt: until } },
    data: { cancelAt: until },
  });
}

/**
 * Ends the days that were paid for with `lost`: all of a person's payments that their card company took back. A second time changes
 * nothing, also once they joined again. It locks the person's `User` row, so never call it under the ledger's lock.
 */
export const endLostDays = (userId: string, lost: readonly string[], at: Date) =>
  prisma().$transaction(async tx => {
    await holdMoney(tx, userId);
    await endUnpaidDays(tx, userId, at, lost);
  });

export function membershipRepository(db = prisma()) {
  return {
    async complete(input: Completed, now: Date) {
      const { userId, provider, providerSessionId, providerSubscriptionId, returnTo, broughtBy } = input;
      return db.$transaction(async tx => {
        // Two tabs can submit different keys before either sees the membership.
        if (!(await holdMember(tx, userId))) return null;
        const prior = await tx.checkoutIntent.findUnique({ where: { providerSessionId } });
        if (prior) return prior.userId === userId && prior.state === "completed" ? prior.returnTo : null;
        const membership = await tx.premiumMembership.findUnique({ where: { userId } });
        if (premiumAccess(membership, +now)) return returnTo;

        const plan = "monthly";
        // A row that stays for good, so it says which maker by their id, and not by the address they had that day.
        const arrival =
          broughtBy && broughtBy !== userId && !membership && !(await tx.membershipStart.count({ where: { userId } }))
            ? { broughtByUserId: broughtBy, arrivalPath: "/join", arrivedAt: now }
            : {};
        const intent = await tx.checkoutIntent.create({
          data: {
            userId,
            provider,
            providerSessionId,
            plan,
            state: "completed",
            returnTo,
            completedAt: now,
            ...arrival,
          },
        });
        const start = { userId, provider, providerSubscriptionId, plan } as const;
        const active = {
          ...start,
          state: "active",
          isBetaFree: true,
          currentPeriodEnd: now,
          pastDueSince: null,
          cancelAt: null,
          stripeSubscriptionId: null,
        } as const;
        await tx.premiumMembership.upsert({ where: { userId }, create: active, update: active });
        await tx.membershipStart.create({
          data: { ...start, checkoutIntentId: intent.id, startedAt: now, ...arrival },
        });
        return returnTo;
      });
    },

    own: (userId: string) => db.premiumMembership.findUnique({ where: { userId }, select: OWN }),

    /** Cancels or keeps a membership and answers with it as it is then. 404 when the account isn't active. */
    press: (userId: string, press: Press, now: Date): Promise<404 | { limited: number } | { row: Own | null }> =>
      db.$transaction(async tx => {
        if (!(await holdMember(tx, userId))) return 404 as const;
        const limit = await countPress(tx, userId);
        if (!limit.allowed) return { limited: limit.retryAfterSeconds };
        const where = { userId };
        const row = await tx.premiumMembership.findUnique({ where, select: OWN });
        const data = row && writtenBy(press, row, now);
        return { row: data ? await tx.premiumMembership.update({ where, data, select: OWN }) : row };
      }),

    /** Starts a member's own refund, if the rule lets them have one. `chargeId` is null when it doesn't. */
    askRefund: (userId: string, now: Date): Promise<404 | { limited: number } | { chargeId: string | null }> =>
      db.$transaction(async tx => {
        if (!(await holdMember(tx, userId))) return 404 as const;
        const limit = await countPress(tx, userId);
        if (!limit.allowed) return { limited: limit.retryAfterSeconds };
        const charge = refundable(await tx.premiumMembership.findUnique({ where: { userId }, select: OWN }), now);
        if (charge)
          await startRefund(tx, {
            userId,
            chargeId: charge.id,
            line: {
              at: now,
              actor: "system",
              action: "refund.done",
              room: "find",
              subjectKind: "account",
              subjectId: userId,
              detail: { cents: charge.cents },
            },
          });
        return { chargeId: charge?.id ?? null };
      }),

    /** The refund of one payment that was started and has no answer yet. */
    startedRefund: (chargeId: string) => db.membershipRefundIntent.findUnique({ where: { chargeId }, select: STARTED }),
    allStarted: () => db.membershipRefundIntent.findMany({ orderBy: { askedAt: "asc" }, select: { chargeId: true } }),
    wentBack: async (chargeId: string) => (await db.membershipRefund.count({ where: { chargeId } })) > 0,

    /**
     * Keeps the provider's answer to one started refund, as it was read before the provider was asked. A no counts only while that
     * refund is still the one under way: if it is gone, someone else kept an answer first, and a newer one can be on its way.
     * Money that went back is always kept, once for each payment, even when another answer to the same key was a no. A newer
     * refund of that payment has nothing left to send, so it goes, and its provider's answer finds this one.
     */
    keepRefund: ({ id, line, charge }: Started, went: boolean, at: Date) =>
      db.$transaction(async tx => {
        const { id: chargeId, userId, cents } = charge;
        await holdMoney(tx, userId);
        const underWay = await tx.membershipRefundIntent.findUnique({
          where: { chargeId },
          select: { id: true, line: true },
        });
        if (went ? await tx.membershipRefund.count({ where: { chargeId } }) : underWay?.id !== id) return;
        if (underWay) await tx.membershipRefundIntent.delete({ where: { id: underWay.id } });
        // One line for each of them. Someone can have pressed since this was read.
        const all = [...linesOf(line), ...(underWay ? linesOf(underWay.line) : [])];
        const [first, ...others] = all.filter(({ actorId }, i) => all.findIndex(one => one.actorId === actorId) === i);
        const staff = (lines: NewLine[], action: string) =>
          lines.filter(({ actor }) => actor === "person").map(one => ({ ...one, action, at }));
        if (!went) {
          // Never `refund.done`, which counts toward the 12 months.
          for (const one of staff([first!, ...others], "refund.refused")) await appendRecord(tx, one);
          return;
        }
        await tx.membershipRefund.create({ data: { id, chargeId, userId, cents, at } });
        for (const one of [{ ...first!, at }, ...staff(others, "refund.also")]) await appendRecord(tx, one);
        // A payment whose days are over leaves today's membership alone, and none touches one they joined again free.
        if (charge.periodEnd <= at) return;
        await endUnpaidDays(tx, userId, at);
      }),

    /** What the fake provider knows: its payments that have not gone back, the newest first, and one of them by its own id. */
    payments: (userId: string, provider: string) =>
      db.membershipCharge.findMany({
        where: { userId, provider, membershipRefunds: { none: {} } },
        orderBy: { paidAt: "desc" },
        select: { id: true, paidAt: true, cents: true },
      }),
    payment: (providerPaymentId: string, provider: string) =>
      db.membershipCharge.findFirst({
        where: { providerPaymentId, provider },
        select: { membershipRefunds: { select: { id: true } } },
      }),

    receive: (deliveryId: string, payload: unknown, receivedAt: Date) =>
      keepPaymentEvent({ provider: "coinflow", deliveryId, payload }, receivedAt, db),
  };
}
