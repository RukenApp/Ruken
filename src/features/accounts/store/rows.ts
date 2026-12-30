// What more than one of these files reads of an account: the ways in, what is on hold, and how long.
import { createHmac } from "node:crypto";
import { prisma, type PrismaClient } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { inboxOf, isEmail, namesOf, signsInWith } from "../email.ts";

export type AccountDatabase = PrismaClient;
export type AccountTx = Prisma.TransactionClient;
export const database = prisma;
/** The account that signs in with this number or address. A stand-in address, which nobody proved, finds nobody. */
export const signsInAs = (name: string) =>
  isEmail(name) ? { email: name, emailVerified: true } : { phoneNumber: name };

/** The suspensions running at `now`: not lifted, and for good or with an end still to come. */
export const heldAt = (now: Date) =>
  ({ liftedAt: null, OR: [{ until: null }, { until: { gt: now } }] }) satisfies Prisma.AccountHoldWhereInput;
/** Two can run at once. The first is the one that ends last, which is the one that counts: Postgres puts no end first. */
export const running = (now: Date) =>
  ({ where: heldAt(now), orderBy: { until: "desc" } }) satisfies Prisma.User$holdsArgs;
export const longestHold = (now: Date) => ({ ...running(now), take: 1 }) satisfies Prisma.User$holdsArgs;

/** A banned number or inbox as it is kept: a keyed hash of the whole of it, so a copy of the table names nobody. */
export const bannedHash = (name: string, key: Uint8Array) =>
  createHmac("sha256", key)
    .update(isEmail(name) ? inboxOf(name) : name)
    .digest("hex");
/** What a ban on this person keeps: a hash of each thing they sign in with. */
export const bannedHashes = (user: Parameters<typeof signsInWith>[0], key: Uint8Array) =>
  namesOf(signsInWith(user)).map(name => bannedHash(name, key));
export const waysIn = { phoneNumber: true, email: true, emailVerified: true } as const;

/**
 * One maker's computers are changed one at a time: answering Yes, collecting a key, removing every computer and
 * deleting the account all take this lock first, inside their transaction, and it lets go when the transaction ends.
 * Without it two of them could each look, find room or a live Yes, and both go on.
 */
export async function lockComputers(tx: Pick<AccountDatabase, "$executeRaw">, userId: string): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`computers:${userId}`}, 0))`;
}

/** Prisma's "unique constraint failed" error (P2002). */
export function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}
