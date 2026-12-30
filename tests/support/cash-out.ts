import { monthOf } from "../../src/features/money/calendar.ts";
import { FIRST_FEE_CENTS } from "../../src/features/money/cash-out.ts";
import { inLedger, postEntry, type LedgerLine } from "../../src/features/money/store/ledger.ts";
import { approveCashOut, buildCashOut } from "../../src/features/money/store/payday.ts";
import type { TestDatabase } from "../features/accounts/database.ts";
import { asRequest, booksIn } from "./books.ts";
import { empty } from "./empty.ts";
import { lastMonth } from "./payday.ts";
import { TestClock } from "./test-clock.ts";

type Db = TestDatabase["prisma"];
/** Ruken's bank, as the page and a press name it. */
export const BANK = "ruken-bank";

/** Empty books but for last month, which is final: this much of it is ready for Ruken and these people are owed this much, and the provider holds all of it, with what it may take for sending. Ruken has a bank and keeps nothing back, and no ask about its money waits. */
export async function ownMoney(db: Db, cents: number, ...owed: [userId: string, cents: number][]) {
  const books = booksIn(db),
    month = lastMonth(),
    makers = BigInt(owed.reduce((all, [, one]) => all + one, 0)),
    kept = BigInt(cents + FIRST_FEE_CENTS * (1 + owed.length));
  await books.clear();
  await empty(db, "RukenWay", "RukenReserve");
  await db.staffAsk.updateMany({
    where: { kind: { in: ["money_cash_out", "money_way"] }, answer: null },
    data: { answer: "taken_back", answeredAt: new Date(), answeredById: "nobody" },
  });
  for (const [userId] of owed) await books.person(userId);
  const studios: LedgerLine[] = makers ? [[`studios:${month}`, -makers]] : [];
  await asRequest(db, () =>
    inLedger(async tx => {
      await tx.ledgerPeriod.createMany({ data: { period: month }, skipDuplicates: true });
      await postEntry(tx, {
        key: "fix:kept",
        period: month,
        kind: "correction",
        lines: [["coinflow:held", kept + makers], ["platform:revenue:premium", -kept], ...studios],
      });
    }),
  );
  await books.final(month, ...owed);
  await db.rukenWay.create({
    data: {
      id: BANK,
      kind: "bank",
      token: "fake-bank:ruken",
      last4: "7781",
      byId: "owner",
      at: new Date(Date.now() - 90 * 864e5),
    },
  });
  return books;
}

/** This month costs Ruken so much, which is off what is ready until it is final. */
export const loses = (db: Db, cents: number) =>
  asRequest(db, () =>
    inLedger(async tx => {
      const period = monthOf(Date.now());
      await tx.ledgerPeriod.createMany({ data: { period }, skipDuplicates: true });
      await postEntry(tx, {
        key: `fix:lost${cents}`,
        period,
        kind: "correction",
        lines: [
          ["platform:costs", BigInt(cents)],
          ["coinflow:held", -BigInt(cents)],
        ],
      });
    }),
  );

/** A cash-out to Ruken's bank that someone asked for. Answers its ask. */
export const cashAsked = (db: Db, askedById: string, cents: number) =>
  asRequest(db, () =>
    inLedger(async tx => {
      const at = new Date(),
        id = "ask" + crypto.randomUUID().replaceAll("-", "").slice(0, 21);
      await buildCashOut(tx, id, askedById, { cents, wayId: BANK }, { readyCents: 1_000_000, heardAt: at });
      await tx.staffAsk.create({
        data: {
          id,
          kind: "money_cash_out",
          subjectKind: "cash_out",
          subjectId: "ruken",
          why: "Ruken's own share.",
          payload: { cents, first: [] },
          askedById,
          askedAt: at,
        },
      });
      return id;
    }),
  );
/** The same, and someone else said yes to it, so the hourly job may send it. */
export async function cashAgreed(db: Db, askedById: string, answeredById: string, cents: number) {
  const id = await cashAsked(db, askedById, cents),
    answeredAt = new Date();
  await asRequest(db, () =>
    inLedger(async tx => {
      await approveCashOut(tx, id, { userId: answeredById, alone: false }, new TestClock(answeredAt.toISOString()));
      await tx.staffAsk.update({ where: { id }, data: { answer: "yes", answeredById, answeredAt } });
    }),
  );
  return id;
}
