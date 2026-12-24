import { prisma } from "../../../lib/server/db.ts";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { UNPOSTED } from "./incoming.ts";

/**
 * Something that came in and doesn't fit the books, by the `id` the daily job names it with. `number` is the provider's own, of the payment or of the dispute.
 * `amount`: another amount than its payment. `clash`: one number for two different things. `payment`: a dispute whose payment never comes into the books.
 */
export interface OddMoney { id: string; what: "payment" | "refund" | "dispute"; why: "amount" | "clash" | "payment"; cents: number; number: string }

/**
 * The payments and refunds the daily job leaves alone, with those a fix settled. It writes nothing. A payment whose number or whose entry the books have
 * already is another one, because its own `MoneyIn` is written with its entry.
 */
export async function oddPosts(): Promise<OddMoney[]> {
  type Row = Pick<OddMoney, "id" | "number" | "cents">;
  const payments = await prisma().$queryRaw<Row[]>(Prisma.sql`
    SELECT due."id", due."paymentId" AS "number", due."cents" FROM (${UNPOSTED}) due
    WHERE EXISTS (SELECT 1 FROM "MoneyIn" m WHERE m."paymentId" = due."paymentId")
      OR EXISTS (SELECT 1 FROM "JournalEntry" e WHERE e."idempotencyKey" = due."kind" || ':' || due."id") ORDER BY due."at", due."id"`);
  const refunds = await prisma().$queryRaw<Row[]>(Prisma.sql`
    SELECT r."id", m."paymentId" AS "number", r."cents" FROM "MembershipRefund" r JOIN "MoneyIn" m ON m."kind" = 'membership' AND m."sourceId" = r."chargeId"
    WHERE m."cents" <> r."cents" AND NOT EXISTS (SELECT 1 FROM "JournalEntry" e WHERE e."idempotencyKey" = 'refund:' || r."id") ORDER BY r."at", r."id"`);
  return [...payments.map(row => ({ ...row, what: "payment" as const, why: "clash" as const })), ...refunds.map(row => ({ ...row, what: "refund" as const, why: "amount" as const }))];
}
