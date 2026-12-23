import { systemClock, type Clock } from "../../lib/clock.ts";
import type { FileStore } from "../../lib/files/store.ts";
import { prisma } from "../../lib/server/db.ts";
import type { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import type { Decider } from "../actions/actions.ts";
import { appendRecord, type Press } from "../record/record.ts";
import { bringBack, quarantine } from "./move.ts";
import type { CaseRow, SafetyCase, SafetyFacts, SafetyKind } from "./ports.ts";

// The cases of what could harm a child (staff spec, section 5.5). Nothing here deletes one, and the database refuses to. What
// was copied about the person is cleared by a wrong call, and the database refuses that for any other case.

type Tx = Prisma.TransactionClient;
/** A move reads and writes a whole file inside its transaction. */
export const MOVING = { maxWait: 10_000, timeout: 60_000 };
const open = { reportedAt: null, notHarmAt: null };
const line = ({ actorId, job, doneAlone }: Press, at: Date, action: string, id: string) =>
  ({ actor: "person" as const, actorId, job, doneAlone, at, action, room: "child_safety", subjectKind: "child_safety", subjectId: id });

/** How many sign-ins a case copies, the newest first. */
const SIGN_INS = 50;
async function factsOf(tx: Tx, userId: string): Promise<SafetyFacts> {
  const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: {
    name: true, phoneNumber: true, paperEmail: true, adultOn: true, countryCode: true, regionCode: true, createdAt: true,
    makerPage: { select: { handle: true } },
    sessions: { orderBy: { updatedAt: "desc" }, take: SIGN_INS, select: { ipAddress: true, userAgent: true, createdAt: true, updatedAt: true } },
  } });
  return {
    name: user.name, handle: user.makerPage?.handle ?? null, phone: user.phoneNumber, paidWith: user.paperEmail,
    adultOn: user.adultOn?.toISOString().slice(0, 10) ?? null, country: user.countryCode, region: user.regionCode, joined: user.createdAt.toISOString(),
    // A sign-in is kept as "phone|IL, US": the kind of device and roughly where.
    signIns: user.sessions.map(({ ipAddress, userAgent, createdAt, updatedAt }) => ({
      ip: ipAddress, from: (userAgent ?? "").replace("|", ", "), at: createdAt.toISOString(), seen: updatedAt.toISOString() })),
  };
}

/** What a case still holds about the person: null once a wrong call cleared it. */
const copied = (facts: Prisma.JsonValue) => Object.keys(facts as SafetyFacts).length ? facts as SafetyFacts : null;

/** Writes the case, in the transaction that takes the thing out of every other press's reach. */
export async function openCase(tx: Tx, locked: {
  kind: SafetyKind; subjectId: string; key: string; sentAt: Date | null; why: string | null; aiCallId: string | null; wasUp: boolean; uploaderId: string;
  lockedAt: Date; lockedById: string;
}): Promise<string> {
  const lockedKey = `locked/${crypto.randomUUID().replaceAll("-", "")}.${locked.key.split(".").at(-1)}`;
  const { id } = await tx.childSafetyCase.create({ select: { id: true },
    data: { ...locked, lockedKey, facts: await factsOf(tx, locked.uploaderId) } });
  return id;
}

/** Whether the check with this id was ever locked. */
export const everLocked = async (subjectId: string, db: Tx) => await db.childSafetyCase.count({ where: { subjectId } }) > 0;

/** When each lock of the file at this key ended, as a wrong call. Null is one that stands. */
export const lockEnds = async (key: string, db: Tx = prisma()) =>
  (await db.childSafetyCase.findMany({ where: { key }, select: { notHarmAt: true } })).map(({ notHarmAt }) => notHarmAt);

/** What the newest case about the file at this key says of it from before that lock. Null when it was never locked. */
export const lastLock = (key: string, db: Tx) =>
  db.childSafetyCase.findFirst({ where: { key }, orderBy: { lockedAt: "desc" }, select: { wasUp: true, sentAt: true } });

/** Of these ids and keys, those a lock that stands is about: a thing, its file, or whoever put it up. */
export async function lockedAmong(names: string[], db: Tx = prisma()): Promise<Set<string>> {
  const any = { in: names }, rows = await db.childSafetyCase.findMany({ select: { subjectId: true, key: true, uploaderId: true },
    where: { notHarmAt: null, OR: [{ subjectId: any }, { key: any }, { uploaderId: any }] } });
  return new Set(rows.flatMap(({ subjectId, key, uploaderId }) => [subjectId, key, uploaderId]).filter(name => names.includes(name)));
}

