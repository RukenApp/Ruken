// Strikes, holds and bans.
import type { Clock } from "../../../lib/clock.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { appendRecord, type Press, tell } from "../../record/record.ts";
import {
  DAYS_OFF,
  daysAfter,
  fadesAfter,
  nextStep,
  saidReason,
  type Step,
  type StrikeReason,
  strikeState,
} from "../standing.ts";
import { dropHelperKeys, stopSends } from "./helpers.ts";
import { type AccountDatabase, bannedHashes, heldAt, running, waysIn } from "./rows.ts";

/** Why a strike, a suspension or a lift was refused. Nothing changed and nothing was written. */
export type StandingRefusal =
  /** No such account, or it was deleted. */
  | "missing"
  /** Its owner asked to delete it. */
  | "leaving"
  | "staff"
  | "gone"
  | "held"
  /** The next strike would close the account, which one person cannot do. */
  | "last"
  /** It is not as the person who pressed saw it. */
  | "changed";
/** `until` is when the person can come back, or null when nothing stops them. */
type Decided = StandingRefusal | { until: Date | null };
type StandingTx = Prisma.TransactionClient;
/** `still` answers whether who pressed still has the job their press relies on, and locks both accounts. It is asked first. */
type StandingPress = Press & { still: (tx: StandingTx) => Promise<boolean> };

/**
 * Locks the account, then says why it can't be decided about, if it can't. Adding someone to staff takes the same lock
 * first, so an account is never both on staff and suspended.
 */
