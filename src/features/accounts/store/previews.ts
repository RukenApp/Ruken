// The accounts that try a preview site.
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { type AccountDatabase, lockComputers } from "./rows.ts";

/**
 * Accounts visitors made on a preview: with a made-up number, or with an example address alone. One with a number and such an address
 * may be a sample account that a visitor gave an address to, so it stays.
 */
const stalePreview = (cutoff: Date) =>
  ({
    OR: [{ email: { endsWith: "@preview.ruken.invalid" } }, { email: { endsWith: "@example.com" }, phoneNumber: null }],
    createdAt: { lt: cutoff },
  }) satisfies Prisma.UserWhereInput;

export async function stalePreviewUsers(prisma: AccountDatabase, cutoff: Date) {
  const stale = stalePreview(cutoff);
  return prisma.user.findMany({ where: stale, select: { id: true } });
}

export async function claimPreview(prisma: AccountDatabase, userId: string, now: Date, cutoff: Date) {
  const stale = stalePreview(cutoff);
  return prisma.$transaction(async tx => {
    await lockComputers(tx, userId);
    const claimed = await tx.user.updateMany({
      where: { id: userId, ...stale, staffAssignments: { none: {} }, NOT: { staffMember: { is: { endedAt: null } } } },
      data: { status: "pending_deletion" },
    });
    if (!claimed.count) return null;
    const open = await tx.deletionRequest.findFirst({ where: { userId, cancelledAt: null, purgedAt: null } });
    const data = { requestedAt: new Date(+now - 1), purgeAfter: now };
    return open
      ? tx.deletionRequest.update({ where: { id: open.id }, data })
      : tx.deletionRequest.create({ data: { userId, ...data } });
  });
}
