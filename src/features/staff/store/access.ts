import { createHash, randomBytes } from "node:crypto";
import { STAFF_SESSION_SECONDS } from "../../../lib/account-rules.ts";
import { systemClock, type Clock } from "../../../lib/clock.ts";
import { prisma, type PrismaClient } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { createRateLimiter, type RateLimitRule } from "../../../lib/server/rate-limit.ts";
import { whole } from "../../../lib/whole.ts";
import { appendRecord, type NewLine, type StaffJob } from "../../record/record.ts";
import { rolesOf, type Tick } from "../jobs.ts";
import type { CodeProblem } from "../rooms/asks.browser.ts";
import { open, seal } from "../seal.ts";
import { matches } from "../totp.ts";

// The door's rows: who is staff, their code app and their staff session.

type Tx = Prisma.TransactionClient;
type Key = Uint8Array<ArrayBuffer>;

const MINUTE = 60_000;
/** Set up is offered this long after a member signs in. */
const FRESH_MS = 10 * MINUTE;
const IDLE_MS = 30 * MINUTE;

/** Five wrong codes in 15 minutes lock the account's staff sign-in for 15 minutes from the fifth. */
const WRONG: RateLimitRule = { max: 5, windowMs: 15 * MINUTE };
const LOCK: RateLimitRule = { max: 1, windowMs: 15 * MINUTE };
const wrongKey = (userId: string) => `staff:code:${userId}`;
const lockKey = (userId: string) => `${wrongKey(userId)}:locked`;

const hashed = (token: string) => createHash("sha256").update(token).digest("hex");
/** What an unfinished secret is sealed to: the member session it was shown to, so no other one can see or confirm it. */
const unfinished = (userId: string, memberSessionId: string) => `${userId}:${memberSessionId}`;
const active = { endedAt: null, pausedAt: null };
/** A staff session that is still good at `at`. */
const live = (at: Date) =>
  ({
    endedAt: null,
    expiresAt: { gt: at },
    seenAt: { gt: new Date(at.getTime() - IDLE_MS) },
  }) satisfies Prisma.StaffSessionWhereInput;
const onStaff: Prisma.UserWhereInput = { OR: [{ staffMember: { isNot: null } }, { staffAssignments: { some: {} } }] };

/** The job an account with an earlier slice's roles gets at set-up. The first role it holds decides. */
const JOB_OF_ROLE = [
  ["owner", "owner"],
  ["head_curator", "lead"],
  ["curator", "checker"],
  ["moderator", "checker"],
  ["support", "help"],
  ["finance", "money"],
] as const;

/** Who a lost phone is told to. Nobody else can reset the Owner's code app. */
export type LostPhoneAsk = "lead" | "owner" | "self";
async function lostPhoneAsk(db: Tx, userId: string, job: StaffJob | null): Promise<LostPhoneAsk> {
  if (job === "owner") return "self";
  if (job === "lead") return "owner";
  return (await db.staffMember.count({ where: { ...active, job: "lead", userId: { not: userId } } }))
    ? "lead"
    : "owner";
}

const doorLine = (at: Date, action: string, actorId: string, job: StaffJob): NewLine => ({
  actor: "person",
  actorId,
  job,
  at,
  action,
  room: "sign_in",
});

/** Ends every staff session an account has. Call it after the change to its `StaffMember` row, in the same transaction. */
export async function endStaffSessions(tx: Tx, userId: string, clock: Clock = systemClock): Promise<void> {
  await tx.staffSession.updateMany({ where: { userId, endedAt: null }, data: { endedAt: new Date(clock.epochMs()) } });
}

/**
 * Deletes an account's code app, so it sets up again, and ends its staff sessions. Answers whether it had one. Their row on
 * staff is locked before both: a press with six numbers holds that, then its session, then the app. The app goes before the
 * sessions: a sign-in under way holds that row, so its new session is there to be ended.
 */
