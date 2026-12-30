import { prisma } from "../../../lib/server/db.ts";
import type { Way } from "../ports.ts";

/** What the fakes answer from: Ruken's own rows, in place of a provider's memory. */
export const fakeRows = {
  /** Every payment, refund and dispute from one moment up to another. */
  async between(from: Date, to: Date) {
    const during = { gte: from, lt: to },
      db = prisma();
    const sales = await db.extraPurchase.findMany({
      where: { boughtAt: during },
      select: { providerPaymentId: true, priceCents: true },
    });
    const charges = await db.membershipCharge.findMany({
      where: { paidAt: during },
      select: { providerPaymentId: true, cents: true },
    });
    const refunds = await db.membershipRefund.findMany({
      where: { at: during },
      select: { cents: true, charge: { select: { providerPaymentId: true } } },
    });
    const disputes = await db.moneyDispute.findMany({
      where: { openedAt: during },
      select: { providerDisputeId: true, cents: true },
    });
    return [
      ...sales.map(row => ({ id: row.providerPaymentId, kind: "payment" as const, cents: row.priceCents })),
      ...charges.map(row => ({ id: row.providerPaymentId, kind: "payment" as const, cents: row.cents })),
      ...refunds.map(row => ({ id: row.charge.providerPaymentId, kind: "refund" as const, cents: row.cents })),
      ...disputes.map(row => ({ id: row.providerDisputeId, kind: "dispute" as const, cents: row.cents })),
    ];
  },

  /** What the ledger says the provider holds, in cents. */
  async held() {
    const { _sum } = await prisma().journalLine.aggregate({
      where: { account: "coinflow:held" },
      _sum: { amount: true },
    });
    return Number(_sum.amount ?? 0n);
  },

  /** Where a payout stands, how many rows its sends have, and where it goes, or null for a way that is gone. */
  async payout(id: string) {
    const row = await prisma().payout.findUnique({
      where: { id },
      select: { state: true, userId: true, wayId: true, _count: { select: { calls: { where: { what: "send" } } } } },
    });
    if (!row) return null;
    const one = { where: { id: row.wayId }, select: { token: true, address: true, network: true } as const };
    // A payout with no person is Ruken's own.
    const way = row.userId ? await prisma().payoutWay.findUnique(one) : await prisma().rukenWay.findUnique(one);
    const to: Way | null = way?.token
      ? { bank: way.token }
      : way?.address && way.network
        ? { usdc: way.address, network: way.network }
        : null;
    return { state: row.state, sends: row._count.calls, to };
  },

  /** What the test forms wrote down about someone, and the newest bank they gave. */
  async person(userId: string) {
    const row = await prisma().payoutPerson.findUnique({ where: { userId }, select: { check: true, tax: true } });
    const bank = await prisma().payoutWay.findFirst({
      where: { userId, kind: "bank" },
      orderBy: { addedAt: "desc" },
      select: { token: true, last4: true, country: true },
    });
    return {
      check: row?.check ?? ("none" as const),
      tax: row?.tax ?? ("none" as const),
      bank: bank?.token ? { token: bank.token, last4: bank.last4, country: bank.country ?? "US" } : null,
    };
  },
};
export type FakeRows = typeof fakeRows;
