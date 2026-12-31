import { createHash, randomBytes, randomUUID } from "node:crypto";
import { prisma, waitLonger } from "../../../lib/server/db.ts";
import type { JournalEntryKind, Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { addMonths, toMonth, type Month } from "../calendar.ts";

// The books. An entry is a set of lines that add up to zero: plus is what Ruken has or has spent, and minus is what it owes or
// has earned. The database holds each entry to that, keeps it for good, and takes none for a final month.

export type LedgerTx = Prisma.TransactionClient;

/** Every account there is. A month or an id is part of the name of some. */
type Account =
  | "coinflow:held"
  | "bank:disputed"
  | "platform:costs"
  | "platform:drawn"
  | "tax:owed"
  | "membership:later"
  | "payouts:sending"
  | "platform:revenue:extras"
  | "platform:revenue:premium"
  | `studios:${string}`
  | `pool:premium:${string}`
  | `maker:${string}:payable`
  | `held:${string}`;
/** What an entry's key begins with. A month that holds an entry with another one, which V1 may have left, never closes. */
export const ENTRY_KEYS = [
  "extra",
  "membership",
  "later",
  "refund",
  "dispute",
  "pool",
  "carry",
  "release",
  "creators",
  "hold",
  "payout",
  "fix",
] as const;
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

/** The same facts give the same hash, whatever order their keys come in: the database keeps those of a document in an order of its own. */
export const hashOf = (facts: unknown) =>
  createHash("sha256")
    .update(
      JSON.stringify(facts, (_, part: unknown) =>
        typeof part === "bigint"
          ? part.toString()
          : part instanceof Set
            ? [...part].sort()
            : part && typeof part === "object" && !Array.isArray(part)
              ? Object.fromEntries(Object.entries(part).sort(([a], [b]) => (a < b ? -1 : 1)))
              : part,
      ),
    )
    .digest("hex");

/**
 * Everything that posts takes turns. It is the first lock of a transaction, but for a purge's `User` row. Whoever holds it locks no
 * `User` row and asks no provider.
 */
export async function lockLedger(tx: LedgerTx) {
  // The database ends a query after 30 seconds, and waiting for the lock is one.
  await tx.$executeRaw`SELECT set_config('statement_timeout', ${String(LEDGER_MS)}, true)`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('money:ledger', 0))`;
}

/** How long one change to the books may take, its turn included. */
const LEDGER_MS = 60_000;

/** One change to the books, with nobody else's in between. All of it is kept, or none. A long one, as a month going final, is waited for. */
export function inLedger<T>(work: (tx: LedgerTx) => Promise<T>): Promise<T> {
  waitLonger(LEDGER_MS);
  return prisma().$transaction(
    async tx => {
      await lockLedger(tx);
      return work(tx);
    },
    { maxWait: 10_000, timeout: LEDGER_MS },
  );
}

/**
 * The month something posts into: its own while that is open, and the earliest open one after that. Months close in order, so every
 * month up to the last closed one is closed, also one with no row. It writes nothing, so a page may ask too.
 */
export async function monthFor(db: LedgerTx, month: Month): Promise<Month> {
  const closed = await db.ledgerPeriod.findFirst({
    where: { state: { not: "open" } },
    orderBy: { period: "desc" },
    select: { period: true },
  });
  return closed && closed.period >= month ? addMonths(toMonth(closed.period), 1) : month;
}
/** The same month, with its row made when it has none. Only under the ledger's lock. */
export async function openMonth(tx: LedgerTx, month: Month): Promise<Month> {
  const period = await monthFor(tx, month);
  await tx.ledgerPeriod.createMany({ data: { period }, skipDuplicates: true });
  return period;
}

/**
 * Adds entries, and answers how many were new. The same key with the same lines again changes nothing, and with others it throws. Lines
 * of one account are added together, and one of 0 is left out, so an entry that moves nothing isn't written. Only under the ledger's lock.
 *
 * All of them are one write, and their lines another, however many there are: a month that goes final has one for every studio, and
 * everyone else waits for the ledger meanwhile.
 */
export async function postEntries(tx: LedgerTx, entries: readonly LedgerEntry[]): Promise<number> {
  const asked = entries.map(({ lines, ...entry }) => {
    const sums = new Map<Account, bigint>();
    for (const [account, cents] of lines) sums.set(account, (sums.get(account) ?? 0n) + cents);
    const moved = [...sums].filter(([, cents]) => cents).sort(([a], [b]) => (a < b ? -1 : 1));
    if (moved.reduce((all, [, cents]) => all + cents, 0n))
      throw new RangeError(`The lines of ${entry.key} don't add up to zero`);
    return {
      ...entry,
      moved,
      linesHash: createHash("sha256")
        .update(moved.map(line => line.join(" ")).join("\n"))
        .digest("hex"),
    };
  });

  const rows = await tx.journalEntry.findMany({
    where: { idempotencyKey: { in: asked.map(({ key }) => key) } },
    select: { idempotencyKey: true, linesHash: true },
  });
  const kept = new Map(rows.map(({ idempotencyKey, linesHash }) => [idempotencyKey, linesHash]));
  for (const { key, linesHash } of asked)
    if (kept.has(key) && kept.get(key) !== linesHash) throw new LedgerClash(`${key} was posted with other lines`);
  // The ids are made here, so the lines can name their entries.
  const fresh = asked
    .filter(({ key, moved }) => !kept.has(key) && moved.length)
    .map(entry => ({ ...entry, id: randomUUID() }));
  if (!fresh.length) return 0;
  // One array per column keeps the query size constant. Amounts go as decimal strings, including beyond Number's exact range.
  const lines = fresh.flatMap(({ id, moved }) =>
    moved.map(([account, amount]) => ({
      id: "l" + randomBytes(12).toString("hex").slice(1),
      entryId: id,
      account,
      amount: String(amount),
      makerUserId: /^maker:(.+):payable$/.exec(account)?.[1] ?? null,
    })),
  );
  await tx.$executeRaw`
    INSERT INTO "JournalEntry" (id, "idempotencyKey", period, kind, "gameId", "linesHash")
    SELECT * FROM unnest(
      ${fresh.map(e => e.id)}::text[], ${fresh.map(e => e.key)}::text[], ${fresh.map(e => e.period)}::text[],
      ${fresh.map(e => e.kind)}::"JournalEntryKind"[], ${fresh.map(e => e.gameId ?? null)}::text[], ${fresh.map(e => e.linesHash)}::text[]
    )`;
  await tx.$executeRaw`
    INSERT INTO "JournalLine" (id, "entryId", account, amount, "makerUserId")
    SELECT * FROM unnest(
      ${lines.map(l => l.id)}::text[], ${lines.map(l => l.entryId)}::text[], ${lines.map(l => l.account)}::text[],
      ${lines.map(l => l.amount)}::bigint[], ${lines.map(l => l.makerUserId)}::text[]
    )`;
  return fresh.length;
}

/** Adds one entry, as `postEntries` does. */
export const postEntry = async (tx: LedgerTx, entry: LedgerEntry): Promise<"posted" | "already"> =>
  (await postEntries(tx, [entry])) ? "posted" : "already";
