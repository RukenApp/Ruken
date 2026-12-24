import { createHash } from "node:crypto";
import { prisma } from "../../../lib/server/db.ts";
import type { JournalEntryKind, Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { addMonths, toMonth, type Month } from "../calendar.ts";

// The books. An entry is a set of lines that add up to zero: plus is what Ruken has or has spent, and minus is what it owes or
// has earned. The database holds each entry to that, keeps it for good, and takes none for a final month.

export type LedgerTx = Prisma.TransactionClient;

/** Every account there is. A month or an id is part of the name of some. */
type Account =
  | "coinflow:held" | "bank:disputed" | "platform:costs" | "platform:drawn" | "tax:owed" | "membership:later" | "payouts:sending"
  | "platform:revenue:extras" | "platform:revenue:premium"
  | `studios:${string}` | `pool:premium:${string}` | `maker:${string}:payable` | `held:${string}`;
/** What an entry's key begins with. A month that holds an entry with another one, which V1 may have left, never closes. */
export const ENTRY_KEYS = ["extra", "membership", "later", "refund", "dispute", "pool", "carry", "release", "hold", "payout", "fix"] as const;
export type LedgerLine = readonly [account: Account, cents: bigint];
export interface LedgerEntry {
  /** What happened, by its own id. It is posted once. */
  key: `${(typeof ENTRY_KEYS)[number]}:${string}`;
  period: Month;
  kind: JournalEntryKind;
  gameId?: string | null;
  lines: readonly LedgerLine[];
}

/** One key came with two different sets of lines. Nothing is posted, and a person has to look. */
export class LedgerClash extends Error {
  override readonly name = "LedgerClash";
}

/**
 * Everything that posts takes turns. It is the first lock of a transaction, but for a purge's `User` row. Whoever holds it locks no
 * `User` row and asks no provider.
 */
export const lockLedger = (tx: LedgerTx) => tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('money:ledger', 0))`;

/** One change to the books, with nobody else's in between. All of it is kept, or none. A long one, as a month going final, is waited for. */
export const inLedger = <T>(work: (tx: LedgerTx) => Promise<T>): Promise<T> => prisma().$transaction(async tx => {
  await lockLedger(tx);
  return work(tx);
}, { maxWait: 10_000, timeout: 60_000 });

/**
 * The month something posts into: its own while that is open, and the earliest open one after that. Months close in order, so every
 * month up to the last closed one is closed, also one with no row. Only under the ledger's lock.
 */
export async function openMonth(tx: LedgerTx, month: Month): Promise<Month> {
  const closed = await tx.ledgerPeriod.findFirst({ where: { state: { not: "open" } }, orderBy: { period: "desc" }, select: { period: true } });
  const period = closed && closed.period >= month ? addMonths(toMonth(closed.period), 1) : month;
  await tx.ledgerPeriod.createMany({ data: { period }, skipDuplicates: true });
  return period;
}

/**
 * Adds one entry. The same key with the same lines again changes nothing, and with others it throws. Lines of one account are added
 * together, and one of 0 is left out, so an entry that moves nothing isn't written. Only under the ledger's lock.
 */
export async function postEntry(tx: LedgerTx, { key, period, kind, gameId, lines }: LedgerEntry): Promise<"posted" | "already"> {
  const sums = new Map<Account, bigint>();
  for (const [account, cents] of lines) sums.set(account, (sums.get(account) ?? 0n) + cents);
  const moved = [...sums].filter(([, cents]) => cents).sort(([a], [b]) => a < b ? -1 : 1);
  if (moved.reduce((all, [, cents]) => all + cents, 0n)) throw new RangeError(`The lines of ${key} don't add up to zero`);
  const linesHash = createHash("sha256").update(moved.map(line => line.join(" ")).join("\n")).digest("hex");

  const kept = await tx.journalEntry.findUnique({ where: { idempotencyKey: key }, select: { linesHash: true } });
  if (kept && kept.linesHash !== linesHash) throw new LedgerClash(`${key} was posted with other lines`);
  if (kept || !moved.length) return "already";
  await tx.journalEntry.create({ data: {
    idempotencyKey: key, period, kind, gameId, linesHash,
    lines: { create: moved.map(([account, amount]) => ({ account, amount, makerUserId: /^maker:(.+):payable$/.exec(account)?.[1] })) },
  } });
  return "posted";
}