async function lockStanding(tx: StandingTx, userId: string, now: Date) {
  // The lock `still` took. A stronger one could wait for a write of the person's own that waits for this press.
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR NO KEY UPDATE`;
  const user = await tx.user.findUnique({
    where: { id: userId },
    select: {
      status: true,
      staffMember: { select: { endedAt: true } },
      staffAssignments: { take: 1, select: { id: true } },
      holds: { ...running(now), select: { id: true, kind: true, until: true, madeById: true } },
    },
  });
  const holds = user?.holds ?? [],
    hold = holds[0] ?? null;
  const refusal =
    !user || user.status === "deleted"
      ? ("missing" as const)
      : user.status !== "active"
        ? ("leaving" as const)
        : // A role with no `StaffMember` row is someone who has not set up yet.
          (user.staffMember && !user.staffMember.endedAt) || user.staffAssignments.length
          ? ("staff" as const)
          : hold?.kind === "for_good"
            ? ("gone" as const)
            : null;
  return { refusal, hold, holds };
}

/**
 * Why an account can't be closed for good, or null when it can, and who made the suspensions that run. It locks the account.
 * One whose owner asked to delete it can be closed: their number would be free to join with again once it was gone.
 */
export async function closable(tx: StandingTx, userId: string, now: Date) {
  const { refusal, hold, holds } = await lockStanding(tx, userId, now);
  const no = hold?.kind === "for_good" ? ("gone" as const) : refusal === "leaving" ? null : refusal;
  return { refusal: no, heldBy: holds.map(({ madeById }) => madeById) };
}

/**
 * Closes an account for good, in the transaction of the yes that does it. That transaction takes `lockComputers` before it
 * locks any account, the order deleting one takes them in, so a computer that is collecting its key either has it already, and
 * loses it here, or finds the account held. `calledById` is who asked for it.
 */
export async function closeForGood(
  tx: StandingTx,
  userId: string,
  {
    reason,
    calledById,
    at,
    phoneKey,
  }: {
    reason: StrikeReason;
    calledById: string;
    at: Date;
    phoneKey: Uint8Array;
  },
): Promise<Awaited<ReturnType<typeof closable>>["refusal"]> {
  const { refusal } = await closable(tx, userId, at);
  if (refusal) return refusal;
  const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: waysIn });
  await tx.accountHold.create({ data: { userId, kind: "for_good", reason, fromAt: at, madeById: calledById } });
  await tx.bannedPhone.createMany({
    data: bannedHashes(user, phoneKey).map(phoneHash => ({ phoneHash, at })),
    skipDuplicates: true,
  });
  await tx.session.deleteMany({ where: { userId } });
  await tx.computerKey.deleteMany({ where: { userId } });
  await tx.computerSignIn.deleteMany({ where: { userId } });
  await dropHelperKeys(tx, userId);
  await stopSends(tx, { byId: userId });
  await tell(tx, { userId, kind: "hold", reason: saidReason(reason), at });
  return null;
}

/** Lifts one strike, so the next one isn't harder for it. Answers false when it was lifted by then. */
export const undoStrike = async (tx: StandingTx, id: string, { by, at }: { by: string; at: Date }) =>
  (await tx.accountStrike.updateMany({ where: { id, liftedAt: null }, data: { liftedAt: at, liftedById: by } })).count >
  0;

/**
 * Ends one suspension, or opens an account that was closed for good, in the transaction of the second look that says the
 * first call was wrong. The strike it came from goes too, so the next one isn't harder for it, and a number or address that was
 * banned can be used again. Any other suspension runs on. Answers false when this one had ended by then.
 */
export async function undoHold(
  tx: StandingTx,
  id: string,
  { by, at, phoneKey }: { by: string; at: Date; phoneKey: Uint8Array },
): Promise<boolean> {
  const hold = await tx.accountHold.findFirst({
    where: { id, ...heldAt(at) },
    select: { kind: true, strikeId: true, user: { select: waysIn } },
  });
  if (!hold) return false;
  const lifted = { liftedAt: at, liftedById: by };
  await tx.accountHold.update({ where: { id }, data: lifted });
  if (hold.strikeId) await undoStrike(tx, hold.strikeId, { by, at });
  if (hold.kind === "for_good") {
    // Two accounts can have the same inbox in two spellings, and so one ban. It stays while either is closed for good.
    const others = await tx.user.findMany({
      where: { emailVerified: true, holds: { some: { kind: "for_good", ...heldAt(at) } } },
      select: waysIn,
    });
    const kept = new Set(others.flatMap(user => bannedHashes(user, phoneKey)));
    await tx.bannedPhone.deleteMany({
      where: { phoneHash: { in: bannedHashes(hold.user, phoneKey).filter(hash => !kept.has(hash)) } },
    });
  }
  return true;
}

/** What staff decide about an account. Each press is one transaction with its record line and what the person is told. */
export function standingRows(db: AccountDatabase, clock: Clock) {
  const now = () => new Date(clock.epochMs());
  const line = (userId: string, { actorId, job, why, doneAlone }: Press, at: Date) =>
    ({
      actor: "person",
      actorId,
      job,
      why,
      doneAlone,
      at,
      room: "safety",
      subjectKind: "account",
      subjectId: userId,
    }) as const;

  return {
    /** Every strike and suspension of an account, newest first, and what its next strike does. */
    async of(userId: string) {
      const at = now();
      const [strikes, holds, onStaff] = await Promise.all([
        db.accountStrike.findMany({
          where: { userId },
          orderBy: [{ givenAt: "desc" }, { id: "desc" }],
          select: { id: true, reason: true, note: true, givenAt: true, fadesAt: true, liftedAt: true },
        }),
        db.accountHold.findMany({
          where: { userId },
          orderBy: [{ fromAt: "desc" }, { id: "desc" }],
          select: { id: true, reason: true, fromAt: true, until: true, liftedAt: true, madeById: true },
        }),
        db.user.count({
          where: { id: userId, OR: [{ staffMember: { is: { endedAt: null } } }, { staffAssignments: { some: {} } }] },
        }),
      ]);
      const ends = ({ until }: { until: Date | null }) => until?.getTime() ?? Infinity;
      const states = holds.map(({ id, reason, fromAt, until, liftedAt }) => ({
        id,
        reason,
        fromAt,
        until,
        state: liftedAt ? ("lifted" as const) : ends({ until }) <= at.getTime() ? ("ended" as const) : ("now" as const),
      }));
      const hold = states
        .filter(({ state }) => state === "now")
        .reduce<(typeof states)[number] | null>((last, one) => (last && ends(last) >= ends(one) ? last : one), null);
      return {
        next: nextStep(strikes, at),
        onStaff: onStaff > 0,
        holds: states,
        strikes: strikes.map(({ liftedAt, ...strike }) => ({
          ...strike,
          state: strikeState({ ...strike, liftedAt }, at),
        })),
        /** The one that ends last, as `longestHold` picks it. */
        hold,
        /** Who made each one that runs. */
        heldBy: holds.filter((_, n) => states[n]!.state === "now").map(({ madeById }) => madeById),
      };
    },

    /** How many strikes count against each of these accounts now. One with none isn't here. */
    async counting(ids: string[]): Promise<Map<string, number>> {
      const rows = await db.accountStrike.groupBy({
        by: ["userId"],
        where: { userId: { in: ids }, liftedAt: null, fadesAt: { gt: now() } },
        _count: true,
      });
      return new Map(rows.map(({ userId, _count }) => [userId, _count]));
    },

    /** Everyone's suspensions, newest first: every one that runs, up to 200, and the last 50 that ended or were lifted. */
    async everyone() {
      const at = now(),
        orderBy = [{ fromAt: "desc" as const }, { id: "desc" as const }];
      const select = {
        id: true,
        userId: true,
        reason: true,
        fromAt: true,
        until: true,
        liftedAt: true,
        madeById: true,
        liftedById: true,
        user: { select: { name: true } },
      } as const;
      const [on, over] = await Promise.all([
        db.accountHold.findMany({ where: heldAt(at), orderBy, take: 200, select }),
        db.accountHold.findMany({
          where: { OR: [{ liftedAt: { not: null } }, { until: { lte: at } }] },
          orderBy,
          take: 50,
          select,
        }),
      ]);
      return { on, over };
    },

    /**
     * Gives a strike and does what its step says. `id` is the press's own key, so the same press sent twice is one strike.
     * `step` is the one the person saw, and a strike given since then makes it another.
     */
    strike: (
      userId: string,
      press: StandingPress,
      input: { id: string; reason: StrikeReason; note: string | null; step: Step },
    ): Promise<Decided> =>
      db.$transaction(async tx => {
        if (!(await press.still(tx))) return "missing";
        const at = now(),
          { id, reason, note, step } = input;
        const { refusal, hold } = await lockStanding(tx, userId, at);
        const sent = await tx.accountStrike.findUnique({
          where: { id },
          select: { userId: true, reason: true, givenById: true, holds: { select: { id: true } } },
        });
        if (sent)
          return sent.userId === userId && sent.reason === reason && sent.givenById === press.actorId
            ? { until: sent.holds.length ? (hold?.until ?? null) : null }
            : "changed";
        if (refusal) return refusal;
        const next = nextStep(
          await tx.accountStrike.findMany({ where: { userId }, select: { fadesAt: true, liftedAt: true } }),
          at,
        );
        if (next !== step) return "changed";
        if (next === "forGood") return "last";
        const days = DAYS_OFF[next],
          until = days ? daysAfter(at, days) : null;
        await tx.accountStrike.create({
          data: { id, userId, reason, note, givenById: press.actorId, givenAt: at, fadesAt: fadesAfter(at) },
        });
        if (until)
          await tx.accountHold.create({
            data: { userId, kind: "days", reason, fromAt: at, until, strikeId: id, madeById: press.actorId },
          });
        await tell(tx, { userId, kind: until ? "hold" : "strike", reason: saidReason(reason), at });
        await appendRecord(tx, {
          ...line(userId, press, at),
          action: "account.strike",
          detail: { reason, step: next, days },
        });
        // One that was already running can end later than this one.
        return { until: until && hold?.until && hold.until > until ? hold.until : until };
      }),

    /**
     * Suspends an account for some days, with no strike. `id` is the press's own key. A suspension has nowhere of its own
     * for what staff said about it, so `note` is kept with the account's staff notes.
     */
    hold: (
      userId: string,
      press: StandingPress,
      input: { id: string; reason: StrikeReason; days: number; note: string | null },
    ): Promise<Decided> =>
      db.$transaction(async tx => {
        if (!(await press.still(tx))) return "missing";
        const at = now(),
          { id, reason, days, note } = input,
          until = daysAfter(at, days);
        const { refusal, hold } = await lockStanding(tx, userId, at);
        const sent = await tx.accountHold.findUnique({
          where: { id },
          select: { userId: true, reason: true, madeById: true, fromAt: true, until: true },
        });
        if (sent)
          return sent.userId === userId &&
            sent.reason === reason &&
            sent.madeById === press.actorId &&
            sent.until?.getTime() === daysAfter(sent.fromAt, days).getTime()
            ? { until: sent.until }
            : "changed";
        if (refusal) return refusal;
        if (hold) return "held";
        await tx.accountHold.create({
          data: { id, userId, kind: "days", reason, fromAt: at, until, madeById: press.actorId },
        });
        if (note)
          await tx.staffNote.create({
            data: { subjectKind: "account", subjectId: userId, words: note, byId: press.actorId, at },
          });
        await tell(tx, { userId, kind: "hold", reason: saidReason(reason), at });
        await appendRecord(tx, { ...line(userId, press, at), action: "account.hold", detail: { reason, days } });
        return { until };
      }),

    /**
     * Ends every suspension that is running, so the person is back at once. `holds` are the ones that were on the screen,
     * and one that was not there is never lifted unseen.
     */
    lift: (userId: string, press: StandingPress, input: { holds: readonly string[] }): Promise<Decided> =>
      db.$transaction(async tx => {
        if (!(await press.still(tx))) return "missing";
        const at = now(),
          { refusal, holds } = await lockStanding(tx, userId, at),
          seen = new Set(input.holds);
        const lifted = { liftedAt: at, liftedById: press.actorId };
        // The same press sent twice finds what it already did.
        if (
          !holds.length &&
          (await tx.accountHold.count({ where: { id: { in: [...seen] }, userId, liftedById: press.actorId } })) ===
            seen.size
        )
          return { until: null };
        if (refusal) return refusal;
        if (holds.length !== seen.size || !holds.every(({ id }) => seen.has(id))) return "changed";
        await tx.accountHold.updateMany({ where: { userId, ...heldAt(at) }, data: lifted });
        await tell(tx, { userId, kind: "hold_lifted", at });
        await appendRecord(tx, { ...line(userId, press, at), action: "account.lift" });
        return { until: null };
      }),
  };
}
