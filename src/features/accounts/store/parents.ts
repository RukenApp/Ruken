// A parent's yes to a child's account.
import type { Clock } from "../../../lib/clock.ts";
import { isAdultOn } from "../age.ts";
import { inboxOf, isEmail } from "../email.ts";
import type { ParentChoice, ParentPage } from "../parent-asks.ts";
import { type AccountDatabase, signsInAs } from "./rows.ts";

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
