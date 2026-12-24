import { json } from "@sveltejs/kit";
import { createGames, GameError, mayChange, ownGameOr404, type MakerGame } from "../../../../features/games/games.ts";
import { pickMakerWords } from "../../../../lib/words/maker/index.ts";
import { pickSellingWords } from "../../../../lib/words/selling/index.ts";

export const noStore = { "cache-control": "no-store" };
export { noStore as makerHeaders };
const words = pickMakerWords("en");

export async function bodyOf(request: Request): Promise<Record<string, unknown>> {
  const data: unknown = await request.json().catch(() => null);
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new GameError(words.questions.invalid);
  return data as Record<string, unknown>;
}

export async function makerRequest(slug: string, userId: string,
  handle: (games: ReturnType<typeof createGames>, game: MakerGame) => Promise<unknown>) {
  try {
    const games = createGames();
    const game = await ownGameOr404(games, slug, userId);
    const result = await handle(games, game);
    return result === undefined ? new Response(null, { status: 204, headers: noStore }) : json(result, { headers: noStore });
  } catch (error) {
    if (!(error instanceof GameError)) throw error;
    return json({ problem: error.message, question: error.question, suggestion: error.suggestion }, { status: error.status, headers: noStore });
  }
}

/** One change to what a maker's own game sells or gives, at most 60 a minute. */
export const makerChange = (slug: string, userId: string, change: (game: MakerGame) => Promise<unknown>) =>
  makerRequest(slug, userId, async (_, game) => {
    if (!await mayChange(userId)) throw new GameError(pickSellingWords("en").wait, 429);
    return change(game);
  });
