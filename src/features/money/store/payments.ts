import { prisma } from "../../../lib/server/db.ts";
import type { MoneyBackKind, MoneyDisputeState, MoneyInKind } from "../../../lib/server/generated/prisma/client.ts";
import { toMonth, type Month } from "../calendar.ts";

// One payment as the staff's page reads it: what was paid, how it was split, and what became of it. Nothing here writes.

export interface PaymentCase {
  id: string;
  kind: MoneyInKind;
  at: Date;
  month: Month;
  /** The provider's own number for it. */
  number: string;
  /** What was paid, and its four parts: they are the whole price. */
  cents: number;
  taxCents: number;
  feeCents: number;
  makersCents: number;
  rukenCents: number;
  /** An extra's name, or null for a membership. */
  thing: string | null;
  game: string | null;
  buyerId: string | null;
  makerUserId: string | null;
  /** A membership for longer than a month, which waits for its last day. */
  aside: boolean;
  /** Who brought the member, once they got their part of the pool's. */
  fan: { makerUserId: string; cents: number; month: Month } | null;
  /** What went back, when it did and wasn't turned round. */
  back: {
    kind: Exclude<MoneyBackKind, "reversed">;
    at: Date;
    month: Month;
    taxCents: number;
    makersCents: number;
    fanCents: number;
    rukenCents: number;
  } | null;
  dispute: { id: string; state: MoneyDisputeState; by: Date } | null;
}

export async function paymentCase(id: string): Promise<PaymentCase | null> {
  const db = prisma(),
    row = await db.moneyIn.findUnique({
      where: { id },
      include: {
        backs: { orderBy: { turn: "desc" }, take: 1 },
        disputes: {
          orderBy: [{ openedAt: "desc" }, { id: "asc" }],
          take: 1,
          select: { id: true, state: true, respondBy: true },
        },
      },
    });
  if (!row) return null;
  const {
      kind,
      at,
      cents,
      taxCents,
      feeCents,
      makersCents,
      rukenCents,
      makerUserId,
      sourceId,
      backs: [last],
      disputes: [dispute],
    } = row,
    extra = kind === "extra";
  const [sale, charge, fan, split] = await Promise.all([
    extra
      ? db.extraPurchase.findUnique({
          where: { id: sourceId },
          select: { userId: true, extra: { select: { name: true } }, game: { select: { name: true } } },
        })
      : null,
    extra ? null : db.membershipCharge.findUnique({ where: { id: sourceId }, select: { userId: true } }),
    extra
      ? null
      : db.studioLine.findUnique({
          where: { kind_refId: { kind: "fan", refId: id } },
          select: { makerUserId: true, cents: true, period: true },
        }),
    row.laterUntil
      ? db.journalEntry.findUnique({ where: { idempotencyKey: `later:${sourceId}` }, select: { id: true } })
      : null,
  ]);
  return {
    id,
    kind,
    at,
    month: toMonth(row.period),
    number: row.paymentId,
    cents,
    taxCents,
    feeCents,
    makersCents,
    rukenCents,
    makerUserId,
    aside: !!row.laterUntil && !split,
    thing: sale?.extra.name ?? null,
    game: sale?.game.name ?? null,
    buyerId: (sale ?? charge)?.userId ?? null,
    fan: fan && { makerUserId: fan.makerUserId, cents: fan.cents, month: toMonth(fan.period) },
    back:
      last && last.kind !== "reversed"
        ? {
            kind: last.kind,
            at: last.at,
            month: toMonth(last.period),
            taxCents: last.taxCents,
            makersCents: last.makersCents,
            fanCents: last.fanCents,
            rukenCents: last.rukenCents,
          }
        : null,
    dispute: dispute ? { id: dispute.id, state: dispute.state, by: dispute.respondBy } : null,
  };
}