export async function resetCodeApp(tx: Tx, userId: string, clock: Clock = systemClock): Promise<boolean> {
  await tx.$queryRaw`SELECT job::text FROM "StaffMember" WHERE "userId" = ${userId} FOR UPDATE`;
  const { count } = await tx.staffCodeApp.deleteMany({ where: { userId } });
  await endStaffSessions(tx, userId, clock);
  await tx.rateLimit.deleteMany({ where: { key: { in: [wrongKey(userId), lockKey(userId)] } } });
  return count > 0;
}

/** Six numbers somebody typed, when they came in, and the key that opens the secret they are checked against. */
export type TypedCode = { typed: string; at: Date; key: Key };
/** Which 30 seconds the numbers are from, or null when they are wrong. It goes by when they came in, so a press that has to wait for its turn doesn't make good ones old. */
async function stepOf(app: Parameters<typeof open>[2], userId: string, { typed, at, key }: TypedCode) {
  const secret = await open(key, userId, app);
  return secret && (await matches(secret, typed, at.getTime(), null));
}
/** Whether the numbers are right, with nothing locked and nothing changed. A press asks before it waits for anyone, and `freshCode()` still has the last word. */
export async function isRight(userId: string, code: TypedCode, db: PrismaClient = prisma()): Promise<boolean> {
  const app = await db.staffCodeApp.findFirst({
    where: { userId, confirmedAt: { not: null } },
    select: { sealed: true, iv: true },
  });
  return !!app && (await stepOf(app, userId, code)) !== null;
}
const isLocked = async (on: PrismaClient, userId: string, clock: Clock) =>
  (await createRateLimiter(on, clock).count(lockKey(userId), LOCK)) > 0;

/**
 * Checks six numbers against the code app of someone on staff, and uses them up. The door asks this, and so does each press that
 * can let money leave, so five wrong ones in 15 minutes lock both. Null means they were right. After a wrong one the
 * count and its line are all there is to keep, so the caller writes nothing more and lets its transaction end as it is.
 * `missing` is someone with no code app. Their row on staff has to be locked already.
 */
export async function freshCode(
  tx: Tx,
  { userId, job }: Pick<Presser, "userId" | "job">,
  code: TypedCode,
  clock: Clock = systemClock,
): Promise<CodeProblem | "missing" | null> {
  // Two at once take turns, so the fifth wrong one is the only one that locks.
  await tx.$queryRaw`SELECT "userId" FROM "StaffCodeApp" WHERE "userId" = ${userId} FOR UPDATE`;
  const app = await tx.staffCodeApp.findFirst({
    where: { userId, confirmedAt: { not: null } },
    select: { sealed: true, iv: true },
  });
  if (!app) return "missing";
  if (await isLocked(tx as PrismaClient, userId, clock)) return "locked";
  const at = new Date(clock.epochMs()),
    line = (action: string) => appendRecord(tx, doorLine(at, action, userId, job));
  const step = await stepOf(app, userId, code);
  // The database claims the step, so one code never opens two sessions or lets money leave twice.
  const claimed =
    step === null
      ? 0
      : await tx.$executeRaw`
    UPDATE "StaffCodeApp" SET "lastStep" = ${BigInt(step)}
    WHERE "userId" = ${userId} AND ("lastStep" IS NULL OR "lastStep" < ${BigInt(step)})`;
  if (claimed === 1) {
    await tx.rateLimit.deleteMany({ where: { key: wrongKey(userId) } });
    return null;
  }
  const limiter = createRateLimiter(tx as PrismaClient, clock);
  await limiter.hit(wrongKey(userId), WRONG);
  if ((await limiter.count(wrongKey(userId), WRONG)) < WRONG.max) {
    await line("sign_in.wrong_code");
    return step === null ? "wrong" : "used";
  }
  await limiter.hit(lockKey(userId), LOCK);
  await line("sign_in.locked");
  return "locked";
}

/** Who pressed, as their request came in: the job, the ticks and the staff session their press relies on. */
export type Presser = { userId: string; sessionId: string; job: StaffJob; ticks: readonly Tick[] };

