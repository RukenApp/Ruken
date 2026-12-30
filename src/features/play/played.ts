import { countedMs } from "./time.ts";
import type { PlayBasis } from "./may-play.ts";
import { playedSessions } from "./repository.ts";

interface Session {
  gameId: string;
  basis: PlayBasis;
  startedAt: Date;
  beats: { receivedAt: Date; attentive: boolean }[];
}

export function totals(sessions: readonly Session[]) {
  const games = new Map<string, { gameId: string; lastPlayed: Date; ms: number; playtestOnly: boolean }>();
  for (const { gameId, basis, startedAt, beats } of sessions) {
    if (basis === "own_game" || basis === "staff") continue;
    const game = games.get(gameId) ?? { gameId, lastPlayed: startedAt, ms: 0, playtestOnly: true };
    const ms = countedMs(
      startedAt.getTime(),
      beats.map(b => ({ atMs: b.receivedAt.getTime(), attentive: b.attentive })),
    );
    game.ms += ms;
    if (ms && basis !== "playtest") game.playtestOnly = false;
    if (startedAt > game.lastPlayed) game.lastPlayed = startedAt;
    games.set(gameId, game);
  }
  return [...games.values()]
    .sort((a, b) => b.lastPlayed.getTime() - a.lastPlayed.getTime())
    .map(({ ms, playtestOnly, ...row }) => ({
      ...row,
      seconds: Math.floor(ms / 1000),
      playtestOnly: ms > 0 && playtestOnly,
    }));
}

export async function playedBy(userId: string) {
  return totals(await playedSessions(userId));
}

export async function playedSecondsOf(userId: string, gameId: string) {
  const [row] = totals(await playedSessions(userId, gameId));
  return { seconds: row?.seconds ?? 0, playtestOnly: row?.playtestOnly ?? false };
}
