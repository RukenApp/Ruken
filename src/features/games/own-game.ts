import { inAsked } from "../../lib/words/asked.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { pickChangesWords } from "../../lib/words/changes/index.ts";
import { GameError, slugProblem } from "./fields.ts";
import type { Hand } from "./ports.ts";

const words = inAsked(pickMakerWords),
  changesWords = inAsked(language => pickChangesWords(language).wrong);

/** Refuses someone who can edit a studio's games what only an Owner does: it happens at once, or it brings in files. */
export function forOwner({ hand }: { hand?: Hand }) {
  if (hand?.edits) throw new GameError(changesWords.owner, 403);
}

export async function ownGameOr404<T extends { makerUserId: string; state: string }>(
  store: { gameForMaker(slug: string, userId: string): Promise<T | null> },
  slug: string,
  userId: string,
): Promise<T> {
  if (slugProblem(slug)) throw new GameError(words.questions.missing, 404);
  const game = await store.gameForMaker(slug, userId);
  if (!game || game.makerUserId !== userId || game.state === "thrown_away")
    throw new GameError(words.questions.missing, 404);
  return game;
}
