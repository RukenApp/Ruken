import { captureException } from "@sentry/sveltekit";
import { error, redirect, type RequestEvent } from "@sveltejs/kit";
import { safeNext } from "../../features/accounts/accounts.ts";
import { GameError, gamesBy, ownGameOr404, type MakerGame } from "../../features/games/games.ts";
import { earnedByExtra, moneyOn } from "../../features/money/money.ts";
import { storeIsOff, storePaymentsOf } from "../../features/store/store.ts";
import { handOf } from "../../features/studios/studios.ts";
import type { Closed } from "../../features/studio/studio.ts";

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
  const games = gamesBy(handOf(event.locals.person?.userId, event.locals.studio));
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

/** What a room says someone earned. Null while nobody can be paid, and the rest of the room still shows when it can't be read. */
export async function earned<T>({ root }: App.Locals, read: () => Promise<T>): Promise<T | "failed" | null> {
  if (!moneyOn(root)) return null;
  try {
    return await read();
  } catch (cause) {
    // What the database says can hold amounts, so only the kind of it is told.
    captureException(new Error("What was earned didn't load: " + (cause instanceof Error ? cause.name : "unknown")));
    return "failed";
  }
}

/** What each extra made its maker, who alone opens these rooms, by its id. Nothing when it can't be said. */
export async function earnedPerExtra(
  locals: App.Locals,
  game: MakerGame,
  extras: readonly { sold: number }[],
): Promise<Record<string, number>> {
  if (!extras.some(({ sold }) => sold)) return {};
  const yours = await earned(locals, () => earnedByExtra(game, game.makerUserId));
  return yours === "failed" || !yours ? {} : yours;
}

/** Why no player sees what a game sells now: its maker took the game off, Ruken turned its store off, or nobody can buy on Ruken yet.
    Nothing for a game Ruken took down: the game is the reason, and none of these would open its store. */
export async function storeClosed(
  { root }: App.Locals,
  { id, state }: Pick<MakerGame, "id" | "state">,
): Promise<Closed> {
  if (state === "taken_down") return null;
  if (state === "taken_off") return "gameOff";
  return (await storeIsOff(id)) ? "ruken" : storePaymentsOf(root).name === "off" ? "notOpen" : null;
}
