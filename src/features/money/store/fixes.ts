import { prisma } from "../../../lib/server/db.ts";
import { monthOf, type Month } from "../calendar.ts";
import { isGone, takenFrom } from "./incoming.ts";
import { monthFor, openMonth, postEntry, type LedgerLine, type LedgerTx } from "./ledger.ts";
import type { OddMoney } from "./odd.ts";

// Putting a mistake right, with two people. Nothing written is changed: a fix is one more entry, in the month that is open.

/**
 * A maker's: above zero they get more, below zero less, and Ruken bears the other side. `about` is the month it puts right, and
 * `says` is what they read. The books': above zero the provider holds more than we wrote. One of 0 only settles what it is about.
 */
export type Fix = { cents: number } & (
  { makerUserId: string; about: Month; says: string } | { makerUserId?: undefined }
);

/**
 * `early`: nothing was paid yet, and an entry before the first payment would stop the daily job. `nothing`: 0 for a maker. `month`: it
 * is about a month that hasn't begun. `gone`: nobody is left to pay or to charge. `owed`: they left, and are owed less than it takes.
 */
export type FixProblem = "early" | "nothing" | "month" | "gone" | "owed";
export class FixRefused extends Error {
  override readonly name = "FixRefused";
  // Written out, because plain Node runs the preview's seed and can't read a field in the parameters.
  readonly problem: FixProblem;
  constructor(problem: FixProblem) {
    super(problem);
    this.problem = problem;
  }
}

/** Why a fix can't be made now, or null. For the one who asks, and again with the yes. Only under the ledger's lock, but for a page that only looks. */
export async function fixProblem(tx: LedgerTx, fix: Fix, now: Date): Promise<FixProblem | null> {
  if (!(await tx.moneyIn.findFirst({ select: { id: true } }))) return "early";
  if (fix.makerUserId === undefined) return null;
  if (!fix.cents) return "nothing";
  if (fix.about > monthOf(now.getTime())) return "month";
  if (await isGone(tx, fix.makerUserId)) return "gone";
  return fix.cents < 0 && (await takenFrom(tx, fix.makerUserId, -fix.cents, now)) < -fix.cents ? "owed" : null;
}

/** The same for a page, before anybody asks. */
export const fixLooks = (fix: Fix, now: Date) => fixProblem(prisma(), fix, now);
/** The month a fix would be written in now, which is the month of the statement it goes on. */
export const fixMonth = (now: Date, db: LedgerTx = prisma()) => monthFor(db, monthOf(now.getTime()));

/**
 * Posts a fix that two people agreed on. It belongs in the transaction of the second yes, under the ledger's lock, which is taken
 * before the ask's row. It throws `FixRefused` when it can't be made any more, and then no yes is kept either. The same yes again is that fix.
 */
export async function addFix(tx: LedgerTx, askId: string, fix: Fix, now: Date): Promise<void> {
  if (await tx.journalEntry.count({ where: { idempotencyKey: `fix:${askId}` } })) return;
  const problem = await fixProblem(tx, fix, now);
  if (problem) throw new FixRefused(problem);
  const period = await openMonth(tx, monthOf(now.getTime())),
    cents = BigInt(fix.cents);
  const lines: LedgerLine[] =
    fix.makerUserId === undefined
      ? [
          ["coinflow:held", cents],
          ["platform:costs", -cents],
        ]
      : [
          ["platform:costs", cents],
          [`studios:${period}`, -cents],
        ];
  await postEntry(tx, { key: `fix:${askId}`, period, kind: "correction", lines });
  if (fix.makerUserId !== undefined)
    await tx.studioLine.create({
      data: {
        makerUserId: fix.makerUserId,
        period,
        kind: "fix",
        refId: askId,
        cents: fix.cents,
        says: fix.says,
        aboutPeriod: fix.about,
        at: now,
      },
    });
}

/** The ask for a payday. */
export const PAYDAY_ASK = "money_payday";
/** The ask to enter what the provider wrote about a payout nobody can explain. It is about that payout. */
export const SAID_ASK = "money_said";
/** The ask for a fix. One about a payment, a refund or a dispute that doesn't fit the books has it as its subject: this kind, and the id the daily job named. */
export const FIX_ASK = "money_fix";
/** The ask to make a month final. It is about that month, and keeps all that `checkMonth()` answered. */
export const FINAL_ASK = "money_final";
export const ODD_MONEY = "money_odd";
/** The ask to give the money of a dispute back. It is about that dispute. */
export const GIVE_BACK_ASK = "money_give_back";

/**
 * What each of these rows looked like when a fix last settled it, by the id the daily job names it by. The yes to a fix about one is what settles it, so
 * nothing else is written. A row nobody settled isn't in it.
 */
export async function settledAs(
  rows: readonly { id: string }[],
  db: LedgerTx = prisma(),
): Promise<Map<string, Partial<Omit<OddMoney, "id">>>> {
  if (!rows.length) return new Map();
  const asks = await db.staffAsk.findMany({
    where: { kind: FIX_ASK, answer: "yes", subjectKind: ODD_MONEY, subjectId: { in: rows.map(({ id }) => id) } },
    orderBy: [{ answeredAt: "asc" }, { id: "asc" }],
    select: { subjectId: true, payload: true },
  });
  return new Map(
    asks.map(({ subjectId, payload }) => [
      subjectId!,
      (payload as { settles?: Partial<Omit<OddMoney, "id">> } | null)?.settles ?? {},
    ]),
  );
}
/** Which of these rows a fix settled. */
export const settledOf = async (rows: readonly { id: string }[], db?: LedgerTx): Promise<Set<string>> =>
  new Set((await settledAs(rows, db)).keys());
/** Those of the rows that don't fit which nobody has settled yet. For payments and refunds, which never change. */
export async function notSettled<Odd extends { id: string }>(odd: Odd[], db?: LedgerTx): Promise<Odd[]> {
  const settled = await settledOf(odd, db);
  return odd.filter(({ id }) => !settled.has(id));
}
