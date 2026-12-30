const DAY = 864e5;

/**
 * Two payments of $9.99 for `db.membershipCharge.createMany`: `pay-2-` 8 days ago, for the days they are in, and `pay-1-` a month
 * before it. Payments are only ever added, so the person they are for stays.
 */
export const twoPayments = (userId: string, now = Date.now()) =>
  [2, 1].map(n => {
    const paidAt = new Date(now - (68 - 30 * n) * DAY);
    return {
      id: `pay-${n}-${userId}`,
      userId,
      provider: "fake",
      providerPaymentId: `fake-${n}-${userId}`,
      cents: 999,
      periodStart: paidAt,
      periodEnd: new Date(+paidAt + 30 * DAY),
      paidAt,
    };
  });
