import { slugProblem } from "../games/games.ts";
import type { Friend } from "./ports.ts";

export function readRemoval(fields: Record<string, unknown>) {
  if (Object.keys(fields).length !== 1 || typeof fields.game !== "string") return null;
  return slugProblem(fields.game) ? (404 as const) : fields.game;
}

interface Incoming {
  gameId: string;
  sentAt: Date;
  seenAt: Date | null;
  from: Friend;
}

/** Newest first. Feed joins these to the games it can offer before computing the dot. */
export function groupSends(rows: Incoming[], removals: { gameId: string; removedAt: Date }[]) {
  const removed = new Map(removals.map(row => [row.gameId, row.removedAt]));
  const games = new Map<string, { gameId: string; senders: Friend[]; unseen: boolean }>();
  for (const { gameId, sentAt, seenAt, from } of rows) {
    const cutoff = removed.get(gameId);
    if (cutoff && sentAt <= cutoff) continue;
    const game = games.get(gameId) ?? { gameId, senders: [], unseen: false };
    game.senders.push(from);
    game.unseen ||= seenAt === null;
    games.set(gameId, game);
  }
  return [...games.values()];
}