/**
 * Whether someone who pressed still has what the press relies on. Their request read it before the body came, and a body can
 * take its time. Call it in the press's own transaction, before that writes anything. The rows stay locked until the press is
 * kept, so taking someone off staff comes before the press and stops it, or waits and comes after.
 *
 * `about` is an account the press locks or changes the staff rows of. Both accounts are locked here first, in the order of
 * their ids, so two people who press on each other take turns. Everyone takes these rows in one order: accounts, `StaffMember`,
 * ticks, staff sessions, then the member session the staff session was made under, or the computer's key for a command typed there.
 * Signing out, or taking the computer off the account, ends both.
 */
export async function stillOnStaff(
  tx: Tx,
  { userId, sessionId, job, ticks }: Presser,
  about?: string,
): Promise<boolean> {
  if (about) await tx.$queryRaw`SELECT id FROM "User" WHERE id IN (${userId}, ${about}) ORDER BY id FOR NO KEY UPDATE`;
  await tx.$queryRaw`SELECT job::text FROM "StaffMember" WHERE "userId" = ${userId} FOR SHARE`;
  await tx.$queryRaw`SELECT room::text FROM "StaffTick" WHERE "userId" = ${userId} ORDER BY room FOR SHARE`;
  await tx.$queryRaw`SELECT id FROM "StaffSession" WHERE id = ${sessionId} FOR SHARE`;
  const at = new Date(systemClock.epochMs());
  const row = await tx.staffSession.findFirst({
    where: { id: sessionId, userId, ...live(at), user: { staffMember: { is: { ...active, job } } } },
    select: { memberSessionId: true, user: { select: { staffTicks: { select: { room: true } } } } },
  });
  if (!row) return false;
  const signedIn = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Session"
    WHERE id = ${row.memberSessionId} AND "userId" = ${userId} AND "expiresAt" > ${at} FOR KEY SHARE`;
  // A key with a role is in a table of its own, and never carries a job.
  const from = signedIn.length
    ? signedIn
    : await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "ComputerKey"
    WHERE id = ${row.memberSessionId} AND "userId" = ${userId} FOR KEY SHARE`;
  return from.length > 0 && ticks.every(tick => row.user.staffTicks.some(({ room }) => room === tick));
}

