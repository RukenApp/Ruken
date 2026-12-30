import type { ProviderDispute } from "../../src/features/money/ports.ts";
import { postDisputes } from "../../src/features/money/store/disputes.ts";
import { postPayments } from "../../src/features/money/store/incoming.ts";
import type { TestDatabase } from "../features/accounts/database.ts";
import { asRequest, booksIn, moneyDay, takingsSaying } from "./books.ts";

type Db = TestDatabase["prisma"];
const DAY = 864e5,
  ago = (days: number) => new Date(Date.now() - days * DAY);

/** What the bank says of a payment, as the daily job hears it. It was opened two days ago, and there are ten more to answer. */
export const bankSays = (
  payment: string,
  state: ProviderDispute["state"],
  more: Partial<ProviderDispute> = {},
): ProviderDispute => ({
  id: "dp-" + payment,
  paymentId: "pay-" + payment,
  cents: 499,
  feeCents: 0,
  reason: "I didn't get what I paid for",
  openedAt: ago(2),
  respondBy: ago(-10),
  state,
  ...more,
});
export const hears = (db: Db, ...listed: ProviderDispute[]) =>
  asRequest(db, () => postDisputes(moneyDay({ ...takingsSaying(), disputes: async () => listed }, new Date())));

/** Someone gets 15% of a studio's money from a month on, and its maker keeps the rest. */
export async function sharesWith(db: Db, studioUserId: string, userId: string, fromPeriod: string) {
  const at = new Date(),
    { id: askId } = await db.shareAsk.create({ data: { studioUserId, state: "agreed", askedAt: at, endedAt: at } });
  await db.splitVersion.create({
    data: {
      studioUserId,
      fromPeriod,
      askId,
      at,
      shares: {
        create: [
          { userId: studioUserId, percent: 85 },
          { userId, percent: 15 },
        ],
      },
    },
  });
}

/** Empty books but for one payment of five days ago that a bank asks back: $4.99 for an extra, or $9.99 for a membership. The staff presses go by the real clock. */
export async function disputed(
  db: Db,
  { kind = "extra", maker, buyer }: { kind?: "extra" | "membership"; maker?: string; buyer?: string } = {},
) {
  const books = booksIn(db),
    at = ago(5).toISOString();
  await books.clear();
  const studio = await books.person(maker),
    game = await books.game(studio);
  const payment =
      kind === "extra"
        ? await books.sale.call({ ...books, person: () => books.person(buyer) }, game, studio, at)
        : await books.charge(at, { userId: buyer }),
    cents = kind === "extra" ? 499 : 999;
  await asRequest(db, () => postPayments(moneyDay(takingsSaying(), new Date())));
  await hears(db, bankSays(payment, "open", { cents }));
  const { userId } = await (kind === "extra"
    ? db.extraPurchase.findUniqueOrThrow({ where: { id: payment }, select: { userId: true } })
    : db.membershipCharge.findUniqueOrThrow({ where: { id: payment }, select: { userId: true } }));
  const { id } = await db.moneyDispute.findUniqueOrThrow({
    where: { providerDisputeId: "dp-" + payment },
    select: { id: true },
  });
  return { books, id, payment, buyer: userId!, studio, game, cents };
}
