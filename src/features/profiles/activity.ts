import type { Clock } from "../../lib/clock.ts";

const playingMs = 120_000; // Four 30-second beats (play/time.ts).
const weekMs = 7 * 24 * 60 * 60_000;

export function activityWindows(clock: Clock) {
  const now = clock.epochMs();
  const since = (duration: number) => ({ gte: new Date(now - duration), lte: new Date(now) });
  return { recent: since(playingMs), week: since(weekMs) };
}
