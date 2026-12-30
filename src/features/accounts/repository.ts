import { createHmac } from "node:crypto";
import type { Viewer } from "./ports.ts";
import { sessionDetails } from "./session-label.ts";
import { hashNumber } from "./phone.ts";
import { inboxOf, isEmail, maskedEmail, namesOf, signsInWith, type SignsInWith } from "./email.ts";
import {
  isSignInPaused,
  SIGN_IN_FAILURE_LIMIT,
  SIGN_IN_KEPT_MS,
  SIGN_IN_PAUSE_MS,
  SIGN_IN_WINDOW_MS,
} from "./sign-in-guard.ts";
import type { ComputerDeps, AnswerResult } from "./computer-keys.ts";
import type { PendingSignUp } from "./pending-sign-up.ts";
import type { ParentPage, ParentChoice } from "./parent-asks.ts";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma, type PrismaClient } from "../../lib/server/db.ts";
import type { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { GamePart } from "../../lib/server/generated/prisma/enums.ts";
import { chicagoDayOf, systemClock, type Clock } from "../../lib/clock.ts";
import type { Looker } from "../../lib/server/looker.ts";
import {
  aboutAccount,
  appendRecord,
  everNamed,
  staysHid,
  takeFile,
  tell,
  wakeLooks,
  wantLabelLook,
  type Press,
} from "../record/record.ts";
import { ageBand, hasTurned, isAdultOn } from "./age.ts";
import type { AgeResult } from "./age-check.ts";
import { countryOf, minAgeIn, NO_MESSAGES } from "./countries.ts";
import { RESERVED_HANDLES, validHandle, suggestHandles } from "./handle.ts";
import { keptRole, roleOf, type Team, type TeamRole } from "./teams.ts";
import { MAX_HELPER_KEYS, mayGive, type HelperKeyRow, type Scope } from "./helper-keys.ts";
import { KEY_UNUSED_DAYS } from "../../lib/account-rules.ts";
import {
  DAYS_OFF,
  daysAfter,
  fadesAfter,
  nextStep,
  saidReason,
  strikeState,
  type Step,
  type StrikeReason,
} from "./standing.ts";

export type AccountDatabase = PrismaClient;
export type AccountTx = Prisma.TransactionClient;
export const database = prisma;
/** The account that signs in with this number or address. A stand-in address, which nobody proved, finds nobody. */
const signsInAs = (name: string) => (isEmail(name) ? { email: name, emailVerified: true } : { phoneNumber: name });
/**
 * better-auth's phone plugin looks people up by `phoneNumber`, and an address goes through it too (auth.ts). So a look for an
 * address there is turned into one for the account that proved it.
 */
export function authAdapter(db: AccountDatabase): ReturnType<typeof prismaAdapter> {
  const make = prismaAdapter(db, { provider: "postgresql" });
  return options => {
    const adapter = make(options);
    return {
      ...adapter,
      findOne: query => {
        const [only, ...others] = query.where;
        const name = query.model === "user" && only?.field === "phoneNumber" && !others.length ? only.value : null;
        return adapter.findOne(
          typeof name !== "string" || !isEmail(name)
            ? query
            : { ...query, where: Object.entries(signsInAs(name)).map(([field, value]) => ({ field, value })) },
        );
      },
    };
  };
}

/**
 * Whether money hangs on an account: they paid, they earned or are owed, a pay of theirs was listed or sent, they saved a way to be paid, or
 * they have a share in someone else's studio. Then a text alone never opens it to a number's new owner. The money feature is above this one
 * and loads it, so its rows are asked for here, and all at once: someone with none of them costs no more than before there were any.
 */
export async function hasMoney(db: AccountDatabase, userId: string) {
  const any = { some: {} };
  return (
    !!(await db.billingCustomer.findUnique({ where: { userId }, select: { id: true } })) ||
    (await db.user.count({
      where: {
        id: userId,
        OR: [
          { journalLines: any },
          { moneyIn: any },
          { studioLines: any },
          { moneyHoldParts: any },
          { payouts: any },
          { payoutWays: any },
          { splitShares: { some: { version: { studioUserId: { not: userId } } } } },
        ],
      },
    })) > 0
  );
}

/** The suspensions running at `now`: not lifted, and for good or with an end still to come. */
export const heldAt = (now: Date) =>
  ({ liftedAt: null, OR: [{ until: null }, { until: { gt: now } }] }) satisfies Prisma.AccountHoldWhereInput;
/** Two can run at once. The first is the one that ends last, which is the one that counts: Postgres puts no end first. */
const running = (now: Date) => ({ where: heldAt(now), orderBy: { until: "desc" } }) satisfies Prisma.User$holdsArgs;
const longestHold = (now: Date) => ({ ...running(now), take: 1 }) satisfies Prisma.User$holdsArgs;

/** The studios someone is on the team of that are up, the oldest first. Their names are read apart, by `named`: every signed-in page asks this, and few people are on a team. */
const teamRows = (now: Date) =>
  ({
    where: { studio: { user: { status: "active", holds: { none: heldAt(now) } } } },
    orderBy: [{ joinedAt: "asc" }, { studioId: "asc" }],
    select: { studioId: true, role: true, edits: true, working: true },
  }) satisfies Prisma.User$studiosArgs;
async function named(
  db: Pick<AccountDatabase, "user">,
  rows: Prisma.StudioMemberGetPayload<ReturnType<typeof teamRows>>[],
): Promise<Team[]> {
  if (!rows.length) return [];
  const studios = await db.user.findMany({
    where: { id: { in: rows.map(row => row.studioId) } },
    select: { id: true, name: true, makerPage: { select: { name: true, handle: true } } },
  });
  return rows.flatMap(({ studioId, role, edits, working }) => {
    const studio = studios.find(({ id }) => id === studioId);
    return studio
      ? [
          {
            id: studioId,
            name: studio.makerPage?.name ?? studio.name,
            handle: studio.makerPage?.handle ?? null,
            role: roleOf({ role, edits }),
            working,
          },
        ]
      : [];
  });
}
/** The same for someone whose session isn't read: the terminal's key names only them. */
export async function teamsOf(
  userId: string,
  clock: Clock,
  db: Pick<AccountDatabase, "studioMember" | "user"> = prisma(),
): Promise<Team[]> {
  const { where, ...rows } = teamRows(new Date(clock.epochMs()));
  return named(db, await db.studioMember.findMany({ ...rows, where: { userId, ...where } }));
}

/** Everyone these people are when nobody may judge their own case: each of them, and every studio whose team they are on, one on hold included. */
export async function selvesOfAll(
  userIds: readonly string[],
  db: Pick<AccountDatabase, "studioMember"> = prisma(),
): Promise<Map<string, readonly string[]>> {
  const teams = await db.studioMember.findMany({
    where: { userId: { in: [...userIds] } },
    select: { userId: true, studioId: true },
  });
  return new Map(
    userIds.map(id => [id, [id, ...teams.filter(({ userId }) => userId === id).map(({ studioId }) => studioId)]]),
  );
}
export const selvesOf = async (userId: string, db?: Pick<AccountDatabase, "studioMember">) =>
  (await selvesOfAll([userId], db)).get(userId)!;

/** Everyone who speaks for a maker: the maker, and whoever is on the team when it is a studio. */
export const voicesOf = async (makerUserId: string, db: Pick<AccountDatabase, "studioMember"> = prisma()) => [
  makerUserId,
  ...(await db.studioMember.findMany({ where: { studioId: makerUserId }, select: { userId: true } })).map(
    ({ userId }) => userId,
  ),
];

/** Someone who lives where nobody sends or gets a private message. */
export const livesQuiet = { countryCode: { in: [...NO_MESSAGES] } };
/** Whether somebody on this studio's team lives there, so nobody on it sends another a note. */
export const quietTeam = async (studioId: string) =>
  (await prisma().studioMember.count({ where: { studioId, user: livesQuiet } })) > 0;

/** A banned number or inbox as it is kept: a keyed hash of the whole of it, so a copy of the table names nobody. */
const bannedHash = (name: string, key: Uint8Array) =>
  createHmac("sha256", key)
    .update(isEmail(name) ? inboxOf(name) : name)
    .digest("hex");
/** What a ban on this person keeps: a hash of each thing they sign in with. */
const bannedHashes = (user: Parameters<typeof signsInWith>[0], key: Uint8Array) =>
  namesOf(signsInWith(user)).map(name => bannedHash(name, key));
const waysIn = { phoneNumber: true, email: true, emailVerified: true } as const;
/**
 * Whether nobody can join with this number or address, because an account has it or because it was banned. Nothing says which, so a ban
 * is never given away.
 */
export async function isTaken(db: AccountDatabase, name: string, key: Uint8Array) {
  // Always both, so that how long it takes says nothing either.
  const found = await Promise.all([
    db.user.count({ where: signsInAs(name) }),
    db.bannedPhone.count({ where: { phoneHash: bannedHash(name, key) } }),
  ]);
  return found.some(count => count > 0);
}

/** Still signs in with exactly these, so nothing saved over a change that came in between. */
const stillSignsInWith = ({ phoneNumber, email }: SignsInWith) => ({
  phoneNumber,
  ...(email === null ? { emailVerified: false } : { email, emailVerified: true }),
});

export function repository(db: AccountDatabase, clock: Clock) {
  return {
    async settings(id: string) {
      const user = await db.user.findUniqueOrThrow({
        where: { id },
        select: {
          name: true,
          ...waysIn,
          adultOn: true,
          feedPersonal: true,
          makerPage: { select: { handle: true } },
          parentAsks: { orderBy: { askedAt: "desc" }, take: 1, select: { answer: true } },
          _count: { select: { sessions: { where: { expiresAt: { gt: new Date(clock.epochMs()) } } } } },
        },
      });
      const { phoneNumber, email } = signsInWith(user);
      return {
        name: user.name,
        handle: user.makerPage?.handle ?? "",
        ending: phoneNumber?.slice(-4) ?? "",
        email: email === null ? "" : maskedEmail(email),
        count: user._count.sessions,
        teen: !isAdultOn(user.adultOn, clock),
        learning: user.feedPersonal,
        refused: user.parentAsks[0]?.answer === "no",
        maker: !!(await db.game.count({ where: { makerUserId: id, state: "live" } })),
      };
    },
    async available(userId: string, handle: string) {
      const free = async (candidate: string) =>
        !(await db.makerPage.count({ where: { handle: candidate, userId: { not: userId } } }));
      const open = RESERVED_HANDLES.has(handle)
        ? !!(await db.makerPage.count({ where: { handle, userId } }))
        : await free(handle);
      return open ? [] : suggestHandles(handle, free);
    },
    async sessions({ userId, sessionId }: Viewer) {
      const list = await db.session.findMany({
        where: { userId, expiresAt: { gt: new Date(clock.epochMs()) } },
        orderBy: { updatedAt: "desc" },
        select: { id: true, userAgent: true, updatedAt: true },
      });
      return list
        .map(row => ({
          id: row.id,
          current: row.id === sessionId,
          when: row.updatedAt,
          ...sessionDetails(row.userAgent),
        }))
        .sort((a, b) => Number(b.current) - Number(a.current));
    },
    revoke: ({ userId, sessionId }: Viewer, id?: string) =>
      db.session.deleteMany({
        where: { userId, id: { equals: id, not: sessionId } },
      }),
    /** Null for an account that isn't active any more. */
    credentials: (id: string) =>
      db.user.findUnique({
        where: { id, status: "active" },
        select: {
          ...waysIn,
          language: true,
          accounts: { where: { providerId: "credential" }, select: { password: true } },
        },
      }),
    /** Saves a new number or address, in place of the one of its kind they had, if they had one. */
    async replaceName(viewer: Viewer, old: SignsInWith, hash: string, next: string) {
      try {
        const now = new Date(clock.epochMs());
        return await db.$transaction(async tx => {
          // A ban holds this row until it has kept the number that is on it and ended the session asked for below.
          await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${viewer.userId} FOR UPDATE`;
          const { count } = await tx.user.updateMany({
            where: {
              id: viewer.userId,
              ...stillSignsInWith(old),
              status: "active",
              accounts: { some: { providerId: "credential", password: hash } },
              sessions: { some: { id: viewer.sessionId, expiresAt: { gt: now } } },
            },
            data: isEmail(next)
              ? { email: next, emailVerified: true }
              : { phoneNumber: next, phoneNumberVerified: true, phoneConfirmedAt: now },
          });
          const gone = isEmail(next) ? old.email : old.phoneNumber;
          if (count && gone !== null)
            await tx.countryWaitlist.deleteMany({ where: isEmail(gone) ? { email: gone } : { phoneNumber: gone } });
          return count > 0;
        });
      } catch (error) {
        if (isUniqueViolation(error)) return false;
        throw error;
      }
    },
    replacePassword({ userId, sessionId }: Viewer, names: SignsInWith, old: string, password: string) {
      return db.$transaction(async tx => {
        await lockComputers(tx, userId);
        const changed = await tx.account.updateMany({
          where: {
            userId,
            providerId: "credential",
            password: old,
            user: {
              status: "active",
              ...stillSignsInWith(names),
              sessions: { some: { id: sessionId, expiresAt: { gt: new Date(clock.epochMs()) } } },
            },
          },
          data: { password },
        });
        if (!changed.count) return false;
        await tx.session.deleteMany({ where: { userId, id: { not: sessionId } } });
        await tx.computerKey.deleteMany({ where: { userId } });
        await tx.computerSignIn.deleteMany({ where: { userId } });
        await dropHelperKeys(tx, userId);
        return true;
      });
    },
    async identity(sessionId: string, userId: string) {
      const now = new Date(clock.epochMs());
      const row = await db.session.findFirst({
        where: { id: sessionId, userId, expiresAt: { gt: now } },
        select: {
          user: {
            select: {
              status: true,
              name: true,
              adultOn: true,
              ageVerifiedAt: true,
              language: true,
              waitingSince: true,
              makerPage: { select: { handle: true } },
              staffAssignments: { take: 1, select: { id: true } },
              studios: teamRows(now),
              deletionRequests: {
                where: { cancelledAt: null, purgedAt: null, purgeAfter: { gt: now } },
                select: { purgeAfter: true },
              },
              premiumMembership: {
                select: { state: true, currentPeriodEnd: true, isBetaFree: true, pastDueSince: true },
              },
              holds: { ...longestHold(now), select: { reason: true, until: true } },
            },
          },
        },
      });
      const user = row?.user;
      if (!user) return null;
      if (user.status !== "active") {
        const wait = user.deletionRequests[0];
        return user.status === "pending_deletion" && wait
          ? { userId, sessionId, language: user.language, purgeAfter: wait.purgeAfter }
          : null;
      }
      const [hold] = user.holds;
      if (hold)
        return {
          userId,
          sessionId,
          language: user.language,
          held: { reason: saidReason(hold.reason), until: hold.until },
        };
      return {
        userId,
        sessionId,
        language: user.language,
        waiting: !!user.waitingSince,
        name: user.name,
        handle: user.makerPage?.handle ?? null,
        ageBand: ageBand(user.adultOn, clock),
        ageVerified: !!user.ageVerifiedAt,
        membership: user.premiumMembership,
        isStaff: user.staffAssignments.length > 0,
        teams: await named(db, user.studios),
      } as const;
    },

    /**
     * The person a computer acts for as a player, as their own session would have them. Never staff: a key on a computer doesn't prove who is
     * there, so nothing it asks for is done with a job at Ruken.
     */
    async playerOf(userId: string, keyId: string) {
      const user = await db.user.findFirst({
        where: { id: userId, status: "active" },
        select: {
          studios: teamRows(new Date(clock.epochMs())),
          name: true,
          adultOn: true,
          ageVerifiedAt: true,
          language: true,
          makerPage: { select: { handle: true } },
          premiumMembership: { select: { state: true, currentPeriodEnd: true, isBetaFree: true, pastDueSince: true } },
        },
      });
      return (
        user &&
        ({
          userId,
          sessionId: keyId,
          language: user.language,
          name: user.name,
          handle: user.makerPage?.handle ?? null,
          ageBand: ageBand(user.adultOn, clock),
          ageVerified: !!user.ageVerifiedAt,
          membership: user.premiumMembership,
          isStaff: false,
          teams: await named(db, user.studios),
        } as const)
      );
    },

    /** Keeps the language someone picked, also while they are suspended or leaving. `first` only where they never picked one. */
    async saveLanguage(id: string, language: string, first = false) {
      return (
        (
          await db.user.updateMany({
            where: { id, status: { not: "deleted" }, ...(first && { language: null }) },
            data: { language },
          })
        ).count === 1
      );
    },

    async learnerOf(id: string) {
      const user = await db.user.findUnique({
        where: { id, status: "active" },
        select: {
          adultOn: true,
          feedPersonal: true,
          parentAsks: { where: { answer: "yes", revokedAt: null }, take: 1, select: { id: true } },
        },
      });
      const adult = isAdultOn(user?.adultOn ?? null, clock);
      const learning =
        !user?.adultOn || (!adult && !user.parentAsks.length) ? "locked" : user.feedPersonal ? "on" : "off";
      return { adult, learning } as const;
    },

    // Only a verified reset clears this device's password attempts. Other limits and devices stay intact.
    clearPasswordAttempts: (numberHash: string, address: string) =>
      db.rateLimit.deleteMany({ where: { key: `api:auth:/sign-in/phone-number:${address}:${numberHash}` } }),
    isTaken: (name: string, key: Uint8Array) => isTaken(db, name, key),
    async whoIs(id: string) {
      const user = await db.user.findUniqueOrThrow({
        where: { id },
        select: {
          phoneNumber: true,
          makerPage: { select: { handle: true } },
        },
      });
      return { handle: user.makerPage?.handle ?? null, phoneEnding: user.phoneNumber?.slice(-4) ?? null };
    },

    /**
     * With a `looker`, a new name and a new address each wait for a look. The same ones again don't, so a name that is hidden stays so. So
     * does one that says the hidden words again: what stands in for them is kept.
     */
    async saveName(userId: string, typed: string, handle: string, looker?: Pick<Looker, "name">) {
      const wanted = typed.trim();
      if (!wanted || [...wanted].length > 40 || !validHandle(handle)) return { status: "invalid" } as const;
      const reserved = RESERVED_HANDLES.has(handle);
      try {
        await db.$transaction(async tx => {
          // The page before the account, the order `removeNewAccount` locks them in.
          const [before] = await tx.$queryRaw<
            { name: string; handle: string }[]
          >`SELECT name, handle FROM "MakerPage" WHERE "userId" = ${userId} FOR UPDATE`;
          const name = before && (await staysHid(tx, userId, "name", wanted)) ? before.name : wanted;
          // A reserved address is never written: only the page that already has it matches, and just its name changes.
          await (reserved
            ? tx.makerPage.update({ where: { userId, handle }, data: { name } })
            : tx.makerPage.upsert({
                where: { userId },
                update: { handle, name },
                create: { userId, name, handle, listed: true },
              }));
          const { waitingSince } = await tx.user.update({
            where: { id: userId, status: "active" },
            data: { name },
            select: { waitingSince: true },
          });
          // The page of someone on the wait list opens for others when they are let in.
          if (!before && waitingSince) await tx.makerPage.update({ where: { userId }, data: { listed: false } });
          const saved = { personId: userId, at: new Date(clock.epochMs()) };
          if (before?.name !== name) await wantLabelLook(tx, looker, { kind: "name", ...saved });
          if (before?.handle !== handle) await wantLabelLook(tx, looker, { kind: "handle", ...saved });
        });
        return { status: "saved" } as const;
      } catch (error) {
        if (!(error instanceof Error && "code" in error && error.code === (reserved ? "P2025" : "P2002"))) throw error;
        return {
          status: "taken",
          suggestions: await suggestHandles(
            handle,
            async candidate => !(await db.makerPage.count({ where: { handle: candidate } })),
          ),
        } as const;
      }
    },

    async savePlace(id: string, countryCode: string, regionCode: string | null, secret: string) {
      const country = countryOf(countryCode);
      if (
        !country ||
        (country.subdivisionKind ? !country.subdivisions?.some(r => r.code === regionCode) : regionCode !== null)
      )
        return "failed";
      // Someone too young for the new place keeps their account and the place they had, unless the account is so new that this
      // is its first place: that one goes, as it would never have been made. An unknown age is not refused: nobody can say
      // that person is too young.
      const person = await birthdayOf(db, id);
      // Removed by a press whose answer may never have come.
      if (!person) return "removed";
      const { adultOn } = person;
      if (adultOn && !hasTurned(minAgeIn(countryCode, regionCode), adultOn, clock))
        return (await removeNewAccount(db, id, secret)) ? "removed" : "too-young";
      const { count } = await db.$transaction(async tx => {
        const saved = await tx.user.updateMany({ where: { id, status: "active" }, data: { countryCode, regionCode } });
        // Nobody could say until now that they are old enough, so the look at their new name may have been skipped.
        if (saved.count && !person.countryCode) await wakeLooks(tx, id, new Date(clock.epochMs()));
        return saved;
      });
      return count ? "saved" : "failed";
    },

    async waitlist(countryCode: string, name: string) {
      if (isEmail(name)) {
        const data = { countryCode, email: name };
        await db.countryWaitlist.upsert({ where: { email_countryCode: data }, update: {}, create: data });
      } else {
        const data = { countryCode, phoneNumber: name };
        await db.countryWaitlist.upsert({ where: { phoneNumber_countryCode: data }, update: {}, create: data });
      }
    },

    async recordAttempt(userId: string, provider: string, providerSessionId: string) {
      await db.ageCheckAttempt.upsert({
        where: { providerSessionId },
        update: {},
        create: { userId, provider, providerSessionId, tier: "face", createdAt: new Date(clock.epochMs()) },
      });
    },

    async complete(result: AgeResult, owner?: string) {
      const now = new Date(clock.epochMs());
      return db.$transaction(async tx => {
        const row = await tx.ageCheckAttempt.findFirst({
          where: {
            providerSessionId: result.sessionId,
            provider: owner === undefined ? "didit" : "fake",
            userId: owner,
          },
          select: { id: true, userId: true, user: { select: { adultOn: true, status: true } } },
        });
        if (!row || row.user.status !== "active" || !isAdultOn(row.user.adultOn, clock)) return false;
        const { tier, outcome } = result;
        const changed = await tx.ageCheckAttempt.updateMany({
          where: {
            id: row.id,
            status: { in: tier === "id" || outcome !== "passed" ? ["pending", "borderline"] : ["pending"] },
          },
          data: { tier, status: outcome, completedAt: outcome === "borderline" ? null : now },
        });
        if (changed.count && outcome === "passed") {
          await tx.user.updateMany({
            where: { id: row.userId, status: "active", ageVerifiedAt: null },
            data: { ageVerifiedAt: now, ageCheckTier: tier },
          });
        }
        return true;
      });
    },
  };
}

/** The account that signs in with this number or address. */
export function accountBy(db: AccountDatabase, name: string) {
  return db.user.findFirst({
    where: signsInAs(name),
    select: { id: true, ...waysIn, paperEmail: true, language: true },
  });
}

export function recordBirthday(db: AccountDatabase, id: string, adultOn: Date) {
  return db.user.updateMany({ where: { id, adultOn: null }, data: { adultOn } });
}

export function birthdayOf(db: AccountDatabase, id: string) {
  return db.user.findUnique({ where: { id }, select: { adultOn: true, countryCode: true, regionCode: true } });
}

/**
 * The newest moment the person is known to have held the number: their latest session, or the last time a code proved
 * it. An account with neither is as old as the account itself. Someone who can also sign in with an email may have done
 * just that, long after the number went to a stranger, so none of their sessions count.
 */
export async function heldSince(db: AccountDatabase, user: { id: string }): Promise<Date> {
  const [session, row] = await Promise.all([
    db.session.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    }),
    db.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { phoneConfirmedAt: true, createdAt: true, emailVerified: true },
    }),
  ]);
  const known = [row.emailVerified ? null : session?.createdAt, row.phoneConfirmedAt].filter(
    (date): date is Date => date != null,
  );
  if (known.length === 0) return row.createdAt;
  return new Date(Math.max(...known.map(date => date.getTime())));
}

// The SignInGuard table behind the sign-in pause. Rows are keyed by the number's keyed hash
// (sign-in-guard.ts), so a number with no account is kept the same way as one with an account.
//
// How one password sign-in uses it (sign-in-pause-plugin.ts):
// 1. reserveSignInAttempt, before the password is checked: counts the guess and says whether it may
//    go ahead. Counting first, in one statement, is what keeps the limit at ten when many requests
//    for one number arrive at once (from many client addresses, so no per-IP limit stops them).
//    Counting afterwards would let every request already in flight be checked, and requests that
//    read the count at the same moment would overwrite each other's +1.
// 2. Then, by the answer: a right password calls clearSignInFailures; a wrong one calls
//    recordWrongPassword, which starts the pause when the limit is reached; anything else (a body
//    better-auth refused, a server error) calls releaseSignInAttempt, because it was not a guess.

/** What every function here needs. `secret` is BETTER_AUTH_SECRET, the key for the number hash. */
export interface SignInGuards {
  db: AccountDatabase;
  clock: Clock;
  secret: string;
}

/** Whether password sign-in is paused for this number at the clock's time. */
export async function isSignInPausedFor(guards: SignInGuards, number: string): Promise<boolean> {
  const row = await guards.db.signInGuard.findUnique({
    where: { numberHash: hashNumber(number, guards.secret) },
  });
  return isSignInPaused(row, new Date(guards.clock.epochMs()));
}

/**
 * Counts one guess for this number and says whether it may be checked. One SQL statement does the
 * whole step, so concurrent requests take turns on the row (Postgres applies `ON CONFLICT DO
 * UPDATE` to one row at a time) and no count is lost:
 * - no row yet: insert a count of 1 with the window starting now;
 * - paused: change nothing (the pause is not stretched);
 * - the window has ended (which a pause that has ended always has, since it was set inside its
 *   window): restart it at now with a count of 1 and no pause;
 * - otherwise: add one.
 * The guess may go ahead when the number is not paused and the new count is at most the limit.
 * Guesses past the limit are counted too; that changes nothing, because the window start stays put.
 */
export async function reserveSignInAttempt(guards: SignInGuards, number: string): Promise<{ allowed: boolean }> {
  const numberHash = hashNumber(number, guards.secret);
  const now = new Date(guards.clock.epochMs());
  const windowEndedBefore = new Date(now.getTime() - SIGN_IN_WINDOW_MS);
  const rows = await guards.db.$queryRaw<{ failures: number; pausedUntil: Date | null }[]>`
    INSERT INTO "SignInGuard" ("numberHash", failures, "windowStartedAt", "pausedUntil", "updatedAt")
    VALUES (${numberHash}, 1, ${now}, NULL, ${now})
    ON CONFLICT ("numberHash") DO UPDATE SET
      failures = CASE
        WHEN "SignInGuard"."pausedUntil" > ${now} THEN "SignInGuard".failures
        WHEN "SignInGuard"."windowStartedAt" <= ${windowEndedBefore} THEN 1
        ELSE "SignInGuard".failures + 1
      END,
      "windowStartedAt" = CASE
        WHEN "SignInGuard"."pausedUntil" > ${now} THEN "SignInGuard"."windowStartedAt"
        WHEN "SignInGuard"."windowStartedAt" <= ${windowEndedBefore} THEN ${now}
        ELSE "SignInGuard"."windowStartedAt"
      END,
      "pausedUntil" = CASE
        WHEN "SignInGuard"."pausedUntil" > ${now} THEN "SignInGuard"."pausedUntil"
        WHEN "SignInGuard"."windowStartedAt" <= ${windowEndedBefore} THEN NULL
        ELSE "SignInGuard"."pausedUntil"
      END,
      "updatedAt" = ${now}
    RETURNING failures, "pausedUntil"`;
  const row = rows[0];
  if (row === undefined) throw new Error("sign-in guard upsert returned no row");
  const paused = row.pausedUntil !== null && row.pausedUntil.getTime() > now.getTime();
  return { allowed: !paused && row.failures <= SIGN_IN_FAILURE_LIMIT };
}

/**
 * A reserved guess was a wrong password. When the count has reached the limit and no pause is set
 * yet, this starts the pause, and `pauseStarted` is true for exactly one caller (the update only
 * matches while `pausedUntil` is empty), so the notice mail goes out once.
 */
export async function recordWrongPassword(guards: SignInGuards, number: string): Promise<{ pauseStarted: boolean }> {
  const now = guards.clock.epochMs();
  const { count } = await guards.db.signInGuard.updateMany({
    where: {
      numberHash: hashNumber(number, guards.secret),
      pausedUntil: null,
      failures: { gte: SIGN_IN_FAILURE_LIMIT },
    },
    data: { pausedUntil: new Date(now + SIGN_IN_PAUSE_MS), updatedAt: new Date(now) },
  });
  return { pauseStarted: count > 0 };
}

/**
 * Gives back a reserved guess that was not a guess after all (better-auth refused the body, or the
 * request failed). The row's check needs a count of at least 1, so a count of 1 removes the row.
 * A paused row is left as it is. Each statement is atomic; the pair is not, which at worst leaves
 * one extra count.
 */
export async function releaseSignInAttempt(guards: SignInGuards, number: string): Promise<void> {
  const numberHash = hashNumber(number, guards.secret);
  const removed = await guards.db.signInGuard.deleteMany({
    where: { numberHash, pausedUntil: null, failures: 1 },
  });
  if (removed.count > 0) return;
  await guards.db.signInGuard.updateMany({
    where: { numberHash, pausedUntil: null, failures: { gt: 1 } },
    data: { failures: { decrement: 1 } },
  });
}

/** Forgets the guesses for this number and lifts any pause: after a correct password, and after a password reset. */
export async function clearSignInFailures(
  guards: { db: Pick<AccountDatabase, "signInGuard">; secret: string },
  number: string,
): Promise<void> {
  await guards.db.signInGuard.deleteMany({ where: { numberHash: hashNumber(number, guards.secret) } });
}

/**
 * Forgets every number whose last guess was a day ago or more. Its window and any pause, an hour each, ended long before, so
 * the next guess would have started a new count anyway. The delete looks at each row again under its lock, so a guess at the
 * same moment is never lost.
 */
export async function forgetOldSignInTries(
  db: AccountDatabase = database(),
  clock: Clock = systemClock,
): Promise<void> {
  await db.signInGuard.deleteMany({ where: { updatedAt: { lte: new Date(clock.epochMs() - SIGN_IN_KEPT_MS) } } });
}

/** A number that waits for one text, when Ruken opens in that country. */
export interface CountryWaiting {
  countryCode: string;
  phoneNumber: string;
}

/** Takes the one text a number was promised, so nothing else sends it. False when the number isn't waiting for it. */
export async function claimOpeningText(db: AccountDatabase, waiting: CountryWaiting, now: Date): Promise<boolean> {
  return (
    (await db.countryWaitlist.updateMany({ where: { ...waiting, notifiedAt: null }, data: { notifiedAt: now } }))
      .count === 1
  );
}

/** Puts back a text that surely didn't go. */
export async function returnOpeningText(db: AccountDatabase, waiting: CountryWaiting): Promise<void> {
  await db.countryWaitlist.updateMany({ where: waiting, data: { notifiedAt: null } });
}

export async function forgetWaiting(db: AccountDatabase, waiting: CountryWaiting): Promise<void> {
  await db.countryWaitlist.deleteMany({ where: waiting });
}

/** The shape of an invite link's token (Invite_token_check). */
export const INVITE_TOKEN = /^[\w-]{22}$/;

/** Whether someone can still join with this link. */
export async function inviteOpen(db: AccountDatabase, token: string): Promise<boolean> {
  if (!INVITE_TOKEN.test(token)) return false;
  const row = await db.invite.findUnique({ where: { token } });
  return !!row && !row.offAt && row.used < row.places;
}

/** Takes one of the link's places, or answers false. One statement, so two people never get the last one. */
async function takeInvite(db: Pick<AccountDatabase, "$executeRaw">, token: string): Promise<boolean> {
  return (
    INVITE_TOKEN.test(token) &&
    !!(await db.$executeRaw`UPDATE "Invite" SET "used" = "used" + 1 WHERE "token" = ${token} AND "offAt" IS NULL AND "used" < "places"`)
  );
}

/**
 * Lets someone in who waits, and lists their page, which nobody else could open until now. False when they don't wait. The page is
 * locked before the account, the order `saveName` locks them in.
 */
export async function stopWaiting(tx: Prisma.TransactionClient, userId: string): Promise<boolean> {
  await tx.$queryRaw`SELECT id FROM "MakerPage" WHERE "userId" = ${userId} FOR UPDATE`;
  const { count } = await tx.user.updateMany({
    where: { id: userId, status: "active", waitingSince: { not: null } },
    data: { waitingSince: null },
  });
  if (count) await tx.makerPage.updateMany({ where: { userId }, data: { listed: true } });
  return !!count;
}

/** Lets someone who waits in with a link they opened. False when they don't wait, or the link has no place left. */
export const joinWithInvite = (db: AccountDatabase, userId: string, token: string) =>
  db
    .$transaction(async tx => {
      const came = await stopWaiting(tx, userId);
      if (came && !(await takeInvite(tx, token))) throw new NoPlace();
      return came;
    })
    .catch((error: unknown) => {
      if (error instanceof NoPlace) return false;
      throw error;
    });
class NoPlace extends Error {}

/** Whether whoever signs in with this number or address waits to be let in. */
export const isWaiting = async (db: AccountDatabase, name: string) =>
  !!(await db.user.count({
    where: { ...(isEmail(name) ? { email: name } : { phoneNumber: name }), waitingSince: { not: null } },
  }));

export function storePending(
  db: AccountDatabase,
  numberHash: string,
  browserHash: string,
  expiresAt: Date,
  { passwordHash, adultOn }: PendingSignUp,
) {
  return db.pendingSignUp.upsert({
    where: { numberHash_browserHash: { numberHash, browserHash } },
    create: { numberHash, browserHash, passwordHash, adultOn, expiresAt },
    update: { passwordHash, adultOn, expiresAt },
  });
}

export function findPending(db: AccountDatabase, numberHash: string, browserHash: string) {
  return db.pendingSignUp.findUnique({ where: { numberHash_browserHash: { numberHash, browserHash } } });
}

export function dropPending(db: Pick<AccountDatabase, "pendingSignUp">, numberHash: string, browserHash?: string) {
  return db.pendingSignUp.deleteMany({ where: { numberHash, browserHash } });
}

/**
 * A code is kept by the number or address (and, for a password reset, by it and a suffix), a mail link by the person's id, so every
 * way is cleared. A sign-up kept for either goes too.
 */
async function forgetCodes(
  tx: Prisma.TransactionClient,
  person: { userId: string; email: string; phoneNumber: string | null },
  secret: string,
) {
  const { userId, email, phoneNumber } = person;
  const kept: Prisma.VerificationWhereInput[] = [{ value: email }, { value: userId }];
  // A stand-in address has none of these, and looking costs nothing.
  for (const name of namesOf({ phoneNumber, email })) {
    kept.push({ identifier: name }, { identifier: `${name}-request-password-reset` });
    await dropPending(tx, hashNumber(name, secret));
    await clearSignInFailures({ db: tx, secret }, name);
    await tx.countryWaitlist.deleteMany({ where: isEmail(name) ? { email: name } : { phoneNumber: name } });
  }
  await tx.verification.deleteMany({ where: { OR: kept } });
}

export async function saveCredential(
  db: AccountDatabase,
  input: PendingSignUp & { userId: string; invite?: string | null },
  numberHash: string,
  now: Date,
) {
  const { userId, passwordHash, adultOn, invite } = input;
  return await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    if (await tx.account.count({ where: { userId, providerId: "credential" } }))
      throw new Error("Account already exists");
    await tx.account.create({ data: { userId, providerId: "credential", accountId: userId, password: passwordHash } });
    await tx.user.updateMany({ where: { id: userId, adultOn: null }, data: { adultOn } });
    await tx.user.updateMany({ where: { id: userId, phoneNumber: { not: null } }, data: { phoneConfirmedAt: now } });
    await dropPending(tx, numberHash);
    // Last, so that a link used by many is held for as short as can be. A place taken here is free again if the account isn't kept.
    const waits = invite != null && !(await takeInvite(tx, invite));
    if (waits) await tx.user.update({ where: { id: userId }, data: { waitingSince: now } });
    return waits;
  });
}

export async function removeHalfMadeAccount(db: AccountDatabase, userId: string) {
  // A concurrent verification may have finished the same account. Never remove its credentials.
  await db.user.deleteMany({ where: { id: userId, accounts: { none: {} }, adultOn: null } });
}

/**
 * Removes an account that nobody has used yet: it was made in the last 24 hours, it never had a place saved, and it has nothing
 * but what sign-up made, which is its password, its age, its sessions and a page with a name and an address. What is kept by its
 * number goes too. Answers whether it is gone, by this or by a press at the same moment. Any other account is left whole.
 *
 * Almost every table that names a person refuses to let the account go while it holds a row, so the database answers for those,
 * and for one that is added later. The few that would go with the account, or don't say whose they are, are asked here. All of
 * it is under the locks of the page and the account: a write at the same moment is either seen, or finds no account.
 */
export async function removeNewAccount(db: AccountDatabase, userId: string, secret: string): Promise<boolean> {
  const none = { none: {} },
    about = { where: aboutAccount(userId) };
  try {
    const removed = await db.$transaction(async tx => {
      // The page first, as locking one of its pictures does.
      await tx.$queryRaw`SELECT id FROM "MakerPage" WHERE "userId" = ${userId} FOR UPDATE`;
      const [user] = await tx.$queryRaw<{ email: string; phoneNumber: string | null; isNew: boolean }[]>`
        SELECT email, "phoneNumber", "createdAt" > now() - interval '24 hours' AS "isNew" FROM "User" WHERE id = ${userId} FOR UPDATE`;
      if (!user) return "before";
      const unused =
        user.isNew &&
        (await tx.user.count({
          where: {
            id: userId,
            status: "active",
            countryCode: null,
            paperEmail: null,
            image: null,
            OR: [
              { makerPage: null },
              { makerPage: { oneLine: "", themeId: 0, photoKey: null, extra: null, links: none } },
            ],
            accounts: { every: { providerId: "credential" } },
            ageCheckAttempts: none,
            computerKeys: none,
            computerSignIns: none,
            helperKeys: none,
            helperSignIns: none,
            githubSendsSet: none,
            parentAsks: none,
            playerAchievements: none,
            gameMarks: none,
            feedTastes: none,
            feedTastesOfMe: none,
            goodPicksAsked: none,
            hiddenPlayerReviews: none,
            hiddenReviewAnswers: none,
            hiddenTalks: none,
            hiddenTalkReplies: none,
            hiddenHelpMessages: none,
            rukenChatsTaken: none,
            rukenChatsClosed: none,
            rukenChatAnswers: none,
          },
        }));
      if (
        !unused ||
        (await tx.childSafetyCase.count({ where: { uploaderId: userId } })) ||
        (await tx.staffNote.count(about)) ||
        (await tx.staffAsk.count(about)) ||
        (await everNamed(tx, userId))
      )
        return false;
      await forgetCodes(tx, { userId, ...user }, secret);
      await tx.makerPage.deleteMany({ where: { userId } });
      // The look that their name waits for goes with them. One that found possible harm to a child keeps the account, and so does a card.
      await tx.$executeRaw`DELETE FROM "AiLook" WHERE "personId" = ${userId} AND ("scores" -> 'harm') IS NULL`;
      await tx.user.delete({ where: { id: userId } });
      return "now";
    });
    // A count and nothing about whose it was.
    if (removed === "now") console.info("New accounts removed: 1");
    return !!removed;
  } catch (error) {
    // Prisma's error for a row that another still names.
    if (error instanceof Error && "code" in error && error.code === "P2003") return false;
    throw error;
  }
}

export async function deleteOldestExpired(deps: ComputerDeps, count: number): Promise<void> {
  const old = await deps.prisma.computerSignIn.findMany({
    where: { expiresAt: { lte: new Date(deps.clock.epochMs()) } },
    orderBy: { expiresAt: "asc" },
    take: count,
    select: { id: true },
  });
  if (old.length > 0) {
    await deps.prisma.computerSignIn.deleteMany({ where: { id: { in: old.map(row => row.id) } } });
  }
}

/**
 * One maker's computers are changed one at a time: answering Yes, collecting a key, removing every computer and
 * deleting the account all take this lock first, inside their transaction, and it lets go when the transaction ends.
 * Without it two of them could each look, find room or a live Yes, and both go on.
 */
export async function lockComputers(tx: Pick<AccountDatabase, "$executeRaw">, userId: string): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`computers:${userId}`}, 0))`;
}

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

/** A Yes that lets a computer in for one maker with a role. Only the first answer to a code counts, as for the other Yes. */
export function saveHelperAnswer(
  db: AccountDatabase,
  clock: Clock,
  id: string,
  { userId, makerId, role }: { userId: string; makerId: string; role: TeamRole },
) {
  return db.$transaction(async (tx): Promise<AnswerResult> => {
    await lockComputers(tx, userId);
    const now = new Date(clock.epochMs());
    if (!(await tx.user.count({ where: { id: userId, status: "active", holds: { none: heldAt(now) } } })))
      return "wrong";
    if (!mayGive(await roleFor(tx, clock, userId, makerId), role)) return "no_role";
    const coming = await tx.computerSignIn.count({ where: { helperOfId: userId, expiresAt: { gt: now } } });
    if (coming + (await tx.helperKey.count({ where: { userId } })) >= MAX_HELPER_KEYS) return "too_many_keys";
    const { count } = await tx.computerSignIn.updateMany({
      where: { id, answer: null, expiresAt: { gt: now } },
      data: { answer: "role", helperOfId: userId, makerId, ...keptRole(role) },
    });
    return count ? "yes" : "answered";
  });
}
/** Collects the key of such a Yes, once. */
export function exchangeHelperKey(
  db: AccountDatabase,
  clock: Clock,
  row: { id: string; name: string; helperOfId: string; makerId: string; role: "owner" | "numbers"; edits: boolean },
  keyHash: string,
) {
  return db.$transaction(async tx => {
    await lockComputers(tx, row.helperOfId);
    const { count } = await tx.computerSignIn.deleteMany({
      where: { id: row.id, helperOfId: row.helperOfId, answer: "role", expiresAt: { gt: new Date(clock.epochMs()) } },
    });
    return count
      ? saveHelperKey(tx, clock, {
          userId: row.helperOfId,
          makerId: row.makerId,
          role: roleOf(row),
          name: row.name,
          keyHash,
        })
      : ("gone" as const);
  });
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

// ---- Keys with a role (helper-keys.ts) -----------------------------------------------------------------------------

/** What someone is for a maker now, their own games included. Null when they can't act for it. */
export async function roleFor(
  db: Parameters<typeof teamsOf>[2],
  clock: Clock,
  userId: string,
  makerId: string,
): Promise<TeamRole | null> {
  return makerId === userId
    ? "owner"
    : ((await teamsOf(userId, clock, db)).find(({ id }) => id === makerId)?.role ?? null);
}

/** Keeps one key, inside the lock of its person's computers. The studio's row is held too, so nobody is taken off its team in between. */
export async function saveHelperKey(
  tx: AccountTx,
  clock: Clock,
  {
    userId,
    makerId,
    role,
    name,
    keyHash,
  }: { userId: string; makerId: string; role: TeamRole; name: string; keyHash: string },
): Promise<"saved" | "full" | "gone"> {
  const now = new Date(clock.epochMs());
  if (makerId !== userId) await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${makerId} FOR SHARE`;
  if (!(await tx.user.count({ where: { id: userId, status: "active", holds: { none: heldAt(now) } } }))) return "gone";
  if (!mayGive(await roleFor(tx, clock, userId, makerId), role)) return "gone";
  if ((await tx.helperKey.count({ where: { userId } })) >= MAX_HELPER_KEYS) return "full";
  await tx.helperKey.create({ data: { userId, makerId, name, keyHash, ...keptRole(role), createdAt: now } });
  return "saved";
}

const unusedSince = (clock: Clock) => clock.epochMs() - KEY_UNUSED_DAYS * 86_400_000;
/** Someone's own keys for one maker, the newest first. Nobody sees another's, an Owner included. */
export async function helperKeysOf(
  db: AccountDatabase,
  clock: Clock,
  userId: string,
  makerId: string,
): Promise<HelperKeyRow[]> {
  const rows = await db.helperKey.findMany({
    where: { userId, makerId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { id: true, name: true, role: true, edits: true, createdAt: true, lastUsedAt: true },
  });
  return rows.map(({ id, name, createdAt, lastUsedAt, ...role }) => ({
    id,
    name,
    createdAt,
    lastUsedAt,
    role: roleOf(role),
    stopped: +(lastUsedAt ?? createdAt) < unusedSince(clock),
  }));
}
export const removeHelperKey = async (db: AccountDatabase, userId: string, id: string) =>
  (await db.helperKey.deleteMany({ where: { id, userId } })).count > 0;

/** The key with this hash, when it works: its person is here and not on hold, and it was used in the last 90 days. */
export async function helperByHash(db: AccountDatabase, clock: Clock, keyHash: string) {
  const now = new Date(clock.epochMs());
  const row = await db.helperKey.findFirst({
    where: { keyHash, user: { status: "active", holds: { none: heldAt(now) } } },
    select: {
      id: true,
      userId: true,
      makerId: true,
      name: true,
      role: true,
      edits: true,
      createdAt: true,
      lastUsedAt: true,
    },
  });
  if (!row || +(row.lastUsedAt ?? row.createdAt) < unusedSince(clock)) return null;
  // Written at most once an hour, as for a computer.
  if (!row.lastUsedAt || +now - +row.lastUsedAt > 3_600_000)
    await db.helperKey.updateMany({ where: { id: row.id }, data: { lastUsedAt: now } });
  return {
    userId: row.userId,
    keyId: row.id,
    letInAt: row.createdAt,
    scope: { makerId: row.makerId, role: roleOf(row), name: row.name } satisfies Scope,
  };
}

/** All of someone's keys and the ones on their way, wherever their computers go too. */
export async function dropHelperKeys(
  tx: Pick<AccountTx, "helperKey" | "computerSignIn">,
  userId: string,
  makerId?: string,
) {
  await tx.helperKey.deleteMany({ where: { userId, makerId } });
  await tx.computerSignIn.deleteMany({ where: { helperOfId: userId, makerId } });
}

/** Turns off sending from GitHub for these makers, and forgets what was seen there. The setting goes first: whoever notes what they saw holds it. */
export async function stopSends(tx: Pick<AccountTx, "gitHubSend" | "gitHubSeen">, where: Prisma.GitHubSendWhereInput) {
  const makers = (await tx.gitHubSend.findMany({ where, select: { makerId: true } })).map(({ makerId }) => makerId);
  if (!makers.length) return;
  await tx.gitHubSend.deleteMany({ where: { AND: [where, { makerId: { in: makers } }] } });
  await tx.gitHubSeen.deleteMany({ where: { game: { makerUserId: { in: makers } } } });
}
/** A game moves to a studio: what was seen for whoever had it is forgotten, and only files from after the move are sent for the studio by themselves. */
export async function moveSends(
  tx: Pick<AccountTx, "gitHubSend" | "gitHubSeen">,
  gameId: string,
  studioId: string,
  at: Date,
) {
  await tx.gitHubSeen.deleteMany({ where: { gameId } });
  if (await tx.gitHubSend.count({ where: { makerId: studioId } }))
    await tx.gitHubSeen.create({ data: { gameId, commitSha: "", at, movedAt: at } });
}
/** News, or a change to it, that players don't have yet. */
export const NEWS_WAITS = {
  OR: [{ waiting: true }, { heldTitle: { not: null } }, { heldBody: { not: null } }, { heldPictureKey: { not: null } }],
};
/** The parts of a live game that hold something players don't have yet. Null for one that isn't live, where nothing is held apart. */
export async function heldParts(tx: Pick<AccountTx, "game">, gameId: string): Promise<GamePart[] | null> {
  const game = await tx.game.findUniqueOrThrow({
    where: { id: gameId },
    select: {
      state: true,
      heldAnswers: true,
      heldAgeRating: true,
      heldBannerKey: true,
      heldClips: { select: { shape: true } },
      heldPictures: { select: { id: true }, take: 1 },
      updates: { where: NEWS_WAITS, select: { id: true }, take: 1 },
    },
  });
  return game.state !== "live"
    ? null
    : [
        ...new Set([
          ...(Object.keys(game.heldAnswers ?? {}) as GamePart[]),
          ...(game.heldAgeRating ? ["age_rating" as const] : []),
          ...(game.heldBannerKey ? ["page_look" as const] : []),
          ...(game.heldPictures.length ? ["pictures" as const] : []),
          ...(game.updates.length ? ["updates" as const] : []),
          ...game.heldClips.map(({ shape }) =>
            shape === "wide" ? ("wide_video" as const) : ("upright_video" as const),
          ),
        ]),
      ];
}
/** A game moves to a studio: what waits in it is its maker's, so another Owner looks at it before they send it. Of one that isn't live, that is all of it, but
 *  for one that was only taken off: nothing in it is new. */
export async function moveEdits(tx: Pick<AccountTx, "game" | "gameEdit">, gameId: string, byId: string, at: Date) {
  if (await tx.game.count({ where: { id: gameId, state: "taken_off", livePullId: { not: null }, changedAt: null } }))
    return;
  const parts = (await heldParts(tx, gameId)) ?? Object.values(GamePart);
  await tx.gameEdit.createMany({ data: parts.map(part => ({ gameId, part, byId, at })), skipDuplicates: true });
}
/** Whether someone's say still sends new files for a maker: never once they are no Owner, and not now while either is on hold. */
export async function maySendFor(
  clock: Clock,
  userId: string,
  makerId: string,
  db: Pick<AccountDatabase, "user" | "studioMember"> = prisma(),
): Promise<"yes" | "later" | "never"> {
  if (userId !== makerId && !(await db.studioMember.count({ where: { studioId: makerId, userId, role: "owner" } })))
    return "never";
  const both = [...new Set([userId, makerId])];
  return (await db.user.count({
    where: { id: { in: both }, status: "active", holds: { none: heldAt(new Date(clock.epochMs())) } },
  })) === both.length
    ? "yes"
    : "later";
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

/** Prisma's "unique constraint failed" error (P2002). */
function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

/** The open request (at most one: a partial unique index), if any. */
function openRequest(db: Pick<AccountDatabase, "deletionRequest">, userId: string) {
  return db.deletionRequest.findFirst({
    where: { userId, cancelledAt: null, purgedAt: null },
    select: { purgeAfter: true },
  });
}

type PostTransaction = Pick<AccountDatabase, "$queryRaw" | "$executeRaw">;

// Lock in the same order for a wait, a return and a purge. Keep the ids across cascades. The person's own posts are here
// too: a purge deletes the reports they made and then their posts, and staff who decide on a post hold it and then close its
// reports. A reply is locked after its talk, everywhere. Staff hold the account before the post as well (`holdTold`).
async function lockPostsOf(tx: PostTransaction, userId: string) {
  const reviews = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM "PlayerReview" WHERE id IN (
      SELECT "reviewId" FROM "ReviewVote" WHERE "userId" = ${userId}
      UNION SELECT "reviewId" FROM "ReviewAnswer" WHERE "userId" = ${userId}
      UNION SELECT id FROM "PlayerReview" WHERE "userId" = ${userId}
    ) ORDER BY id FOR UPDATE`;
  const talks = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM "Talk" WHERE id IN (
      SELECT "talkId" FROM "TalkLike" WHERE "userId" = ${userId}
      UNION SELECT "talkId" FROM "TalkReply" WHERE "userId" = ${userId}
      UNION SELECT r."talkId" FROM "TalkLike" l JOIN "TalkReply" r ON r.id = l."replyId" WHERE l."userId" = ${userId}
      UNION SELECT id FROM "Talk" WHERE "userId" = ${userId}
    ) ORDER BY id FOR UPDATE`;
  const replies = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM "TalkReply" WHERE id IN (
      SELECT "replyId" FROM "TalkLike" WHERE "userId" = ${userId}
    ) ORDER BY id FOR UPDATE`;
  return { reviews: reviews.map(row => row.id), talks: talks.map(row => row.id), replies: replies.map(row => row.id) };
}

async function recountPostsOf(
  tx: PostTransaction,
  { reviews, talks, replies }: Awaited<ReturnType<typeof lockPostsOf>>,
) {
  if (reviews.length)
    await tx.$executeRaw`
    UPDATE "PlayerReview" r SET ("yesCount", "noCount") = (
      SELECT count(*) FILTER (WHERE v.helpful), count(*) FILTER (WHERE NOT v.helpful)
      FROM "ReviewVote" v JOIN "User" u ON u.id = v."userId"
      WHERE v."reviewId" = r.id AND u.status = 'active'
    ) WHERE r.id = ANY(${reviews})`;
  if (talks.length)
    await tx.$executeRaw`
    UPDATE "Talk" t SET "likeCount" = (
      SELECT count(*) FROM "TalkLike" l JOIN "User" u ON u.id = l."userId"
      WHERE l."talkId" = t.id AND u.status = 'active'
    ), ("replyCount", "lastReplyAt") = (
      SELECT count(*), max(r."madeAt") FROM "TalkReply" r
      JOIN "User" u ON u.id = r."userId"
      LEFT JOIN "TalkReply" p ON p.id = r."parentId"
      LEFT JOIN "User" writer ON writer.id = p."userId"
      WHERE r."talkId" = t.id AND u.status = 'active' AND r."hiddenAt" IS NULL
        AND (r."parentId" IS NULL OR (writer.status = 'active' AND p."hiddenAt" IS NULL))
    ) WHERE t.id = ANY(${talks})`;
  if (replies.length)
    await tx.$executeRaw`
    UPDATE "TalkReply" r SET "likeCount" = (
      SELECT count(*) FROM "TalkLike" l JOIN "User" u ON u.id = l."userId"
      WHERE l."replyId" = r.id AND u.status = 'active'
    ) WHERE r.id = ANY(${replies})`;
}

export async function beginDeletion(
  prisma: AccountDatabase,
  userId: string,
  keepSessionId: string | null,
  now: number,
  purgeAfter: Date,
) {
  try {
    return await prisma.$transaction(async tx => {
      await lockComputers(tx, userId);
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
      if (
        await tx.user.count({
          where: { id: userId, OR: [{ staffMember: { is: { endedAt: null } } }, { staffAssignments: { some: {} } }] },
        })
      )
        return "staff" as const;
      const open = await openRequest(tx, userId);
      if (open !== null) return { purgeAfter: open.purgeAfter };

      await tx.deletionRequest.create({ data: { userId, requestedAt: new Date(now), purgeAfter } });
      await tx.user.update({ where: { id: userId, status: "active" }, data: { status: "pending_deletion" } });
      await recountPostsOf(tx, await lockPostsOf(tx, userId));
      // Only the requesting session can still reach the undo action.
      await tx.session.deleteMany({
        where: { userId, ...(keepSessionId === null ? {} : { id: { not: keepSessionId } }) },
      });
      // And every computer's key: a key stops working with the sessions.
      await tx.computerKey.deleteMany({ where: { userId } });
      await tx.computerSignIn.deleteMany({ where: { userId } });
      await dropHelperKeys(tx, userId);
      await stopSends(tx, { byId: userId });
      return { purgeAfter };
    });
  } catch (error) {
    // Two requests at the same moment: the partial unique index lets one in. The other answers with the
    // request that won, as a second request after the first would.
    if (isUniqueViolation(error)) {
      const open = await openRequest(prisma, userId);
      if (open !== null) return { purgeAfter: open.purgeAfter };
    }
    throw error;
  }
}

/**
 * Closes a studio that nobody runs any more: its team is let go, and its account is deleted by the next hourly run, with no wait and no way
 * back. That run moves the games that are up to Ruken, so players keep them. Whoever calls this holds the studio's account.
 */
export async function closeStudio(tx: AccountTx, studioId: string, now: Date) {
  await tx.studioInvite.deleteMany({ where: { studioId } });
  await tx.studioMember.deleteMany({ where: { studioId } });
  // After its team, so nobody who is still changing a game leaves their name in it.
  await unsignAll(tx, studioId);
  if (
    !(await tx.user.updateMany({ where: { id: studioId, status: "active" }, data: { status: "pending_deletion" } }))
      .count
  )
    return;
  // It has to be asked for before it is due (SQL: "DeletionRequest" checks).
  await tx.deletionRequest.create({ data: { userId: studioId, requestedAt: new Date(+now - 1), purgeAfter: now } });
  await recountPostsOf(tx, await lockPostsOf(tx, studioId));
}

/** Nobody is left on a studio's team to say yes. What was changed stays in its games, with nobody's name on it. */
async function unsignAll(tx: AccountTx, studioId: string) {
  await tx.ownerAsk.deleteMany({ where: { game: { makerUserId: studioId } } });
  await tx.gameEdit.deleteMany({ where: { game: { makerUserId: studioId } } });
  await dropHistory(tx, studioId);
}
/** Its history, the keys for it and its sends from GitHub go with a maker: nobody is left to read or use them. */
async function dropHistory(tx: AccountTx, makerId: string) {
  await tx.gameChange.deleteMany({ where: { game: { makerUserId: makerId } } });
  await tx.helperKey.deleteMany({ where: { makerId } });
  await tx.computerSignIn.deleteMany({ where: { makerId } });
  await stopSends(tx, { OR: [{ makerId }, { byId: makerId }] });
}
/** Takes someone's name off what they changed in a studio's games, as they leave its team. What they changed, and asked an Owner about, stays. */
export async function unsign(tx: AccountTx, studioId: string, userId: string) {
  const game = { makerUserId: studioId };
  // The studio stands in for them, so that someone else changed it is still known.
  await tx.gameEdit.updateMany({ where: { game, byId: userId }, data: { byId: studioId } });
  await tx.ownerAsk.updateMany({ where: { game, byId: userId }, data: { byId: null } });
  await tx.ownerAsk.updateMany({ where: { game, backBy: userId }, data: { backBy: null } });
  await tx.gameChange.updateMany({ where: { game, byId: userId }, data: { byId: null, helper: null } });
  await tx.gameChange.updateMany({ where: { game, okById: userId }, data: { okById: null } });
  await dropHelperKeys(tx, userId, studioId);
  await stopSends(tx, { makerId: studioId, byId: userId });
}

/** Not on hold for good. An Owner on a hold that ends keeps their studio through it. */
export const notForGood = { holds: { none: { liftedAt: null, until: null } } } satisfies Prisma.UserWhereInput;
/** Who can be the Owner of a studio: a grown-up who is here and not on hold. */
export const mayOwn = (now: Date) =>
  ({
    status: "active",
    adultOn: { lte: new Date(chicagoDayOf(now.getTime())) },
    holds: { none: heldAt(now) },
  }) satisfies Prisma.UserWhereInput;

/**
 * Takes someone who is being deleted off every team. A studio they alone owned goes to whoever has been on its team the longest and may
 * own it. With nobody, it closes and its games go to Ruken. Another Owner who asked to be deleted counts until they are: they can still come
 * back, and when they don't, this runs for them.
 */
export async function leaveStudios(tx: AccountTx, userId: string, now: Date) {
  await tx.studioInvite.deleteMany({ where: { OR: [{ userId }, { byId: userId }] } });
  const theirs = await tx.studioMember.findMany({
    where: { userId },
    orderBy: { studioId: "asc" },
    select: { studioId: true },
  });
  for (const { studioId } of theirs) {
    // Every change to a team holds the studio's account first.
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${studioId} FOR NO KEY UPDATE`;
    const { count } = await tx.studioMember.deleteMany({ where: { studioId, userId } });
    await unsign(tx, studioId, userId);
    if (
      !count ||
      (await tx.studioMember.count({
        where: { studioId, role: "owner", user: { status: { in: ["active", "pending_deletion"] }, ...notForGood } },
      }))
    )
      continue;
    const next = await tx.studioMember.findFirst({
      where: { studioId, user: mayOwn(now) },
      orderBy: [{ joinedAt: "asc" }, { userId: "asc" }],
      select: { userId: true },
    });
    if (next)
      await tx.studioMember.update({
        where: { studioId_userId: { studioId, userId: next.userId } },
        data: { ...keptRole("owner"), handedAt: now },
      });
    else await closeStudio(tx, studioId, now);
  }
}

export function cancelDeletion(prisma: AccountDatabase, userId: string, now: Date) {
  return prisma.$transaction(async tx => {
    const cancelled = await tx.deletionRequest.updateMany({
      where: { userId, cancelledAt: null, purgedAt: null, purgeAfter: { gt: now } },
      data: { cancelledAt: now },
    });
    if (cancelled.count === 0) return false;
    await tx.user.update({ where: { id: userId }, data: { status: "active" } });
    await recountPostsOf(tx, await lockPostsOf(tx, userId));
    await wakeLooks(tx, userId, now);
    return true;
  });
}

export function dueDeletions(prisma: AccountDatabase, now: Date) {
  return prisma.deletionRequest.findMany({
    where: { cancelledAt: null, purgedAt: null, purgeAfter: { lte: now } },
    select: { id: true, userId: true, requestedAt: true },
  });
}

/**
 * Starts a due purge, and answers false when the request isn't open any more, as when a sign-in undid it just now. From here on
 * a sign-in is too late to undo it, even one that began while the wait still ran: the wait then counts as over from its first moment.
 */
export async function startPurge(tx: Prisma.TransactionClient, id: string, now: Date) {
  return (
    (await tx.$executeRaw`UPDATE "DeletionRequest" SET "purgeAfter" = "requestedAt" + interval '1 millisecond'
    WHERE id = ${id} AND "cancelledAt" IS NULL AND "purgedAt" IS NULL AND "purgeAfter" <= ${now}`) === 1
  );
}

/** How many copies of files this person's games ever had. No row of one is ever deleted. */
const copiesOf = (tx: Prisma.TransactionClient, makerUserId: string) =>
  tx.gamePull.count({ where: { game: { makerUserId } } });

function removedGames(makerUserId: string) {
  return { makerUserId, state: { not: "live" as const } };
}

// What becomes of the versions players pick from (`GameEdition`) when their game, or whoever made it, leaves Ruken.

export const notLive = { livePullId: null, liveName: null, liveLine: null, liveAge: null, liveMarks: [], liveAt: null };
export const noFiles = { newPullId: null, state: "draft" as const, sentAt: null };

/** The files of these games are gone, or are about to be: no version of them has any, and none waits for a check. */
export const emptyEditions = (tx: Pick<Prisma.TransactionClient, "gameEdition">, game: Prisma.GameWhereInput) =>
  tx.gameEdition.updateMany({ where: { game }, data: { ...notLive, ...noFiles } });
/** Nothing waits for a check in these games any more. Players keep what they have. */
export const unsendEditions = (tx: Pick<Prisma.TransactionClient, "gameEdition">, game: Prisma.GameWhereInput) =>
  tx.gameEdition.updateMany({ where: { game, state: { not: "draft" } }, data: { state: "draft", sentAt: null } });

/**
 * What stays of the versions of someone's games once they are gone: those players have, as they have them. What their maker still
 * worked on goes, and so does each version nobody ever had.
 */
export const settleEditions = (
  tx: Pick<Prisma.TransactionClient, "$executeRaw">,
  makerUserId: string,
  at: Date,
) => tx.$executeRaw`
  UPDATE "GameEdition" e SET "newPullId" = NULL, state = 'draft', "sentAt" = NULL, name = coalesce(e."liveName", e.name), line = coalesce(e."liveLine", e.line),
    "goneAt" = CASE WHEN e."livePullId" IS NULL THEN coalesce(e."goneAt", ${at}) END, code = CASE WHEN e."livePullId" IS NULL THEN e.id ELSE e.code END
  FROM "Game" g WHERE g.id = e."gameId" AND g."makerUserId" = ${makerUserId}`;

/**
 * Marks this person's games as leaving, under their locks and before any file is deleted, and answers the public id of each that is
 * off Ruken. One of those has no live files from now on, so taking back its take-down can't put it up again. Its clips and pictures are
 * out of it and of its store, so nobody can lock one as possible harm to a child while its folder is emptied. And nothing that waits for
 * staff, an extra, an achievement or a language included, can be let in, and nobody is left to go back to an older version. So of each live game's
 * files only those players have stay (`clearVersions`): `live` answers its id and public id.
 */
export async function leaveGames(tx: Prisma.TransactionClient, userId: string, now: Date) {
  // In the order a decision day takes them.
  await tx.$queryRaw`SELECT id FROM "Game" WHERE "makerUserId" = ${userId} ORDER BY id FOR UPDATE`;
  const removed = removedGames(userId);
  await tx.game.updateMany({ where: removed, data: { livePullId: null, bannerKey: null, heldBannerKey: null } });
  await tx.gameUpdate.updateMany({ where: { game: removed }, data: { pictureKey: null, heldPictureKey: null } });
  await tx.gameClip.deleteMany({ where: { game: removed } });
  await tx.gameHeldClip.deleteMany({ where: { game: removed } });
  await tx.gamePicture.deleteMany({ where: { game: removed } });
  await tx.gameHeldPicture.deleteMany({ where: { game: removed } });
  await tx.gameExtra.updateMany({ where: { game: removed }, data: { pictureKey: null } });
  await tx.extraDraft.updateMany({ where: { game: removed }, data: { pictureKey: null } });
  await tx.game.updateMany({
    where: { makerUserId: userId, pendingSince: { not: null } },
    data: { pendingSince: null },
  });
  const back = {
    where: { state: "waiting" as const, game: { makerUserId: userId } },
    data: { state: "draft" as const },
  };
  await tx.extraDraft.updateMany(back);
  await tx.achievementDraft.updateMany(back);
  await tx.languageDraft.updateMany(back);
  await emptyEditions(tx, removed);
  await unsendEditions(tx, { makerUserId: userId });
  await tx.gameVersion.updateMany({
    where: { game: { makerUserId: userId }, goneAt: null, pull: { liveFor: null, liveForEdition: null } },
    data: { goneAt: now },
  });
  const games = await tx.game.findMany({
    where: { makerUserId: userId },
    select: { id: true, state: true, publicId: true },
  });
  return {
    removed: games.filter(game => game.state !== "live").map(game => game.publicId),
    live: games.filter(game => game.state === "live"),
    copies: await copiesOf(tx, userId),
  };
}

const CUSTODIAN = "ruken-custodian";
/** Someone may be in the middle of a game on files that were replaced since they pressed Play. Their pass opens those for a day. */
const stillPlayed = (now: Date) => ({ some: { expiresAt: { gt: now } } }) satisfies Prisma.PlayPassListRelationFilter;
const LEFT_MS = 7 * 86_400_000;

/**
 * Hands `clear` the folders to keep of a leaving maker's game that stays up: the files players have, those of each version they can pick
 * included, and those someone still plays, which `leftVersions` finds later. The game is held until `clear` ends, so no other version becomes the one players have meanwhile, and Play
 * goes on working. A game that
 * came off Ruken since is left for `finishDeletion`, which sends it to the next run.
 */
export const clearVersions = (
  prisma: AccountDatabase,
  { id, publicId }: { id: string; publicId: string },
  now: Date,
  clear: (keep: ReadonlySet<string>) => Promise<void>,
) =>
  prisma.$transaction(
    async tx => {
      // A new pass names the game, so FOR UPDATE would make everyone who presses Play wait for the bucket.
      await tx.$queryRaw`SELECT id FROM "Game" WHERE id = ${id} FOR NO KEY UPDATE`;
      const game = await tx.game.findUniqueOrThrow({
        where: { id },
        select: {
          state: true,
          livePullId: true,
          pulls: {
            where: {
              OR: [
                { liveForEdition: { isNot: null } },
                { OR: [{ version: { isNot: null } }, { editionId: { not: null } }], playPasses: stillPlayed(now) },
              ],
            },
            select: { id: true },
          },
        },
      });
      if (game.state !== "live" || !game.livePullId) return;
      const others = game.pulls.map(pull => pull.id).filter(pull => pull !== game.livePullId);
      // `leftVersions` looks for a week from here. An earlier run may have marked them long ago, or not at all.
      await tx.gameVersion.updateMany({ where: { pullId: { in: others } }, data: { goneAt: now } });
      await clear(new Set([game.livePullId, ...others].map(pull => `files/${publicId}/${pull}/`)));
    },
    { maxWait: 10_000, timeout: 60_000 },
  );

/**
 * The folders of versions that went with their maker while someone still played them, now that nobody does. Each is answered for a week, so
 * a run that fails is made up for. Only a version marked as gone is, so none that an account left behind before that was kept here. The files
 * of one players pick from have no such mark: the last pass to play them says when somebody was done with them.
 */
export async function leftVersions(prisma: AccountDatabase, now: Date): Promise<string[]> {
  const pulls = await prisma.gamePull.findMany({
    where: {
      liveFor: null,
      liveForEdition: null,
      game: { makerUserId: CUSTODIAN },
      NOT: { playPasses: stillPlayed(now) },
      OR: [
        { version: { goneAt: { gte: new Date(+now - LEFT_MS) } } },
        { editionId: { not: null }, playPasses: { some: { expiresAt: { gte: new Date(+now - LEFT_MS) } } } },
      ],
    },
    select: { id: true, game: { select: { publicId: true } } },
  });
  return pulls.map(({ id, game }) => `files/${game.publicId}/${id}/`);
}

/**
 * Takes every extra of a maker who is leaving out of the store. One that waits for staff goes back to a draft, so nobody can let it in
 * afterwards. Buyers keep what they bought, and a payment that has begun may still land.
 */
export async function stopSelling(tx: Prisma.TransactionClient, makerUserId: string, offAt: Date) {
  await tx.$queryRaw`SELECT id FROM "Game" WHERE "makerUserId" = ${makerUserId} ORDER BY id FOR UPDATE`;
  const theirs = { game: { makerUserId } };
  await tx.extraDraft.updateMany({ where: { ...theirs, state: "waiting" }, data: { state: "draft" } });
  await tx.gameExtra.updateMany({ where: { ...theirs, offAt: null }, data: { offAt } });
}

const keyed = { select: { key: true } };
const pictured = {
  id: true,
  bannerKey: true,
  heldBannerKey: true,
  clips: keyed,
  heldClips: keyed,
  pictures: keyed,
  heldPictures: keyed,
  updates: { select: { waiting: true, pictureKey: true, heldPictureKey: true } },
  extras: { select: { pictureKey: true } },
} satisfies Prisma.GameSelect;
type Pictured = Prisma.GameGetPayload<{ select: typeof pictured }>;
type Keys = (string | null)[];
/** The files a game shows, and those that only wait on it. */
const shownOn = (game: Pictured): Keys => [
  game.bannerKey,
  ...[...game.clips, ...game.pictures].map(row => row.key),
  ...game.updates.map(update => (update.waiting ? null : update.pictureKey)),
  ...game.extras.map(extra => extra.pictureKey),
];
const waitingOn = (game: Pictured): Keys => [
  game.heldBannerKey,
  ...[...game.heldClips, ...game.heldPictures].map(row => row.key),
  ...game.updates.flatMap(update => [update.heldPictureKey, update.waiting ? update.pictureKey : null]),
];

/**
 * The files that only wait on this person's live games, and the pictures of those games' extra drafts, each with its game. None is up, on
 * another game or in a case of a locked file: a change to an extra that keeps its picture has the accepted one's key. A case that the Owner
 * closed as no harm keeps no file: what came back to waiting goes like all else that waits.
 */
async function heldFiles(prisma: AccountDatabase, makerUserId: string): Promise<{ key: string; gameId: string }[]> {
  const live = await prisma.game.findMany({ where: { makerUserId, state: "live" }, select: pictured });
  const ids = live.map(game => game.id);
  const drafts = await prisma.extraDraft.findMany({
    where: { gameId: { in: ids } },
    select: { gameId: true, pictureKey: true },
  });
  const waits = [
    ...live.flatMap(game => waitingOn(game).map(key => ({ key, gameId: game.id }))),
    ...drafts.map(({ pictureKey: key, gameId }) => ({ key, gameId })),
  ];
  const held = new Map(waits.flatMap(({ key, gameId }) => (key === null ? [] : [[key, gameId] as const])));
  if (!held.size) return [];
  const named = { in: [...held.keys()] },
    some = { some: { key: named } };
  const others = await prisma.game.findMany({
    select: pictured,
    where: {
      id: { notIn: ids },
      OR: [
        { bannerKey: named },
        { heldBannerKey: named },
        { clips: some },
        { heldClips: some },
        { pictures: some },
        { heldPictures: some },
        { updates: { some: { OR: [{ pictureKey: named }, { heldPictureKey: named }] } } },
        { extras: { some: { pictureKey: named } } },
      ],
    },
  });
  const otherDrafts = await prisma.extraDraft.findMany({
    where: { gameId: { notIn: ids }, pictureKey: named },
    select: { pictureKey: true },
  });
  const cases = await prisma.childSafetyCase.findMany({
    where: { notHarmAt: null, OR: [{ key: named }, { lockedKey: named }] },
    select: { key: true, lockedKey: true },
  });
  const used = new Set([
    ...live.flatMap(shownOn),
    ...others.flatMap(game => [...shownOn(game), ...waitingOn(game)]),
    ...otherDrafts.map(draft => draft.pictureKey),
    ...cases.flatMap(found => [found.key, found.lockedKey]),
  ]);
  return [...held].flatMap(([key, gameId]) => (used.has(key) ? [] : [{ key, gameId }]));
}
/**
 * Deletes a file that `heldFiles` found, unless it was locked since. Its game is held as a lock holds it, so none lands between the
 * question and the end of `remove`. The file leaves its game first, so a lock that waited finds it gone and opens no case about a file
 * that isn't there. When `remove` fails it is back in its game, and the next run finds it again.
 */
export const unlessLocked = (
  prisma: AccountDatabase,
  { key, gameId }: { key: string; gameId: string },
  remove: () => Promise<void>,
) =>
  prisma.$transaction(
    async tx => {
      await tx.$queryRaw`SELECT id FROM "Game" WHERE id = ${gameId} FOR UPDATE`;
      if (await tx.childSafetyCase.count({ where: { key, notHarmAt: null } })) return;
      await takeFile(tx, key, gameId);
      await remove();
    },
    { maxWait: 10_000, timeout: 30_000 },
  );

export async function accountFiles(prisma: AccountDatabase, userId: string) {
  const page = await prisma.makerPage.findUnique({
    where: { userId },
    select: { photoKey: true, extra: { select: { bannerKey: true } } },
  });
  // A link's key is the link's id and names no object, so only pictures and banners are asked for.
  const checks = await prisma.mediaCheck.findMany({
    where: { ownerId: userId, kind: { in: ["photo", "banner"] } },
    select: { key: true },
  });
  return {
    checkedKeys: checks.map(check => check.key),
    photoKey: page?.photoKey,
    bannerKey: page?.extra?.bannerKey,
    held: await heldFiles(prisma, userId),
  };
}

/** Someone's money moved after the purge first asked about it. */
class MoneyMoved extends Error {}
/** Undoes a purge: something they wrote could be harm to a child, and the Owner has no case about it yet. */
class HarmWaits extends Error {}

/**
 * Finishes one deletion. Answers false when another run claimed it first, or if `closeMoney` says they have to wait for money after all, and "waits" on
 * `HarmWaits`: the hourly job opens that case, and the next run goes on. Neither keeps anything. Someone who waits for both answers false.
 * `cleared` is the removed games `leaveGames` answered, whose files are gone. It throws, and keeps nothing, if another game is off Ruken by
 * now, or more copies of files have landed than the `copies` there were then.
 */
export function finishDeletion(
  prisma: AccountDatabase,
  id: string,
  userId: string,
  now: Date,
  secret: string,
  cleared: readonly string[],
  closeMoney: (tx: AccountTx, userId: string) => Promise<boolean>,
  copies?: number,
): Promise<boolean | "waits"> {
  const removed = removedGames(userId);
  return prisma
    .$transaction(
      async tx => {
        const claimed = await tx.deletionRequest.updateMany({
          where: { id, userId, cancelledAt: null, purgedAt: null, purgeAfter: { lte: now } },
          data: { purgedAt: now },
        });
        if (claimed.count === 0) return false;
        // A ban locks the account and then ends its sessions, which this ends too. So the account comes first here as well.
        // It has to stay FOR NO KEY UPDATE. An ask for shares holds the ledger, and a last yes holds the ask, while each adds a row that names
        // this person. FOR UPDATE would make that row wait for this purge, while the purge waits for the ledger or the ask: a deadlock.
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR NO KEY UPDATE`;
        // Whoever posts money holds the ledger and then names people and games. So its lock comes before every other here but the account's.
        // This also has to come before the account's email and phone change. They are unique, so changing them locks the row as FOR UPDATE does.
        if (!(await closeMoney(tx, userId))) throw new MoneyMoved();
        await leaveStudios(tx, userId, now);
        // Every change to a page's pictures and links locks the page before its checks. Keep that order here.
        await tx.$queryRaw`SELECT id FROM "MakerPage" WHERE "userId" = ${userId} FOR UPDATE`;

        const { email, phoneNumber } = await tx.user.findUniqueOrThrow({
          where: { id: userId },
          select: { email: true, phoneNumber: true },
        });
        const posts = await lockPostsOf(tx, userId);
        // Staff decide about a game with its row locked, and then answer its maker's ask and take its held clips. Keep that order here.
        // The last write below changes the account's unique columns, which waits for every row being added that names the person. So
        // whoever adds a row that names a game and its maker, as a sale does, locks the game first too.
        await tx.$queryRaw`SELECT id FROM "Game" WHERE "makerUserId" = ${userId} ORDER BY id FOR UPDATE`;
        // A studio that staff closed for good still has its team. Whoever changes its game holds the game and then their place on it.
        await tx.studioInvite.deleteMany({ where: { studioId: userId } });
        await tx.studioMember.deleteMany({ where: { studioId: userId } });
        await unsignAll(tx, userId);
        await tx.studio.deleteMany({ where: { userId } });
        // Staff can take a live game down after the games were marked, and then its files are still there. The next run deletes them.
        const off = await tx.game.findMany({ where: removed, select: { publicId: true } });
        if (off.some(({ publicId }) => !cleared.includes(publicId)))
          throw new Error("A game came off Ruken during its maker's purge");
        // A copy that was under way can land after the game's folder was emptied. The next run deletes it.
        if (copies !== undefined && (await copiesOf(tx, userId)) !== copies)
          throw new Error("New files came during their maker's purge");
        // What staff decided about the person, and their own time on staff. A hold names its strike, so it goes first.
        // BannedPhone, StaffRecord, AiCall, StaffNote, StaffAsk and StaffLookOver stay: they hold opaque ids at most, and
        // the ban and the record must outlive the account.
        await tx.moderationNotice.deleteMany({ where: { userId } });
        await tx.appeal.deleteMany({ where: { userId, subjectKind: { not: "fan_clip" } } });
        await tx.appeal.updateMany({ where: { userId, subjectKind: "fan_clip" }, data: { words: "" } });
        await tx.mediaCheck.deleteMany({ where: { ownerId: userId } });
        // Fan looks keep their answer for the case and expire in tidy(). An unhandled harm answer still stops deletion.
        await tx.$executeRaw`DELETE FROM "AiLook" WHERE "personId" = ${userId} AND kind <> 'fan_clip' AND ("scores" -> 'harm') IS NULL`;
        const harm = await tx.$queryRaw<
          { kind: string }[]
        >`SELECT kind FROM "AiLook" WHERE "personId" = ${userId} AND ("scores" -> 'harm') IS NOT NULL LIMIT 1`;
        if (harm.length) throw new HarmWaits();
        await tx.aiFlag.deleteMany({ where: { personId: userId } });
        await tx.pageTakedown.deleteMany({ where: { pageUserId: userId } });
        await tx.accountHold.deleteMany({ where: { userId } });
        await tx.accountStrike.deleteMany({ where: { userId } });
        await tx.staffPractice.deleteMany({ where: { userId } });
        await tx.staffAway.deleteMany({ where: { userId } });
        await tx.staffSession.deleteMany({ where: { userId } });
        await tx.staffCodeApp.deleteMany({ where: { userId } });
        await tx.staffTick.deleteMany({ where: { userId } });
        await tx.staffMember.deleteMany({ where: { userId } });
        await tx.helpReport.deleteMany({ where: { userId } });
        // Their chats with Ruken go with what we answered. What they answered others on staff stays, with no name.
        await tx.rukenChat.deleteMany({ where: { userId } });
        await tx.rukenChatMessage.updateMany({ where: { byId: userId }, data: { byId: null } });
        await tx.rukenChat.updateMany({ where: { takenById: userId }, data: { takenById: null, takenAt: null } });
        await tx.rukenChat.updateMany({ where: { closedById: userId }, data: { closedById: null } });
        await tx.helpMessage.deleteMany({ where: { userId } });
        // Purge keeps a user tombstone, so ON DELETE SET NULL won't run.
        await tx.helpMessage.updateMany({ where: { hiddenById: userId }, data: { hiddenById: null } });
        await tx.helpThread.deleteMany({ where: { userId } });
        await tx.talkSend.deleteMany({ where: { OR: [{ fromId: userId }, { toId: userId }] } });
        await tx.reportOutcome.deleteMany({ where: { userId } });
        await tx.inboxState.deleteMany({ where: { userId } });
        await tx.commandReceipt.deleteMany({ where: { userId } });
        await tx.gameFollow.deleteMany({ where: { userId } });
        await tx.yourTurnRemoval.deleteMany({ where: { userId } });
        await tx.reviewVote.deleteMany({ where: { userId } });
        await tx.reviewReport.deleteMany({ where: { userId } });
        await tx.talkLike.deleteMany({ where: { userId } });
        await tx.talkReport.deleteMany({ where: { userId } });
        // Answer reports reference the surviving review, so deleting its answer cannot cascade to them.
        await tx.reviewReport.deleteMany({ where: { onAnswer: true, review: { answer: { userId } } } });
        await tx.reviewAnswer.deleteMany({ where: { userId } });
        await tx.playerReview.deleteMany({ where: { userId } });
        await tx.talkReply.deleteMany({ where: { userId } });
        await tx.talk.deleteMany({ where: { userId } });
        await recountPostsOf(tx, posts);

        await tx.session.deleteMany({ where: { userId } });
        await tx.computerKey.deleteMany({ where: { userId } });
        await tx.computerSignIn.deleteMany({ where: { userId } });
        await dropHelperKeys(tx, userId);
        await tx.ageCheckAttempt.deleteMany({ where: { userId } });
        await tx.playerAchievement.deleteMany({ where: { userId } });
        await tx.playerStat.deleteMany({ where: { userId } });
        await tx.playerEvent.deleteMany({ where: { userId } });
        // The play stays for the money records. What brought them to it and what they played on goes.
        await tx.playCame.deleteMany({ where: { session: { userId } } });
        // A `paying` one stays, because its payment may still land, and a `paid` one is what its sale points at. Buying moves a
        // checkout on only while it holds the account, which this has held since the claim.
        await tx.extraCheckout.deleteMany({ where: { userId, state: { in: ["open", "closed"] } } });
        await tx.gamePicture.deleteMany({ where: { game: removed } });
        await tx.gameClip.deleteMany({ where: { game: removed } });
        await tx.account.deleteMany({ where: { userId } });
        // What GitHub said the person can reach is theirs; their repositories go with their installations.
        await tx.gitHubInstallation.deleteMany({ where: { userId } });
        // The games a person wanted are theirs. The launch email's row (`WishlistMail`) is left: it holds only the
        // tombstone's id and when a mail went, and is add-only, so the job still finds it and never mails twice.
        await tx.wishlist.deleteMany({ where: { userId } });
        // What the person told Ruken about games is theirs too.
        await tx.gameReport.deleteMany({ where: { userId } });
        // Drop the player's tastes and any preferences tied to their identity or removed games.
        await tx.feedTaste.deleteMany({
          where: { OR: [{ userId }, { makerUserId: userId }, { game: removed }] },
        });
        await tx.goodPickAsked.deleteMany({ where: { userId } });
        // A teen's asks for a parent's yes, and any yes, are theirs.
        await tx.parentAsk.deleteMany({ where: { teenUserId: userId } });
        // Other players' marks, tastes and playtests stay on live games.
        await tx.helpThread.deleteMany({ where: { game: removed } });
        await tx.gameMark.deleteMany({ where: { OR: [{ userId }, { game: removed }] } });
        // Both directions of limits and follows name the account.
        await tx.personLimit.deleteMany({ where: { OR: [{ userId }, { otherId: userId }] } });
        await tx.friendSettings.deleteMany({ where: { userId } });
        // Which texts they asked for, and where they said STOP. What we texted (`TextSent`) stays: it holds no number.
        await tx.textChoice.deleteMany({ where: { userId } });
        await tx.textStop.deleteMany({ where: { userId } });
        await tx.makerNotices.deleteMany({ where: { userId } });
        await tx.playerNotices.deleteMany({ where: { userId } });
        await tx.makerFollow.deleteMany({ where: { OR: [{ followerId: userId }, { makerId: userId }] } });
        // The games the person sent and was sent: every row names the account.
        await tx.gameSend.deleteMany({ where: { OR: [{ fromId: userId }, { toId: userId }] } });
        // Drop this account’s own playtests and links for removed games.
        await tx.playtester.deleteMany({ where: { OR: [{ userId }, { game: removed }] } });
        await tx.playtestLink.deleteMany({ where: { game: removed } });
        await tx.playtestOldLink.deleteMany({ where: { game: removed } });
        await tx.tryLink.deleteMany({ where: { game: removed } });
        // The person's page, and its links with it, so the address is free for someone else. It stays up for the 14
        // days of the wait, and goes only here.
        await tx.pageReport.deleteMany({ where: { OR: [{ userId }, { pageUserId: userId }] } });
        await tx.makerPage.deleteMany({ where: { userId } });
        // Buyers keep what they bought, and nothing new is sold with nobody to pay. This comes before the games change hands.
        const theirs = { game: { makerUserId: userId } };
        await tx.extraDraft.deleteMany({ where: theirs });
        await tx.achievementDraft.deleteMany({ where: theirs });
        await tx.languageDraft.deleteMany({ where: theirs });
        await stopSelling(tx, userId, now);
        await tx.gameSignal.updateMany({ where: theirs, data: { stopped: true } });
        await settleEditions(tx, userId, now);
        await takeGamesOff(tx, userId);
        await forgetCodes(tx, { userId, email, phoneNumber }, secret);
        await tx.user.update({
          where: { id: userId },
          data: {
            status: "deleted",
            // `.invalid` can never be a real address (RFC 2606), and the person's own address is free to sign up again.
            email: `deleted-${userId}@deleted.invalid`,
            name: "Deleted",
            emailVerified: false,
            // The number is free for someone else (or for the same person, signing up again).
            phoneNumber: null,
            phoneNumberVerified: false,
            phoneConfirmedAt: null,
            paperEmail: null,
            language: null,
            waitingSince: null,
            image: null,
            adultOn: null,
            ageVerifiedAt: null,
            ageCheckTier: null,
            countryCode: null,
            regionCode: null,
            feedResetAt: null,
            feedPersonal: false,
          },
        });
        return true;
        // A month that goes final holds the ledger for a while.
      },
      { maxWait: 10_000, timeout: 60_000 },
    )
    .catch((error: unknown) => {
      if (error instanceof MoneyMoved) return false;
      if (error instanceof HarmWaits) return "waits" as const;
      throw error;
    });
}

async function takeGamesOff(
  tx: Pick<
    AccountDatabase,
    | "game"
    | "gameHeldClip"
    | "gameHeldPicture"
    | "gameUpdate"
    | "gamePulse"
    | "$executeRaw"
    | "$queryRaw"
    | "user"
    | "makerPage"
  >,
  userId: string,
): Promise<void> {
  const live = { makerUserId: userId, state: "live" as const };
  if (await tx.game.count({ where: live })) {
    const id = CUSTODIAN;
    await tx.user.upsert({
      where: { id },
      update: {},
      create: { id, name: "Ruken", email: "custodian@test.ruken.invalid" },
    });
    // An existing maker can own @ruken. The custodian needs only an unlisted, unique address.
    if (!(await tx.makerPage.count({ where: { userId: id } }))) {
      let handle = "ruken";
      for (let suffix = 1; await tx.makerPage.count({ where: { handle } }); suffix++) {
        handle = `ruken${suffix}`;
      }
      await tx.makerPage.upsert({
        where: { userId: id },
        update: {},
        create: { userId: id, name: "Ruken", handle, listed: false },
      });
    }
    await tx.gameHeldClip.deleteMany({ where: { game: live } });
    await tx.gameHeldPicture.deleteMany({ where: { game: live } });
    await tx.gameUpdate.deleteMany({ where: { game: live, waiting: true } });
    // Showing how many play now was the maker's choice, and nobody could turn it off after them.
    await tx.gamePulse.deleteMany({ where: { game: live } });
    await tx.gameUpdate.updateMany({
      where: {
        game: live,
        OR: [{ heldTitle: { not: null } }, { heldBody: { not: null } }, { heldPictureKey: { not: null } }],
      },
      data: { heldTitle: null, heldBody: null, heldPictureKey: null },
    });
    await tx.$executeRaw`UPDATE "Game" SET "heldAnswers" = NULL, "heldBannerKey" = NULL
      WHERE "makerUserId" = ${userId} AND state = 'live'`;
    await tx.game.updateMany({
      where: live,
      data: {
        makerUserId: id,
        pendingPullId: null,
        pendingSince: null,
        heldAgeRating: null,
        heldContentMarks: [],
        toFix: [],
      },
    });
  }
  await tx.game.updateMany({
    where: { makerUserId: userId, state: "waiting" },
    data: {
      state: "taken_off",
      stateReason: null,
      livePullId: null,
      pendingPullId: null,
      pendingSince: null,
      heldAgeRating: null,
      heldContentMarks: [],
      toFix: [],
    },
  });
  await tx.gameHeldClip.deleteMany({ where: { game: { makerUserId: userId } } });
  // Each thrown-away game's address is made from its own public id, so they are changed one at a time.
  const unsent = await tx.game.findMany({
    where: { makerUserId: userId, state: { in: ["draft", "sent_back"] } },
    select: { id: true, publicId: true },
  });
  for (const game of unsent) {
    await tx.game.update({
      where: { id: game.id },
      data: {
        state: "thrown_away",
        slug: `x-${game.publicId}`,
        pendingPullId: null,
        pendingSince: null,
        toFix: [],
      },
    });
  }
}

/**
 * Accounts visitors made on a preview: with a made-up number, or with an example address alone. One with a number and such an address
 * may be a sample account that a visitor gave an address to, so it stays.
 */
const stalePreview = (cutoff: Date) =>
  ({
    OR: [{ email: { endsWith: "@preview.ruken.invalid" } }, { email: { endsWith: "@example.com" }, phoneNumber: null }],
    createdAt: { lt: cutoff },
  }) satisfies Prisma.UserWhereInput;

export async function stalePreviewUsers(prisma: AccountDatabase, cutoff: Date) {
  const stale = stalePreview(cutoff);
  return prisma.user.findMany({ where: stale, select: { id: true } });
}

export async function claimPreview(prisma: AccountDatabase, userId: string, now: Date, cutoff: Date) {
  const stale = stalePreview(cutoff);
  return prisma.$transaction(async tx => {
    await lockComputers(tx, userId);
    const claimed = await tx.user.updateMany({
      where: { id: userId, ...stale, staffAssignments: { none: {} }, NOT: { staffMember: { is: { endedAt: null } } } },
      data: { status: "pending_deletion" },
    });
    if (!claimed.count) return null;
    const open = await tx.deletionRequest.findFirst({ where: { userId, cancelledAt: null, purgedAt: null } });
    const data = { requestedAt: new Date(+now - 1), purgeAfter: now };
    return open
      ? tx.deletionRequest.update({ where: { id: open.id }, data })
      : tx.deletionRequest.create({ data: { userId, ...data } });
  });
}

/** Whether a parent's yes holds for this person now. */
export async function holdsYes(db: AccountDatabase, teenUserId: string): Promise<boolean> {
  return (await db.parentAsk.count({ where: { teenUserId, answer: "yes", revokedAt: null } })) > 0;
}

interface ParentRow {
  askedAt: Date;
  answer: "yes" | "no" | null;
  revokedAt: Date | null;
}

export function parentRepository(db: AccountDatabase, clock: Clock, lifetime: number, textsPerDay: number) {
  const now = () => new Date(clock.epochMs());
  const openSince = () => new Date(clock.epochMs() - lifetime);
  /** The open ask's filter: nobody answered or ended it, and it is under five days old. */
  const open = (teenUserId: string) => ({
    teenUserId,
    answer: null,
    revokedAt: null,
    askedAt: { gt: openSince() },
  });

  return {
    hasOpen: async (teenUserId: string) => (await db.parentAsk.count({ where: open(teenUserId) })) > 0,
    cancel: (teenUserId: string) => db.parentAsk.updateMany({ where: open(teenUserId), data: { revokedAt: now() } }),
    end: (id: string) => db.parentAsk.update({ where: { id }, data: { revokedAt: now() } }),
    find: (tokenHash: string) =>
      db.parentAsk.findUnique({
        where: { tokenHash },
        select: {
          askedAt: true,
          answer: true,
          revokedAt: true,
          answeredAt: true,
          teen: { select: { name: true, status: true, adultOn: true } },
        },
      }),
    keep(teenUserId: string, number: string, phoneHash: string, tokenHash: string, limit: number) {
      return db.$transaction(async tx => {
        // The teen's row is locked first, so two asks at once are counted one after the other.
        await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${teenUserId} FOR UPDATE`;
        const user = await tx.user.findUnique({
          where: { id: teenUserId, status: "active" },
          select: { adultOn: true, email: true, emailVerified: true },
        });
        if (user === null || isAdultOn(user.adultOn, clock)) return "adult" as const;
        if ((await tx.parentAsk.count({ where: { teenUserId, answer: "yes", revokedAt: null } })) > 0)
          return "has-yes" as const;
        if ((await tx.parentAsk.count({ where: open(teenUserId) })) > 0) return "waiting" as const;
        const today = await tx.parentAsk.count({
          where: { teenUserId, askedAt: { gt: new Date(clock.epochMs() - 86400000) } },
        });
        if (today >= textsPerDay) return "too-many" as const;
        // A parent's number, never a teen's: not the teen's own, and not one on any account that is not a known adult's.
        const holder = await tx.user.findFirst({ where: signsInAs(number), select: { id: true, adultOn: true } });
        // Another spelling of the teen's own inbox is still their own.
        const own =
          holder?.id === teenUserId ||
          (isEmail(number) && user.emailVerified && inboxOf(user.email) === inboxOf(number));
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${phoneHash}, 0))`;
        const refused =
          own ||
          (holder !== null && !isAdultOn(holder.adultOn, clock)) ||
          // A parent who said no is not texted again by this teen.
          (await tx.parentAsk.count({ where: { teenUserId, phoneHash, answer: "no" } })) > 0 ||
          // One number is texted only so often a day, from every teen together, so nobody can flood a stranger's phone.
          (await tx.parentAsk.count({
            where: { phoneHash, askedAt: { gt: new Date(clock.epochMs() - 86400000) } },
          })) >= limit;
        if (refused) {
          // Every refusal reads the same, so it never tells a teen whose number it is, and it counts toward the three
          // a day like a text, so nobody can try numbers without end. It is kept already ended, and nothing is sent.
          await tx.parentAsk.create({
            data: { teenUserId, phoneHash, tokenHash, askedAt: now(), revokedAt: now() },
            select: { id: true },
          });
          return own ? ("own" as const) : ("refused-number" as const);
        }
        // An ask that ran out of days is ended for good, so a teen only ever has one ask open.
        await tx.parentAsk.updateMany({
          where: { teenUserId, answer: null, revokedAt: null },
          data: { revokedAt: now() },
        });
        const row = await tx.parentAsk.create({
          data: {
            teenUserId,
            phoneHash,
            tokenHash,
            askedAt: now(),
          },
          select: { id: true },
        });
        return row;
      });
    },
    answer(tokenHash: string, choice: ParentChoice, pageOfRow: (row: ParentRow) => ParentPage) {
      return db.$transaction(async tx => {
        const found = await tx.parentAsk.findUnique({
          where: { tokenHash },
          select: { id: true },
        });
        if (found === null) return { kind: "ended" } as const;
        await tx.$queryRaw`SELECT "id" FROM "ParentAsk" WHERE "id" = ${found.id} FOR UPDATE`;
        const row = await tx.parentAsk.findUniqueOrThrow({
          where: { id: found.id },
          select: {
            teenUserId: true,
            askedAt: true,
            answer: true,
            revokedAt: true,
            teen: { select: { status: true, adultOn: true } },
          },
        });
        if (row.teen.status !== "active" || isAdultOn(row.teen.adultOn, clock)) return { kind: "ended" } as const;
        const page = pageOfRow(row);
        if (page.kind === "open" && choice !== "off") {
          const answered = { answer: choice, answeredAt: now() };
          await tx.parentAsk.update({ where: { id: found.id }, data: answered });
          return pageOfRow({ ...row, ...answered });
        }
        if (page.kind === "yes" && choice === "off") {
          const at = now();
          await tx.parentAsk.update({ where: { id: found.id }, data: { revokedAt: at } });
          await tx.feedTaste.deleteMany({ where: { userId: row.teenUserId } });
          await tx.goodPickAsked.deleteMany({ where: { userId: row.teenUserId } });
          await tx.user.update({ where: { id: row.teenUserId }, data: { feedResetAt: at } });
          return { kind: "off" } as const;
        }
        return page;
      });
    },
  };
}

export async function staffRolesOf(userId: string, db = prisma()) {
  const rows = await db.staffAssignment.findMany({ where: { userId }, select: { role: true } });
  return rows.map(row => row.role);
}
