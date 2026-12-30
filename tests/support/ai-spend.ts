import { settle, type NewAiCall } from "../../src/features/record/record.ts";
import type { Prisma } from "../../src/lib/server/generated/prisma/client.ts";
import { chicagoDayOf } from "../../src/lib/clock.ts";

/** One AI call that cost just what was set aside for it, whatever the limit is, in the month it was made. Answers its id. */
export async function spendOn(tx: Prisma.TransactionClient, call: NewAiCall): Promise<string> {
  const micros = Math.max(0, call.costMicros),
    month = chicagoDayOf(call.at.getTime()).slice(0, 8) + "01",
    lane = "staff";
  const { id } = await tx.aiHold.create({ data: { month: new Date(month), micros, lane, at: call.at } });
  return settle(tx, { id, micros, lane, month }, call);
}
