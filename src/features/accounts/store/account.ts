// One account's own rows: what signing up, signing in, Settings and the session read and write.
import type { Clock } from "../../../lib/clock.ts";
import type { Looker } from "../../../lib/server/looker.ts";
import { staysHid, wakeLooks, wantLabelLook } from "../../record/record.ts";
import type { AgeResult } from "../age-check.ts";
import { ageBand, hasTurned, isAdultOn } from "../age.ts";
import { countryOf, minAgeIn } from "../countries.ts";
import { isEmail, maskedEmail, type SignsInWith, signsInWith } from "../email.ts";
import { posesAsRuken, RESERVED_HANDLES, suggestHandles, validHandle } from "../handle.ts";
import type { Viewer } from "../ports.ts";
import { sessionDetails } from "../session-label.ts";
import { saidReason } from "../standing.ts";
import { agreedAt, TERMS_VERSION } from "../terms.ts";
import { dropHelperKeys } from "./helpers.ts";
import { removeNewAccount } from "./joining.ts";
import { birthdayOf, isTaken } from "./people.ts";
import { type AccountDatabase, isUniqueViolation, lockComputers, longestHold, waysIn } from "./rows.ts";
import { named, teamRows } from "./teams.ts";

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
          usingId: true,
          user: {
            select: {
              status: true,
              name: true,
              adultOn: true,
              ageVerifiedAt: true,
              emailVerified: true,
              language: true,
              waitingSince: true,
              termsVersion: true,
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
        hasEmail: user.emailVerified,
        agreed: user.termsVersion === TERMS_VERSION,
        name: user.name,
        handle: user.makerPage?.handle ?? null,
        ageBand: ageBand(user.adultOn, clock),
        ageVerified: !!user.ageVerifiedAt,
        membership: user.premiumMembership,
        isStaff: user.staffAssignments.length > 0,
        teams: await named(db, user.studios),
        usingId: row.usingId,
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

    /** Keeps that someone agreed to the Terms that hold now. Once is enough: a second press changes nothing. */
    async agreeToTerms(id: string) {
      await db.user.updateMany({
        where: { id, status: "active", OR: [{ termsVersion: null }, { termsVersion: { not: TERMS_VERSION } }] },
        data: agreedAt(new Date(clock.epochMs())),
      });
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
      // Whoever has such a name already keeps it.
      const now = await db.makerPage.findUnique({ where: { userId }, select: { name: true } });
      if (now?.name !== wanted && posesAsRuken(wanted)) return { status: "ourname" } as const;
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
