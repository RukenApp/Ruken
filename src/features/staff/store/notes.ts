import { systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { createRateLimiter, type RateLimitResult, type RateLimitRule } from "../../../lib/server/rate-limit.ts";
import { appendRecord, type StaffJob } from "../../record/record.ts";
import type { GameFound, PersonFound } from "../rooms/find.browser.ts";

// What Look up reads. A phone number is only ever compared here, and nothing in this file answers one.

/** Looks for a member, and opening one. */
const LOOKS: RateLimitRule = { max: 120, windowMs: 60_000 };
/** Looks for a whole phone number. Few, because each one says whether somebody has it, and the last digits are quick to guess. */
const PHONES: RateLimitRule = { max: 30, windowMs: 3_600_000 };
const MOST = 20;
/** Owns the games of makers who left. It is nobody's account. */
const CUSTODIAN = "ruken-custodian";

/** Counts one look against this person's minute. */
export const takeLook = (userId: string): Promise<RateLimitResult> =>
  createRateLimiter(prisma(), systemClock).hit("api:staff:look-up:" + userId, LOOKS);
/** Counts one phone number against this person's hour. */
export const takePhone = (userId: string): Promise<RateLimitResult> =>
  createRateLimiter(prisma(), systemClock).hit("api:staff:look-up-phone:" + userId, PHONES);

/**
 * What was typed, as two patterns: the start of an address, which is in small letters, and the start of a word in some
 * names. The names are joined by a new line, which nobody can type here, and made small once, because every row pays for it.
 */
function patterns(term: string) {
  const starts = term.replace(/[\\%_]/g, "\\$&") + "%";
  return { starts, inNames: "% " + starts };
}

/** Reports nobody has decided yet about these accounts, their games and what they wrote. It never reads who reported. */
export async function reportsAbout(ids: string[]): Promise<{ userId: string; kind: string; count: number }[]> {
  return prisma().$queryRaw`
    SELECT "userId", kind, count(*)::int AS count FROM (
      SELECT "pageUserId" AS "userId", 'page' AS kind FROM "PageReport" WHERE "pageUserId" = ANY(${ids})
      UNION ALL SELECT g."makerUserId", 'game' FROM "GameReport" r JOIN "Game" g ON g.id = r."gameId" WHERE g."makerUserId" = ANY(${ids})
      UNION ALL SELECT p."userId", 'review' FROM "ReviewReport" r JOIN "PlayerReview" p ON p.id = r."reviewId"
        WHERE NOT r."onAnswer" AND p."userId" = ANY(${ids})
      UNION ALL SELECT a."userId", 'answer' FROM "ReviewReport" r JOIN "ReviewAnswer" a ON a."reviewId" = r."reviewId"
        WHERE r."onAnswer" AND a."userId" = ANY(${ids})
      UNION ALL SELECT t."userId", 'talk' FROM "TalkReport" r JOIN "Talk" t ON t.id = r."talkId" WHERE t."userId" = ANY(${ids})
      UNION ALL SELECT y."userId", 'reply' FROM "TalkReport" r JOIN "TalkReply" y ON y.id = r."replyId" WHERE y."userId" = ANY(${ids})
      UNION ALL SELECT m."userId", CASE WHEN m."fromMaker" THEN 'maker' ELSE 'player' END
        FROM "HelpReport" r JOIN "HelpMessage" m ON m.id = r."messageId" WHERE m."userId" = ANY(${ids})
    ) about GROUP BY "userId", kind ORDER BY kind`;
}

/** These accounts as a list shows them, in the order they were asked for. */
async function peopleOf(ids: string[]): Promise<PersonFound[]> {
  if (!ids.length) return [];
  const at = new Date(systemClock.epochMs());
  const rows = await prisma().user.findMany({ where: { id: { in: ids } }, select: {
    id: true, name: true, status: true, createdAt: true, makerPage: { select: { handle: true } },
    staffMember: { select: { endedAt: true } }, staffAssignments: { select: { id: true }, take: 1 },
    holds: { where: { liftedAt: null, OR: [{ until: null }, { until: { gt: at } }] }, select: { kind: true } },
    games: { where: { state: { not: "thrown_away" } }, select: { id: true }, take: 1 },
  } });
  const reported = new Set((await reportsAbout(ids)).map(({ userId }) => userId));
  // Someone with a role from before the staff pages is on staff before they set up. After that their job decides.
  const onStaff = ({ staffMember, staffAssignments }: (typeof rows)[number]) => staffMember ? !staffMember.endedAt : staffAssignments.length > 0;
  const people = new Map(rows.map(row => [row.id, {
    id: row.id, name: row.name, handle: row.makerPage?.handle ?? null, since: row.createdAt.toISOString(), reported: reported.has(row.id),
    state: row.holds.some(({ kind }) => kind === "for_good") ? "gone" : row.holds.length ? "paused"
      : row.status === "pending_deletion" ? "leaving" : onStaff(row) ? "staff"
      : row.games.length ? "maker" : "member",
  } satisfies PersonFound]));
  return ids.flatMap(id => people.get(id) ?? []);
}

/** Members and games whose address, or a word of whose name, starts with what was typed in small letters. */
export async function findByWords(term: string): Promise<{ people: PersonFound[]; games: GameFound[] }> {
  const { starts, inNames } = patterns(term);
  const people = await prisma().$queryRaw<{ id: string }[]>`
    SELECT u.id FROM "User" u LEFT JOIN "MakerPage" p ON p."userId" = u.id
    WHERE u.status <> 'deleted' AND u.id <> ${CUSTODIAN}
      AND (p.handle LIKE ${starts} OR lower(' ' || u.name || E'\n ' || coalesce(p.name, '')) LIKE ${inNames})
    ORDER BY (p.handle = ${term}) IS TRUE DESC, (lower(u.name) = ${term}) DESC, lower(u.name), u.id LIMIT ${MOST}`;
  const games = await prisma().$queryRaw<GameFound[]>`
    SELECT g.id, g.name, CASE WHEN m.id = ${CUSTODIAN} THEN 'Ruken' ELSE coalesce(p.name, m.name) END AS maker
    FROM "Game" g JOIN "User" m ON m.id = g."makerUserId" LEFT JOIN "MakerPage" p ON p."userId" = m.id
    WHERE g.state <> 'thrown_away' AND (g.slug LIKE ${starts} OR lower(' ' || g.name) LIKE ${inNames})
    ORDER BY (g.slug = ${term}) DESC, lower(g.name), g.id LIMIT ${MOST}`;
  return { people: await peopleOf(people.map(({ id }) => id)), games };
}

/**
 * The account with this whole number, or nobody. Either way it is a look, so its line is written with the read. A miss
 * names nobody, and no line says what was typed. The query is the same for every number, so a part of one and a whole one
 * nobody has cannot be told apart.
 */
export async function findByPhone(number: string, by: { userId: string; job: StaffJob }): Promise<PersonFound[]> {
  const id = await prisma().$transaction(async tx => {
    const found = await tx.user.findUnique({
      where: { phoneNumber: number, status: { not: "deleted" }, NOT: { id: CUSTODIAN } }, select: { id: true },
    });
    await appendRecord(tx, {
      actor: "person", actorId: by.userId, job: by.job, at: new Date(systemClock.epochMs()), room: "find", detail: { by: "phone" },
      ...found ? { action: "account.open", subjectKind: "account", subjectId: found.id } : { action: "account.miss" },
    });
    return found?.id;
  });
  return id ? peopleOf([id]) : [];
}
