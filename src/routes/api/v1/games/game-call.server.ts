import type { RequestEvent } from "@sveltejs/kit";
import { createGames, ownGameOr404, type MakerGame } from "../../../../features/games/games.ts";
import { emptyFolder } from "../../../../features/record/record.ts";
import { api, maker } from "../api.server.ts";
import { gameSlug, gameView, readGame } from "./game-view.server.ts";

export interface GameCall {
  event: RequestEvent;
  caller: Awaited<ReturnType<typeof maker>>;
  service: ReturnType<typeof createGames>;
  game: MakerGame;
  userId: string;
}

export function onGame(run: (call: GameCall) => Promise<Response | { slug: string } | void>,
  validate?: (event: RequestEvent) => Response | null) {
  return api(async event => {
    const error = validate?.(event);
    if (error) return error;
    const caller = await maker(event);
    const { userId } = caller;
    const service = createGames();
    const game = await ownGameOr404(service, gameSlug(event.params.game), userId);
    const result = await run({ event, caller, userId, service, game });
    if (result instanceof Response) return result;
    return Response.json(gameView(await readGame(result?.slug ?? game.slug, userId)));
  });
}

export async function cleanUp(files: App.Locals["root"]["files"], keys: string[]) {
  for (const key of keys) {
    if (key.endsWith("/")) await emptyFolder(files, key);
    else await files.delete(key);
  }
}
