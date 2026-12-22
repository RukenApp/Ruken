import { systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { createRateLimiter } from "../../../lib/server/rate-limit.ts";
import { appendRecord, type NewLine } from "../../record/record.ts";

// The Record room's own rows. The lines are src/features/record's. It holds ids, so the names of games are read here.

export type Subject = { subjectKind: string | null; subjectId: string | null };

/** The game each line is about, or whose post it is about, by the subject's id. */
export async function gamesOf(lines: Subject[]): Promise<Map<string, string>> {
  const about = (...kinds: string[]) => ({ id: { in: [...new Set(lines.flatMap(({ subjectKind, subjectId }) =>
    subjectKind && subjectId && kinds.includes(subjectKind) ? [subjectId] : []))] } });
  const db = prisma(), select = { id: true, game: { select: { name: true } } };
  const [games, reviews, talks, replies, messages] = await Promise.all([
    db.game.findMany({ where: about("game"), select: { id: true, name: true } }),
    // A maker's answer is named by its review.
    db.playerReview.findMany({ where: about("review", "answer"), select }),
    db.talk.findMany({ where: about("talk"), select }),
    db.talkReply.findMany({ where: about("reply"), select: { id: true, talk: { select } } }),
    db.helpMessage.findMany({ where: about("message"), select: { id: true, thread: { select } } }),
  ]);
  return new Map([
    ...games.map(({ id, name }) => [id, name] as const),
    ...[...reviews, ...talks].map(({ id, game }) => [id, game.name] as const),
    ...replies.map(({ id, talk }) => [id, talk.game.name] as const),
    ...messages.map(({ id, thread }) => [id, thread.game.name] as const),
  ]);
}

/** The one game or member somebody typed: a game's address or whole name, or a member's address. Null when it is no one thing. */
export async function subjectCalled(typed: string): Promise<{ kind: string; id: string } | null> {
  const address = typed.replace(/^@/, "").toLowerCase();
  if (address === typed.toLowerCase()) {
    const games = await prisma().game.findMany({ where: { OR: [{ slug: address }, { name: { equals: typed.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" } }] },
      select: { id: true, slug: true }, take: 2 });
    const game = games.find(({ slug }) => slug === address) ?? (games.length === 1 ? games[0] : undefined);
    if (game) return { kind: "game", id: game.id };
  }
  const page = await prisma().makerPage.findUnique({ where: { handle: address }, select: { userId: true } });
  return page && { kind: "account", id: page.userId };
}

/** One search reads every line there is when nothing matches, so a person gets 120 in ten minutes. */
export const searchLimit = (userId: string) =>
  createRateLimiter(prisma(), systemClock).hit("api:staff:record:" + userId, { max: 120, windowMs: 10 * 60_000 });

/** Writes the line of a saved file. The file goes out only once this has. */
export const keepSaved = (line: NewLine) => prisma().$transaction(tx => appendRecord(tx, line));
