import { json } from "@sveltejs/kit";
import {
  GameError,
  gamesBy,
  mayChange,
  mayUpload,
  ownGameOr404,
  type MakerGame,
} from "../../../../features/games/games.ts";
import { handOf } from "../../../../features/studios/studios.ts";
import { asked, inAsked } from "../../../../lib/words/asked.ts";
import { pickHelperWords } from "../../../../lib/words/helpers/index.ts";
import { pickMakerWords } from "../../../../lib/words/maker/index.ts";
import { pickSellingWords } from "../../../../lib/words/selling/index.ts";
import { noStore } from "../../../../lib/server/from-here.ts";

export { noStore };

export { noStore as makerHeaders };
const words = inAsked(pickMakerWords);

/** The most a maker's answers take up, by far. A file never comes through here. */
const MOST_BYTES = 1_000_000;

export async function bodyOf(request: Request): Promise<Record<string, unknown>> {
  if (Number(request.headers.get("content-length")) > MOST_BYTES) throw new GameError(words.questions.invalid, 413);
  const data: unknown = await request.json().catch(() => null);
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new GameError(words.questions.invalid);
  return data as Record<string, unknown>;
}

/** One thing done to a game by whoever is signed in, for themselves or for the studio that made it. */
export async function makerRequest(
  slug: string,
  { viewer, person, studio }: App.Locals,
  handle: (games: ReturnType<typeof gamesBy>, game: MakerGame) => Promise<unknown>,
) {
  try {
    const games = gamesBy(handOf(person?.userId, studio));
    const game = await ownGameOr404(games, slug, viewer!.userId);
    const result = await handle(games, game);
    return result === undefined
      ? new Response(null, { status: 204, headers: noStore })
      : json(result, { headers: noStore });
  } catch (error) {
    if (!(error instanceof GameError)) throw error;
    return json(
      { problem: error.message, question: error.question, suggestion: error.suggestion },
      { status: error.status, headers: noStore },
    );
  }
}

/** One change to what a maker's own game sells or gives, at most 60 a minute. */
export const makerChange = (slug: string, locals: App.Locals, change: (game: MakerGame) => Promise<unknown>) =>
  makerRequest(slug, locals, async (_, game) => {
    if (!(await mayChange(locals.viewer!.userId))) throw new GameError(pickSellingWords(asked()).wait, 429);
    return change(game);
  });

/** One file sent to a game, at most 60 an hour. */
export const makerUpload = (slug: string, locals: App.Locals, upload: (game: MakerGame) => Promise<unknown>) =>
  makerRequest(slug, locals, async (_, game) => {
    if (!(await mayUpload(locals.viewer!.userId))) throw new GameError(pickHelperWords(asked()).wrong.many, 429);
    return upload(game);
  });
