import type { ActionRepository, Mark, Player } from "./ports.ts";

export function isMark(value: string): value is Mark {
  return value === "like" || value === "save" || value === "repost";
}

export async function mark(repo: ActionRepository, viewer: Player, id: string, slug: string, kind: Mark, on: boolean) {
  const game = await repo.game(viewer, slug);
  return game ? repo.save(viewer, id, { kind: "mark", gameId: game.id, mark: kind, on }) : (404 as const);
}

export function clipMarks(
  games: readonly { id: string }[],
  counts: Map<string, { likes: number; saves: number; reposts: number }>,
  mine: readonly { gameId: string; kind: Mark }[],
) {
  const rows = new Map(
    games.map(({ id }) => [
      id,
      {
        ...(counts.get(id) ?? { likes: 0, saves: 0, reposts: 0 }),
        liked: false,
        saved: false,
        reposted: false,
      },
    ]),
  );
  const flag = { like: "liked", save: "saved", repost: "reposted" } as const;
  for (const { gameId, kind } of mine) {
    const row = rows.get(gameId);
    if (row) row[flag[kind]] = true;
  }
  return rows;
}
