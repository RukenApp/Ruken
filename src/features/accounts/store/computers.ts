// The computers an account is linked to (computer-keys.ts).
import type { Clock } from "../../../lib/clock.ts";
import type { AnswerResult, ComputerDeps } from "../computer-keys.ts";
import { dropHelperKeys } from "./helpers.ts";
import { type AccountDatabase, heldAt, lockComputers, longestHold } from "./rows.ts";

/** The maker's computers: keys made, and Yes answers whose terminal has not collected its key yet. */
async function computersCounted(
  tx: Pick<AccountDatabase, "computerKey" | "computerSignIn">,
  userId: string,
  nowMs: number,
): Promise<number> {
  const [keys, coming] = await Promise.all([
    tx.computerKey.count({ where: { userId } }),
    tx.computerSignIn.count({ where: { userId, answer: "yes", expiresAt: { gt: new Date(nowMs) } } }),
  ]);
  return keys + coming;
}

export async function saveComputerAnswer(
  prisma: AccountDatabase,
  clock: Clock,
  id: string,
  input: { userId: string; yes: boolean },
  cap: number,
) {
  return prisma.$transaction(async (tx): Promise<AnswerResult> => {
    await lockComputers(tx, input.userId);
    const holds = { none: heldAt(new Date(clock.epochMs())) };
    if (!(await tx.user.count({ where: { id: input.userId, status: "active", holds } }))) return "wrong";
    if (input.yes && (await computersCounted(tx, input.userId, clock.epochMs())) >= cap) {
      return "too_many_computers";
    }
    // Only a code nobody has answered: two presses at once let one in.
    const answered = await tx.computerSignIn.updateMany({
      where: { id, answer: null, expiresAt: { gt: new Date(clock.epochMs()) } },
      data: { userId: input.userId, answer: input.yes ? "yes" : "no" },
    });
    if (answered.count === 0) return "answered";
    return input.yes ? "yes" : "no";
  });
}

export function computerRequest(db: AccountDatabase, code: string) {
  return db.computerSignIn.findUnique({ where: { code } });
}

export function dropComputerRequest(db: AccountDatabase, id: string) {
  return db.computerSignIn.deleteMany({ where: { id } });
}

export function saveComputerRequest(
  db: AccountDatabase,
  data: {
    code: string;
    name: string;
    deviceSecretHash: string;
    startedFrom: string;
    createdAt: Date;
    expiresAt: Date;
  },
) {
  return db.computerSignIn.create({ data });
}

export function exchangeComputerKey(
  db: AccountDatabase,
  id: string,
  userId: string,
  name: string,
  keyHash: string,
  clock: Clock,
  cap: number,
) {
  return db.$transaction(async tx => {
    await lockComputers(tx, userId);
    const now = new Date(clock.epochMs());
    if (await tx.accountHold.count({ where: { userId, ...heldAt(now) } })) return "gone";
    const taken = await tx.computerSignIn.deleteMany({ where: { id, userId, answer: "yes", expiresAt: { gt: now } } });
    if (!taken.count) return "gone";
    if ((await tx.computerKey.count({ where: { userId } })) >= cap) return "full";
    await tx.computerKey.create({ data: { userId, name, keyHash, createdAt: now, lastUsedAt: now } });
    return "saved";
  });
}

export function computerByHash(db: AccountDatabase, keyHash: string, now: Date) {
  return db.computerKey.findUnique({
    where: { keyHash },
    select: {
      id: true,
      userId: true,
      createdAt: true,
      lastUsedAt: true,
      user: { select: { status: true, holds: { ...longestHold(now), select: { id: true } } } },
    },
  });
}

export function touchComputer(db: AccountDatabase, id: string, before: Date, now: Date) {
  return db.computerKey.updateMany({ where: { id, lastUsedAt: { lt: before } }, data: { lastUsedAt: now } });
}

export function setComputerName(db: AccountDatabase, userId: string, id: string, name: string) {
  return db.computerKey.updateMany({ where: { id, userId }, data: { name } });
}

export function computersOf(deps: ComputerDeps, userId: string) {
  return deps.prisma.computerKey.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, createdAt: true, lastUsedAt: true },
  });
}

/** Removes one of the maker's own computers. It stops working on its next request. */
export async function removeComputer(deps: ComputerDeps, userId: string, id: string): Promise<boolean> {
  const done = await deps.prisma.computerKey.deleteMany({ where: { id, userId } });
  return done.count > 0;
}

/** Removes every computer of a maker: a changed or reset password. A deleted account does the same inside its own transaction. */
export async function removeAllComputers(prisma: Pick<AccountDatabase, "$transaction">, userId: string): Promise<void> {
  await prisma.$transaction(async tx => {
    await lockComputers(tx, userId);
    await tx.computerKey.deleteMany({ where: { userId } });
    // A Yes given before this is no way to collect a key after it.
    await tx.computerSignIn.deleteMany({ where: { userId } });
    await dropHelperKeys(tx, userId);
  });
}