export const uploaderOf = async (id: string, db: Tx) =>
  (await db.childSafetyCase.findUnique({ where: { id }, select: { uploaderId: true } }))?.uploaderId;

/** Holds a case until the transaction ends, so its file is moved by one press or job at a time. */
async function hold(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT id FROM "ChildSafetyCase" WHERE id = ${id} FOR UPDATE`;
  return tx.childSafetyCase.findUnique({ where: { id } });
}
/** Throws once the transaction has run out of time and no longer holds the case. */
const stillHeld = (tx: Tx) => async () => { await tx.$queryRaw`SELECT 1`; };

/**
 * Says that an open case's file is on the move, in a commit of its own, before it is copied back. Whatever then stops the
 * answer, the hourly job finds the case and takes the second copy away. False, and nothing written, for someone taken off staff.
 */
export const startReturn = (id: string, by: Decider, db = prisma()) => db.$transaction(async tx => {
  if (!await by.still(tx)) return false;
  await tx.childSafetyCase.updateMany({ where: { id, ...open, settledAt: { not: null } }, data: { settledAt: null } });
  return true;
});

/**
 * Answers that it isn't harm, while nothing is reported, and clears what was copied about the person in the same change.
 * With somewhere to put the file back, it is there, whole, before this answers. `settleCase` then takes the locked copy, which
 * is the only one when there was nowhere. `again` is a case that something settled since `startReturn`, which has to come
 * first once more.
 */
export async function closeCase(tx: Tx, id: string, files: FileStore, press: Press, at: Date, back: boolean) {
  const found = await hold(tx, id);
  if (!found || found.reportedAt || found.notHarmAt) return null;
  if (back && found.settledAt) return "again";
  if (back) await bringBack(files, found, stillHeld(tx));
  else if (!found.settledAt) await quarantine(files, found, stillHeld(tx));
  await tx.childSafetyCase.update({ where: { id }, data: { notHarmAt: at, notHarmById: press.actorId, settledAt: null, facts: {} } });
  await appendRecord(tx, { ...line(press, at, "child_safety.not_harm", id), detail: { back, cleared: true } });
  return found;
}

/**
 * Takes away the locked copy of a wrong call, and answers false when it must wait. The file was back at its old key, whole,
 * before the case could be closed. But a lock that lost its database while the store was deleting the old file can have that
 * delete land after the return, so the file is looked for first, and put back if the picture still waits or shows. A newer
 * lock that is still moving the same file comes first. It takes the check away as it opens its case, so the check is asked for
 * before the case: a lock that lands between the two is then seen.
 */
async function dropLocked(tx: Tx, { key, lockedKey }: { key: string; lockedKey: string }, files: FileStore) {
  if (!await files.head(key)) {
    const wanted = await tx.mediaCheck.count({ where: { key, state: { not: "refused" } } });
    if (await tx.childSafetyCase.count({ where: { key, notHarmAt: null, settledAt: null } })) return false;
    if (wanted && await files.head(lockedKey)) await bringBack(files, { key, lockedKey }, stillHeld(tx));
  }
  await stillHeld(tx)();
  await files.delete(lockedKey);
  return true;
}

/**
 * Finishes the move of a case's file, or takes the locked copy a wrong call left. A wrong call from before they cleared anything
 * is finished here too. Doing it again changes nothing.
 */
export const settleCase = (id: string, files: FileStore, clock: Clock = systemClock, db = prisma()) => db.$transaction(async tx => {
  const found = await hold(tx, id);
  if (!found || found.settledAt && !(found.notHarmAt && copied(found.facts))) return;
  if (!found.notHarmAt) await quarantine(files, found, stillHeld(tx));
  else if (!await dropLocked(tx, found, files)) return;
  await tx.childSafetyCase.update({ where: { id }, data: { settledAt: new Date(clock.epochMs()), ...found.notHarmAt && { facts: {} } } });
}, MOVING);

const rowOf = { id: true, kind: true, facts: true, lockedAt: true, reportedAt: true, notHarmAt: true } as const;
type Row = Prisma.ChildSafetyCaseGetPayload<{ select: typeof rowOf }>;
const shown = ({ id, kind, facts, lockedAt, reportedAt, notHarmAt }: Row): CaseRow => ({
  id, kind: kind as SafetyKind, name: copied(facts)?.name ?? null, lockedAt: lockedAt.toISOString(),
  reportedAt: reportedAt?.toISOString() ?? null, notHarmAt: notHarmAt?.toISOString() ?? null,
});

/** `off` is a press by someone taken off staff while it came in. It writes nothing. */
export function safetyRows(clock: Clock = systemClock, db = prisma()) {
  const at = () => new Date(clock.epochMs());
  return {
    /** Every case: those nobody answered first, the longest wait on top, then the newest. */
    async all() {
      const rows = await db.childSafetyCase.findMany({ orderBy: [{ lockedAt: "desc" }, { id: "desc" }], select: rowOf });
      const waits = rows.filter(row => !row.reportedAt && !row.notHarmAt).reverse();
      return [...waits, ...rows.filter(row => !waits.includes(row))].map(shown);
    },
    /** How many wait for a report, and since when. */
    async waiting() {
      const { _count: count, _min: { lockedAt } } = await db.childSafetyCase.aggregate({ where: open, _count: true, _min: { lockedAt: true } });
      return lockedAt && { count, since: lockedAt.toISOString() };
    },
    /** Those `settleCase` has something to do for. */
    unsettled: async () => (await db.$queryRaw<{ id: string }[]>`
      SELECT id FROM "ChildSafetyCase" WHERE "settledAt" IS NULL OR ("notHarmAt" IS NOT NULL AND facts <> '{}'::jsonb)`).map(({ id }) => id),
    /** Writes down that the case was opened, and only then reads it. */
    async open(id: string, press: Press): Promise<SafetyCase | null> {
      if (!await db.childSafetyCase.count({ where: { id } })) return null;
      await appendRecord(db, line(press, at(), "child_safety.open", id));
      const found = await db.childSafetyCase.findUniqueOrThrow({ where: { id } });
      const names = await db.user.findMany({ where: { id: { in: [found.lockedById, found.reportedById ?? found.lockedById] } }, select: { id: true, name: true } });
      const nameOf = (userId: string | null) => names.find(({ id }) => id === userId)?.name ?? null;
      return { ...shown(found), uploaderId: found.uploaderId, sentAt: found.sentAt?.toISOString() ?? null, wasUp: found.wasUp, facts: copied(found.facts),
        type: found.key.split(".").at(-1)!, moving: !found.settledAt, reportNumber: found.reportNumber,
        lockedBy: nameOf(found.lockedById), reportedBy: nameOf(found.reportedById) };
    },
    /** Writes down that the picture is about to be shown, and answers where it could be. `gone` once the case is a wrong call. */
    show: (id: string, by: Decider) => db.$transaction(async (tx): Promise<string[] | "gone" | "off"> => {
      if (!await by.still(tx)) return "off";
      const found = await tx.childSafetyCase.findUnique({ where: { id }, select: { key: true, lockedKey: true, settledAt: true, notHarmAt: true } });
      if (!found || found.notHarmAt) return "gone";
      await appendRecord(tx, line(by, at(), "child_safety.show", id));
      // The locked copy first: after a return that failed, the one at the old key can be a bad copy of it.
      return found.settledAt ? [found.lockedKey] : [found.lockedKey, found.key];
    }),
    /** Whether this case is about something this account sent, and was reported. A report is never taken back. */
    reported: async (id: string, uploaderId: string) => await db.childSafetyCase.count({ where: { id, uploaderId, reportedAt: { not: null } } }) > 0,
    /** Keeps the tip line's number, once. */
    report: (id: string, reportNumber: string, by: Decider) => db.$transaction(async (tx): Promise<"done" | "gone" | "off"> => {
      if (!await by.still(tx)) return "off";
      const reportedAt = at();
      const { count } = await tx.childSafetyCase.updateMany({ where: { id, ...open }, data: { reportNumber, reportedAt, reportedById: by.actorId } });
      if (!count) return "gone";
      await appendRecord(tx, line(by, reportedAt, "child_safety.report", id));
      return "done";
    }),
    limit: (userId: string) => createRateLimiter(db, clock).hit("api:staff:child-safety:" + userId, { max: 60, windowMs: 60_000 }),
  };
}
