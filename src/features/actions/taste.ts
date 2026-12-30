import { slugProblem } from "../games/games.ts";
import { asked } from "../../lib/words/asked.ts";
import { pickActionWords } from "../../lib/words/actions/index.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import type { ActionRepository, Player, Target, Taste, TasteKind, Direction } from "./ports.ts";

const kinds = ["game", "maker", "genre", "mood"] as const;

export function readTaste(fields: Record<string, unknown>): Taste | null {
  const { game, direction } = fields;
  const kind = kinds.find(k => k === fields.kind);
  if (
    Object.keys(fields).length !== 3 ||
    typeof game !== "string" ||
    slugProblem(game) ||
    !kind ||
    (direction !== "more" && direction !== "less" && direction !== "none")
  )
    return null;
  return { game, kind, direction };
}

export function valueOf(game: Target, kind: TasteKind) {
  return { game: game.id, maker: game.makerUserId, genre: game.genres[0], mood: game.moods[0] }[kind];
}

export function tasteRows(game: Target, chips: { kind: TasteKind; value: string; direction: Direction }[]) {
  const labels = pickActionWords(asked()).taste;
  const names: Record<string, string> = pickMakerWords(asked()).questions.kinds;
  return kinds.flatMap(kind => {
    const value = valueOf(game, kind);
    if (!value) return [];
    const label = kind === "game" || kind === "maker" ? labels[kind] : (names[value] ?? value);
    const direction = chips.find(row => row.kind === kind && row.value === value)?.direction ?? "none";
    return [{ kind, label, direction }];
  });
}

export async function taste(repo: ActionRepository, viewer: Player, id: string, input: Taste) {
  const game = await repo.game(viewer, input.game);
  return game
    ? repo.save(viewer, id, {
        kind: "taste",
        gameId: game.id,
        choice: input.kind,
        direction: input.direction,
      })
    : (404 as const);
}
