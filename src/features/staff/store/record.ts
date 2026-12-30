import { systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { createRateLimiter } from "../../../lib/server/rate-limit.ts";
import { whole } from "../../../lib/whole.ts";
import { appendRecord, type NewLine } from "../../record/record.ts";
import { stillOnStaff, type Presser } from "./access.ts";

// The Record room's own rows. The lines are src/features/record's. It holds ids, so the names of games are read here.

export type Subject = { subjectKind: string | null; subjectId: string | null };

/** The game each line is about, or whose post it is about, by the subject's id. */
export async function gamesOf(lines: Subject[]): Promise<Map<string, string>> {
  const about = (...kinds: string[]) => ({
    id: {
      in: [
        ...new Set(
          lines.flatMap(({ subjectKind, subjectId }) =>
            subjectKind && subjectId && kinds.includes(subjectKind) ? [subjectId] : [],
          ),
        ),
      ],
    },
  });
  const db = prisma(),
    select = { id: true, game: { select: { name: true } } };
  const [games, reviews, talks, replies, messages, listings] = await Promise.all([
    db.game.findMany({ where: about("game"), select: { id: true, name: true } }),
    // A maker's answer is named by its review.
    db.playerReview.findMany({ where: about("review", "answer"), select }),
    db.talk.findMany({ where: about("talk"), select }),
    db.talkReply.findMany({ where: about("reply"), select: { id: true, talk: { select } } }),
    db.helpMessage.findMany({ where: about("message"), select: { id: true, thread: { select } } }),
    // An accepted draft is deleted, and its check stays. One that was sent twice has two, of the same game.
    db.listingCheck.findMany({
      where: { listingId: about("extra", "achievement", "language", "edition").id },
      select: { listingId: true, game: { select: { name: true } } },
    }),
  ]);
  return new Map([
    ...games.map(({ id, name }) => [id, name] as const),
    ...[...reviews, ...talks].map(({ id, game }) => [id, game.name] as const),
    ...replies.filter(row => whole(row, "talk")).map(({ id, talk }) => [id, talk.game.name] as const),
    ...messages.filter(row => whole(row, "thread")).map(({ id, thread }) => [id, thread.game.name] as const),
    ...listings.map(({ listingId, game }) => [listingId, game.name] as const),
  ]);
}

/**
 * The people and games that somebody typed: a staff member's name or the start of one of its words, a game's address or whole
 * name, or a member's address. No other name is looked for, so a search is no way to look a member up.
 */
export async function called(typed: string): Promise<{ people: string[]; games: string[] }> {
  const db = prisma(),
    address = typed.replace(/^@/, "").toLowerCase(),
    mode = "insensitive" as const,
    select = { id: true };
  const name = typed.replace(/[\\%_]/g, "\\$&"),
    one = typed.startsWith("@");
  const [page, staff, games] = await Promise.all([
    db.makerPage.findUnique({ where: { handle: address }, select: { userId: true } }),
    one
      ? []
      : db.user.findMany({
          where: {
            staffMember: { isNot: null },
            status: { not: "deleted" },
            OR: [{ name: { startsWith: name, mode } }, { name: { contains: " " + name, mode } }],
          },
          select,
        }),
    one
      ? []
      : db.game.findMany({ where: { OR: [{ slug: address }, { name: { equals: name, mode } }] }, select, take: 50 }),
  ]);
  return {
    people: [...new Set([...(page ? [page.userId] : []), ...staff.map(({ id }) => id)])],
    games: games.map(({ id }) => id),
  };
}

/** A search for a common word can read many lines, so a person gets 120 in ten minutes. */
export const searchLimit = (userId: string) =>
  createRateLimiter(prisma(), systemClock).hit("api:staff:record:" + userId, { max: 120, windowMs: 10 * 60_000 });

/** Writes the line of a saved file. The file goes out only once this has, and never to someone taken off staff meanwhile. */
export const keepSaved = (by: Presser, line: NewLine) =>
  prisma().$transaction(async tx => {
    if (!(await stillOnStaff(tx, by))) return false;
    await appendRecord(tx, line);
    return true;
  });
