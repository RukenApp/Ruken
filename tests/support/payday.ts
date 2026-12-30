import { addDays, addMonths, finalFrom, monthOf, startOf, type Month } from "../../src/features/money/calendar.ts";
import { inLedger, postEntry } from "../../src/features/money/store/ledger.ts";
import { buildPayday } from "../../src/features/money/store/payday.ts";
import { paydayNow } from "../../src/features/money/store/paydays.ts";
import type { TestDatabase } from "../features/accounts/database.ts";
import { asRequest, booksIn } from "./books.ts";

type Db = TestDatabase["prisma"];
/** The month that is paid now. The staff presses go by the real clock, so its payday can be over or still to come. */
export const lastMonth = (): Month => addMonths(monthOf(Date.now()), -1);

/** `story` is one the fake provider knows, by the end of the bank's token. An adult whose ID check and tax form were good a moment ago, with a bank from long before the 10th. */
export async function payee(db: Db, userId: string, story = "") {
  const now = new Date();
  await booksIn(db).person(userId);
  await db.user.update({ where: { id: userId }, data: { adultOn: new Date("2015-01-01") } });
  const good = { check: "passed", checkAt: now, tax: "done", taxAt: now } as const,
    id = "way-of-" + userId;
  await db.payoutPerson.upsert({ where: { userId }, create: { userId, ...good }, update: good });
  if (!(await db.payoutWay.count({ where: { id } })))
    await db.payoutWay.create({
      data: {
        id,
        userId,
        kind: "bank",
        token: "fake-bank:" + userId + story,
        last4: "4417",
        addedAt: new Date(now.getTime() - 90 * 864e5),
      },
    });
  return userId;
}

/** A moment this many days before the 10th on which last month can go final. It can be still to come. */
export const beforeTheTenth = (days: number) => startOf(addDays(finalFrom(lastMonth()), -days));
/** Someone's newest way is a wallet, saved this many days before the 10th. Answers its id. */
export async function walletOf(db: Db, userId: string, days = 2) {
  const { id } = await db.payoutWay.create({
    data: {
      userId,
      kind: "usdc",
      address: "0x" + "0".repeat(36) + "beef",
      network: "Base",
      last4: "beef",
      addedAt: beforeTheTenth(days),
    },
  });
  return id;
}

/** Empty books but for last month, which is final and owes these people this much, and $10,000 that the provider holds. Every ask for a payday is taken back. */
export async function owing(db: Db, ...owed: [userId: string, cents: number][]) {
  const books = booksIn(db),
    month = lastMonth();
  await books.clear();
  await db.staffAsk.updateMany({
    where: { kind: "money_payday", answer: null },
    data: { answer: "taken_back", answeredAt: new Date(), answeredById: "nobody" },
  });
  for (const [userId] of owed) await payee(db, userId);
  await books.final(month, ...owed);
  await asRequest(db, () =>
    inLedger(async tx => {
      await tx.ledgerPeriod.createMany({ data: { period: monthOf(Date.now()) }, skipDuplicates: true });
      await postEntry(tx, {
        key: "fix:held",
        period: monthOf(Date.now()),
        kind: "correction",
        lines: [
          ["coinflow:held", 1_000_000n],
          ["platform:costs", -1_000_000n],
        ],
      });
    }),
  );
  return { books, month };
}

/** The list that can be started now, as a page shows it and the press sends it back. */
export const toStart = (db: Db) =>
  asRequest(db, async () => {
    const {
      list: { count, totalCents, hash },
    } = await paydayNow(lastMonth());
    return { count, cents: Number(totalCents), hash };
  });

/** The list for it, asked for by someone. `list` is what a page shows of it, and a yes sends back. */
export async function listed(db: Db, askedById: string) {
  const at = new Date(),
    askId = "ask" + crypto.randomUUID().replaceAll("-", "").slice(0, 21);
  const { runId, startsOn, count, totalCents, hash } = await asRequest(db, () =>
    inLedger(async tx => {
      const built = await buildPayday(tx, askId, askedById, { readyCents: 1_000_000, heardAt: at });
      await tx.staffAsk.create({
        data: {
          id: askId,
          kind: "money_payday",
          subjectKind: "payday",
          subjectId: built.startsOn,
          why: "Last month's pay.",
          payload: { first: [] },
          askedById,
          askedAt: at,
        },
      });
      return built;
    }),
  );
  return { askId, runId, day: startsOn, list: { count, cents: Number(totalCents), hash } };
}

/** Last month's pay of one person went out two days ago, or so many, and the provider didn't find it an hour later: nobody can explain it. */
export async function lostPay(db: Db, userId: string, cents = 50_000, days = 2) {
  await payee(db, userId, ":seen");
  await db.payoutWay.updateMany({ where: { userId }, data: { refusedAt: null } });
  await owing(db, [userId, cents]);
  const { askId, runId } = await listed(db, "nobody"),
    sendingAt = new Date(Date.now() - days * 864e5),
    { id } = await db.payout.findFirstOrThrow({ where: { runId } });
  await db.staffAsk.update({
    where: { id: askId },
    data: { answer: "yes", answeredById: "someone", answeredAt: sendingAt },
  });
  await db.payRun.update({ where: { id: runId }, data: { state: "approved", approvedAt: sendingAt } });
  await db.payout.update({ where: { id }, data: { state: "sending", sentCents: cents, sendingAt } });
  await db.payoutCall.createMany({
    data: ["asking", "seen"].map((answer, i) => ({
      payoutId: id,
      what: "send" as const,
      answer,
      at: new Date(sendingAt.getTime() + i),
    })),
  });
  await db.payoutCall.create({
    data: { payoutId: id, what: "find", answer: "none", at: new Date(sendingAt.getTime() + 36e5) },
  });
  await asRequest(db, () =>
    inLedger(tx =>
      postEntry(tx, {
        key: `payout:${id}:start`,
        period: monthOf(Date.now()),
        kind: "transfer",
        lines: [
          [`maker:${userId}:payable`, BigInt(cents)],
          ["payouts:sending", -BigInt(cents)],
        ],
      }),
    ),
  );
  return { id, runId };
}
