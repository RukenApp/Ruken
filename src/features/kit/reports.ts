import { systemClock, type Clock } from "../../lib/clock.ts";
import { isCode, percentOf, playersOf } from "../games/games.ts";
import { provenSession } from "../play/play.ts";
import type { Earned, Report } from "./ports.ts";
import { earnersOf, keepAchievement, listedAchievement, reportLimiter } from "./repository.ts";
import { keepSignal } from "./signals.ts";

export const REPORTS_A_MINUTE = { max: 60, windowMs: 60_000 };
/** The range the game's bridge and the database hold a stat to as well. */
const isStat = (value: unknown): value is number => Number.isInteger(value) && Math.abs(value as number) <= 1_000_000_000;

export function readPlayReport(fields: Record<string, unknown>): Report | null {
  const { session, token, kind, code, value } = fields;
  // Postgres refuses text with a zero in it.
  if (Object.keys(fields).length !== (kind === "stat" ? 5 : 4) || !isCode(code) ||
      typeof session !== "string" || session.includes("\0") || typeof token !== "string") return null;
  if (kind === "stat") return isStat(value) ? { session, token, kind, code, value } : null;
  return kind === "achievement" || kind === "event" ? { session, token, kind, code } : null;
}

/**
 * Takes one thing a game says about this person. A game is a stranger's code, so the token is proven first, and who it is
 * about and in which game come from the play itself. 204 is also the answer to a code the maker never listed, so nobody
 * learns which codes exist. `analytics` is the person's own yes to "Shows what people like", without which no event is kept.
 */
export async function takeReport({ userId, analytics }: { userId: string; analytics: boolean }, report: Report, clock: Clock = systemClock):
Promise<Earned | { limited: number } | 204 | 404 | 410> {
  const { session: sessionId, token, kind, code } = report;
  const play = await provenSession({ sessionId, token }, clock);
  if (play === "over") return 410;
  if (play === "unknown" || play.userId !== userId) return 404;
  const limit = await reportLimiter(clock).hit(`api:play-report:${kind}:${sessionId}`, REPORTS_A_MINUTE);
  if (!limit.allowed) return { limited: limit.retryAfterSeconds };

  // A test play keeps nothing, so no number is bent.
  const counts = play.basis === "member" || play.basis === "free_game";
  if (report.kind !== "achievement") {
    if (counts && (report.kind === "stat" || analytics)) await keepSignal(play.gameId, userId, report, clock);
    return 204;
  }
  const listed = await listedAchievement(play.gameId, code);
  if (!listed) return 204;
  const now = new Date(clock.epochMs());
  // The note shows in a test play too, so its maker sees that it works.
  if (counts && !await keepAchievement(listed.id, userId, now)) return 204;
  const { total } = await playersOf(play.gameId, now);
  return { title: listed.title, percent: percentOf(await earnersOf(listed.id), total) };
}
