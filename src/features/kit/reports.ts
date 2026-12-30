import { systemClock, type Clock } from "../../lib/clock.ts";
import { isCode, percentOf, playersOf } from "../games/games.ts";
import { provenSession, type PlayBasis } from "../play/play.ts";
import { SIGNALS_MAX, TIMES_MAX } from "./limits.ts";
import type { Earned, Report } from "./ports.ts";
import { earnersOf, keepAchievement, listedAchievement, reportLimiter } from "./repository.ts";
import { keepSignals } from "./signals.ts";

export const REPORTS_A_MINUTE = { max: 60, windowMs: 60_000 };
/** The range the game's bridge and the database hold a stat to as well. */
const isStat = (value: unknown): value is number =>
  Number.isInteger(value) && Math.abs(value as number) <= 1_000_000_000;
const isRange = (value: unknown): value is [number, number] =>
  Array.isArray(value) && value.length === 2 && isStat(value[0]) && isStat(value[1]) && value[0] <= value[1];
const isTimes = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) > 0 && (value as number) <= TIMES_MAX;

/** One value for each code, or null when any of it is something else. */
function byCode<T>(said: unknown, is: (value: unknown) => value is T): Map<string, T> | null {
  if (typeof said !== "object" || said === null || Array.isArray(said)) return null;
  const all = new Map<string, unknown>(Object.entries(said));
  return all.size <= SIGNALS_MAX && [...all].every(([code, value]) => isCode(code) && is(value))
    ? (all as Map<string, T>)
    : null;
}

export function readPlayReport(fields: Record<string, unknown>): Report | null {
  const { session, token, kind, code } = fields;
  // Postgres refuses text with a zero in it.
  if (
    Object.keys(fields).length !== (kind === "signals" ? 5 : 4) ||
    typeof session !== "string" ||
    session.includes("\0") ||
    typeof token !== "string"
  )
    return null;
  if (kind === "achievement") return isCode(code) ? { session, token, kind, code } : null;
  if (kind !== "signals") return null;
  const stats = byCode(fields.stats, isRange),
    events = byCode(fields.events, isTimes);
  return stats && events && { session, token, kind, stats, events };
}

/** Whether a play counts. A test play keeps nothing, so no number is bent. */
export const countsFor = (basis: PlayBasis) => basis === "member" || basis === "free_game";

/**
 * Takes what a game says about this person. A game is a stranger's code, so the token is proven first, and who it is
 * about and in which game come from the play itself. 204 is also the answer to a code the maker never listed, so nobody
 * learns which codes exist. `events` is the person's own yes, as `saidYesToEvents` reads it, without which no event is kept.
 */
export async function takeReport(
  { userId, events }: { userId: string; events: boolean },
  report: Report,
  clock: Clock = systemClock,
): Promise<Earned | { limited: number } | 204 | 404 | 410> {
  const { session: sessionId, token, kind } = report;
  const play = await provenSession({ sessionId, token }, clock);
  if (play === "over") return 410;
  if (play === "unknown" || play.userId !== userId) return 404;
  const limit = await reportLimiter(clock).hit(`api:play-report:${kind}:${sessionId}`, REPORTS_A_MINUTE);
  if (!limit.allowed) return { limited: limit.retryAfterSeconds };

  const counts = countsFor(play.basis);
  if (report.kind === "signals") {
    if (counts) await keepSignals(play.gameId, userId, events ? report : { ...report, events: new Map() }, clock);
    return 204;
  }
  const listed = await listedAchievement(play.gameId, report.code);
  if (!listed) return 204;
  const now = new Date(clock.epochMs());
  // The note shows in a test play too, so its maker sees that it works.
  if (counts && !(await keepAchievement(listed.id, userId, now))) return 204;
  const { total } = await playersOf(play.gameId, now);
  return { title: listed.title, percent: percentOf(await earnersOf(listed.id), total) };
}
