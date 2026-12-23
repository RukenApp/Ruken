import { systemClock, type Clock } from "../../lib/clock.ts";
import { isCode, percentOf, playersOf } from "../games/games.ts";
import { provenSession } from "../play/play.ts";
import type { Earned, Report } from "./ports.ts";
import { earnersOf, keepAchievement, listedAchievement, reportLimiter } from "./repository.ts";

export const REPORTS_A_MINUTE = { max: 60, windowMs: 60_000 };

export function readPlayReport(fields: Record<string, unknown>): Report | null {
  const { session, token, kind, code } = fields;
  // Postgres refuses text with a zero in it.
  return Object.keys(fields).length === 4 && kind === "achievement" && isCode(code) &&
    typeof session === "string" && !session.includes("\0") && typeof token === "string" ? { session, token, code } : null;
}

/**
 * Takes one achievement a game says this person earned. A game is a stranger's code, so the token is proven first, and who
 * earned it and in which game come from the play itself. 204 is also the answer to a code the maker never listed, so nobody
 * learns which codes exist.
 */
export async function takeReport(userId: string, { session: sessionId, token, code }: Report, clock: Clock = systemClock):
Promise<Earned | { limited: number } | 204 | 404 | 410> {
  const play = await provenSession({ sessionId, token }, clock);
  if (play === "over") return 410;
  if (play === "unknown" || play.userId !== userId) return 404;
  const limit = await reportLimiter(clock).hit("api:play-report:achievement:" + sessionId, REPORTS_A_MINUTE);
  if (!limit.allowed) return { limited: limit.retryAfterSeconds };

  const listed = await listedAchievement(play.gameId, code);
  if (!listed) return 204;
  const now = new Date(clock.epochMs());
  // A test play shows the note and keeps nothing, so its maker sees that it works and no number is bent.
  const counts = play.basis === "member" || play.basis === "free_game";
  if (counts && !await keepAchievement(listed.id, userId, now)) return 204;
  const { total } = await playersOf(play.gameId, now);
  return { title: listed.title, percent: percentOf(await earnersOf(listed.id), total) };
}
