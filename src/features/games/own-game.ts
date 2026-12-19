import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { GameError, slugProblem } from "./fields.ts";

const words = pickMakerWords("en");

export async function ownGameOr404<T extends { makerUserId: string; state: string }>(
  store: { gameForMaker(slug: string, userId: string): Promise<T | null> }, slug: string, userId: string,
): Promise<T> {
  if (slugProblem(slug)) throw new GameError(words.questions.missing, 404);
  const game = await store.gameForMaker(slug, userId);
  if (!game || game.makerUserId !== userId || game.state === "thrown_away") throw new GameError(words.questions.missing, 404);
  return game;
}
