import { error, redirect, type RequestEvent } from "@sveltejs/kit";
import { safeNext } from "../../features/accounts/accounts.ts";
import { createGames, GameError, ownGameOr404 } from "../../features/games/games.ts";

// A failed form action runs the page load again on the same request. Kit accepts each header once.
const marked = new WeakSet<Request>();

export function maker(event: RequestEvent, cacheControl = "no-store") {
  if (!marked.has(event.request)) {
    event.setHeaders({ "cache-control": cacheControl });
    marked.add(event.request);
  }
  const { locals, url } = event;
  if (!locals.viewer) redirect(303, "/sign-in?next=" + encodeURIComponent(safeNext(url.pathname + url.search)));
  return locals.viewer;
}

export async function owned(event: RequestEvent, slug: string, cacheControl?: string) {
  const { userId } = maker(event, cacheControl);
  const games = createGames();
  try {
    return { games, userId, game: await ownGameOr404(games, slug, userId) };
  } catch (e) {
    if (e instanceof GameError && e.status === 404) error(404, e.message);
    throw e;
  }
}

export async function editable(event: RequestEvent) {
  const { game } = await owned(event, event.params.game!);
  if (game.state === "taken_down") error(404);
  return game;
}