export function accessRows(clock: Clock = systemClock, db: PrismaClient = prisma()) {
  const now = () => new Date(clock.epochMs());

  async function startSession(tx: Tx, userId: string, memberSessionId: string, at: Date) {
    const token = randomBytes(32).toString("base64url");
    await tx.staffSession.create({
      data: {
        userId,
        memberSessionId,
        tokenHash: hashed(token),
        madeAt: at,
        seenAt: at,
        expiresAt: new Date(at.getTime() + STAFF_SESSION_SECONDS * 1000),
      },
    });
    return token;
  }

  return {
    /** The live staff session behind a cookie, for the member session it was made under. Only `use` keeps it from going idle. */
    async session(token: string, member: { userId: string; sessionId: string }, use: boolean) {
      const at = now();
      const mine = {
        tokenHash: hashed(token),
        userId: member.userId,
        memberSessionId: member.sessionId,
        ...live(at),
        user: { staffMember: { is: active } },
      } satisfies Prisma.StaffSessionWhereInput;
      const row = await db.staffSession.findFirst({
        where: mine,
        select: {
          id: true,
          user: {
            select: {
              staffMember: { select: { job: true, aloneAt: true } },
              staffTicks: { select: { room: true } },
            },
          },
        },
      });
      if (!whole(row, "user") || !row.user.staffMember) return null;
      const staff = row.user.staffMember;
      if (use) await db.staffSession.updateMany({ where: { ...mine, id: row.id }, data: { seenAt: at } });
      const seconds = await db.staffMember.count({
        where: { ...active, job: { in: ["owner", "lead"] }, userId: { not: member.userId } },
      });
      return {
        userId: member.userId,
        sessionId: row.id,
        job: staff.job,
        ticks: row.user.staffTicks.map(({ room }) => room),
        firstWeek: staff.aloneAt === null,
        solo: seconds === 0,
      };
    },

    /** On staff now or before, or holding a role from an earlier slice. */
    isStaffAccount: async (id: string) => (await db.user.count({ where: { id, ...onStaff } })) > 0,
    /** By the phone number or the proved email somebody signs in with. */
    hasStaffName: async (name: string) =>
      (await db.user.count({
        where: {
          ...(name.includes("@") ? { email: name, emailVerified: true } : { phoneNumber: name }),
          status: "active",
          ...onStaff,
        },
      })) > 0,
    nameOf: async (id: string) => {
      const user = await db.user.findUnique({
        where: { id },
        select: { phoneNumber: true, email: true, emailVerified: true },
      });
      return user && (user.phoneNumber ?? (user.emailVerified ? user.email : null));
    },

    /** Where a signed-in account stands at the door, or null when it is not staff. */
    async standing(userId: string, memberSessionId: string) {
      const user = await db.user.findFirst({
        where: { id: userId, ...onStaff },
        select: {
          staffMember: { select: { job: true, endedAt: true, pausedAt: true } },
          staffCodeApp: { select: { confirmedAt: true, lostAskedAt: true } },
          staffAssignments: { select: { role: true } },
          sessions: {
            where: { id: memberSessionId, createdAt: { gte: new Date(clock.epochMs() - FRESH_MS) } },
            select: { id: true },
          },
        },
      });
      if (!user) return null;
      const { staffMember, staffCodeApp, staffAssignments } = user;
      const job = staffMember?.job ?? jobOf(staffAssignments);
      return {
        job,
        member: !!staffMember,
        ended: !!staffMember?.endedAt,
        paused: !!staffMember?.pausedAt,
        fresh: user.sessions.length > 0,
        hasApp: !!staffCodeApp?.confirmedAt,
        asked: !!staffCodeApp?.lostAskedAt,
        locked: await isLocked(db, userId, clock),
        ask: await lostPhoneAsk(db, userId, job),
      };
    },

    /**
     * The secret of this member session's unfinished set-up, the same one in every tab. A set-up another session left
     * unfinished is replaced, so the secret that gets confirmed was only ever shown to the session that confirms it.
     */
    setUpSecret: (userId: string, memberSessionId: string, key: Key) =>
      db.$transaction(async tx => {
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
        const app = await tx.staffCodeApp.findUnique({
          where: { userId },
          select: { sealed: true, iv: true, confirmedAt: true },
        });
        if (app?.confirmedAt) return null;
        const label = unfinished(userId, memberSessionId),
          kept = app && (await open(key, label, app));
        if (kept) return kept;
        const secret = crypto.getRandomValues(new Uint8Array(20));
        const made = { ...(await seal(key, label, secret)), madeAt: now() };
        await tx.staffCodeApp.upsert({ where: { userId }, create: { userId, ...made }, update: made });
        return secret;
      }),

    /**
     * Keeps the code app when its first six numbers are right, puts the account on staff, and starts its session. `changed`
     * means another session opened set-up since this one saw its secret, which is gone.
     */
    finishSetUp: (userId: string, memberSessionId: string, typed: string, key: Key) =>
      db.$transaction(async tx => {
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
        const at = now();
        const rows = accessRows(clock, tx as PrismaClient);
        const door = await rows.standing(userId, memberSessionId);
        if (!door?.job || door.ended || door.paused || door.hasApp || !door.fresh)
          return { outcome: "refused" } as const;
        const app = await tx.staffCodeApp.findUnique({ where: { userId }, select: { sealed: true, iv: true } });
        const secret = app && (await open(key, unfinished(userId, memberSessionId), app));
        if (!secret) return { outcome: "changed" } as const;
        const step = await matches(secret, typed, at.getTime(), null);
        if (step === null) return { outcome: "wrong" } as const;
        const { count } = await tx.staffCodeApp.updateMany({
          where: { userId, confirmedAt: null },
          data: { ...(await seal(key, userId, secret)), confirmedAt: at, lastStep: BigInt(step) },
        });
        if (count !== 1) return { outcome: "refused" } as const;
        // Someone a Lead added has a row already, and works beside others until told otherwise. Someone who comes with a role
        // from before the portal has been working alone, and gains the roles their job was missing. None is taken away.
        if (!door.member) {
          await tx.staffMember.create({ data: { userId, job: door.job, addedAt: at, addedById: userId, aloneAt: at } });
          await tx.staffAssignment.createMany({
            data: rolesOf(door.job).map(role => ({ userId, role })),
            skipDuplicates: true,
          });
        }
        const token = await startSession(tx, userId, memberSessionId, at);
        await appendRecord(tx, doorLine(at, "sign_in.set_up", userId, door.job));
        return { outcome: "in", token } as const;
      }),

    /**
     * Checks six numbers and starts a session. The member's row is held, so a job that ends and a wrong code take turns. `action` is what
     * the record calls it: `sign_in.terminal` for one command typed on a computer.
     */
    signIn: (
      userId: string,
      memberSessionId: string,
      typed: string,
      key: Key,
      action: "sign_in" | "sign_in.terminal" = "sign_in",
    ) =>
      db.$transaction(async tx => {
        const [member] = await tx.$queryRaw<{ job: StaffJob }[]>`
        SELECT job::text AS job FROM "StaffMember"
        WHERE "userId" = ${userId} AND "endedAt" IS NULL AND "pausedAt" IS NULL FOR UPDATE`;
        const no = member
          ? await freshCode(tx, { userId, job: member.job }, { typed, at: now(), key }, clock)
          : "missing";
        if (!member || no === "missing") return { outcome: "refused" } as const;
        // Whoever is still outside isn't told that their numbers were right once.
        if (no) return { outcome: no === "locked" ? no : "wrong" } as const;
        const at = now();
        await tx.staffCodeApp.update({ where: { userId }, data: { lostAskedAt: null } });
        const token = await startSession(tx, userId, memberSessionId, at);
        await appendRecord(tx, doorLine(at, action, userId, member.job));
        return { outcome: "in", token } as const;
      }),

    /** Asks for the code app to be reset, once until it is. Answers who was asked, or null when there is nobody to ask. */
    askLostPhone: (userId: string) =>
      db.$transaction(async tx => {
        const member = await tx.staffMember.findFirst({ where: { userId, ...active }, select: { job: true } });
        const ask = member && (await lostPhoneAsk(tx, userId, member.job));
        if (!member || !ask || ask === "self") return null;
        const at = now();
        const { count } = await tx.staffCodeApp.updateMany({
          where: { userId, confirmedAt: { not: null }, lostAskedAt: null },
          data: { lostAskedAt: at },
        });
        if (count) await appendRecord(tx, doorLine(at, "sign_in.lost_phone", userId, member.job));
        return ask;
      }),

    /** Ends the session behind a token, with no line: it was one command's, and the record has that already. */
    async end(token: string) {
      await db.staffSession.updateMany({
        where: { tokenHash: hashed(token), endedAt: null },
        data: { endedAt: now() },
      });
    },

    signOut: (staff: { userId: string; sessionId: string; job: StaffJob }) =>
      db.$transaction(async tx => {
        const at = now();
        const { count } = await tx.staffSession.updateMany({
          where: { id: staff.sessionId, endedAt: null },
          data: { endedAt: at },
        });
        if (count) await appendRecord(tx, doorLine(at, "sign_in.sign_out", staff.userId, staff.job));
      }),

    /** The Owner's own reset, for a lost phone. It can reach nobody else's code app. */
    resetOwner: () =>
      db.$transaction(async tx => {
        const owner = await tx.staffMember.findFirst({
          where: { job: "owner", endedAt: null },
          select: { userId: true },
        });
        if (!owner || !(await resetCodeApp(tx, owner.userId, clock))) return false;
        await appendRecord(tx, {
          actor: "system",
          at: now(),
          action: "sign_in.reset",
          room: "sign_in",
          subjectKind: "account",
          subjectId: owner.userId,
        });
        return true;
      }),
  };
}

function jobOf(roles: { role: string }[]): StaffJob | null {
  return JOB_OF_ROLE.find(([role]) => roles.some(held => held.role === role))?.[1] ?? null;
}
