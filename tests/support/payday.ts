import { addMonths, monthOf, type Month } from "../../src/features/money/calendar.ts";
import { inLedger, postEntry } from "../../src/features/money/store/ledger.ts";
import { buildPayday } from "../../src/features/money/store/payday.ts";
import type { TestDatabase } from "../features/accounts/database.ts";
import { asRequest, booksIn } from "./books.ts";

type Db = TestDatabase["prisma"];
/** The month that is paid now. The staff presses go by the real clock, so its payday can be over or still to come. */
export const lastMonth = (): Month => addMonths(monthOf(Date.now()), -1);

/** An adult whose ID check and tax form were good a moment ago, with a bank from long before the 10th. */
export async function payee(db: Db, userId: string) {
  const now = new Date();
  await booksIn(db).person(userId);
  await db.user.update({ where: { id: userId }, data: { adultOn: new Date("2015-01-01") } });
  const good = { check: "passed", checkAt: now, tax: "done", taxAt: now } as const, id = "way-of-" + userId;
  await db.payoutPerson.upsert({ where: { userId }, create: { userId, ...good }, update: good });
  if (!await db.payoutWay.count({ where: { id } })) await db.payoutWay.create({ data: { id, userId, kind: "bank", token: "fake-bank:" + userId, last4: "4417", addedAt: new Date(now.getTime() - 90 * 864e5) } });
  return userId;
}

/** Empty books but for last month, which is final and owes these people this much, and $10,000 that the provider holds. Every ask for a payday is taken back. */
export async function owing(db: Db, ...owed: [userId: string, cents: number][]) {
  const books = booksIn(db), month = lastMonth();
  await books.clear();
  await db.staffAsk.updateMany({ where: { kind: "money_payday", answer: null }, data: { answer: "taken_back", answeredAt: new Date(), answeredById: "nobody" } });
  for (const [userId] of owed) await payee(db, userId);
  await books.final(month, ...owed);
  await asRequest(db, () => inLedger(async tx => {
    await tx.ledgerPeriod.createMany({ data: { period: monthOf(Date.now()) }, skipDuplicates: true });
    await postEntry(tx, { key: "fix:held", period: monthOf(Date.now()), kind: "correction", lines: [["coinflow:held", 1_000_000n], ["platform:costs", -1_000_000n]] });
  }));
  return { books, month };
}

/** The list for it, asked for by someone. `list` is what a page shows of it, and a yes sends back. */
export async function listed(db: Db, askedById: string) {
  const at = new Date(), askId = "ask" + crypto.randomUUID().replaceAll("-", "").slice(0, 21);
  const { runId, startsOn, count, totalCents, hash } = await asRequest(db, () => inLedger(async tx => {
    const built = await buildPayday(tx, askId, askedById, { readyCents: 1_000_000, heardAt: at });
    await tx.staffAsk.create({ data: { id: askId, kind: "money_payday", subjectKind: "payday", subjectId: built.startsOn, why: "Last month's pay.", payload: { first: [] }, askedById, askedAt: at } });
    return built;
  }));
  return { askId, runId, day: startsOn, list: { count, cents: Number(totalCents), hash } };
}
