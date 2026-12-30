import { chicagoDayOf, systemClock, type Clock } from "../../lib/clock.ts";
import type { Viewer } from "../accounts/accounts.ts";
import { visibleAges } from "../games/games.ts";
import { mayPlay } from "../play/play.ts";
import type { StorePayments } from "./ports.ts";
import { shelfOf, type Paused, type Shelf } from "./repository.ts";
import type { BuyStep, Extra, Store } from "./rows.ts";

export { failedStore, pageOf, tileOf } from "./rows.ts";

/** Who holds Ruken's own games, and the games of a maker who left. Neither sells anything. */
const CUSTODIAN = "ruken-custodian";

const sells = (game: Pick<Shelf, "state" | "releasedAt" | "makerUserId">, now: Date) =>
  game.state === "live" && (!game.releasedAt || game.releasedAt <= now) && game.makerUserId !== CUSTODIAN;

/** A press of Pay starts its payment well within this, or never does. A card that was turned down longer ago leaves no doubt. */
const PRESS_MS = 60_000;

/** A pass is sold until its last day ends in Chicago. */
const isOver = ({ lastDay }: Pick<Extra, "lastDay">, now: Date) => lastDay !== null && chicagoDayOf(+now) > lastDay;

/** Whether an extra can be bought at all, by anyone. The store's pages and a purchase both ask this. */
export const onSale = (
  extra: Pick<Extra, "offAt" | "lastDay">,
  game: Pick<Shelf, "state" | "releasedAt" | "makerUserId" | "storeOff">,
  now: Date,
) => sells(game, now) && !game.storeOff && !extra.offAt && !isOver(extra, now);

/**
 * What Buy does for this person. Whoever may play the game may buy its extras, except the one who made it. Playing it
 * as a playtester isn't enough: without a membership they are asked to join.
 */
export function buyStep(state: Store["state"], game: Shelf, viewer: Viewer | null, now: Date): BuyStep {
  if (state !== "open") return "none";
  const play = mayPlay(game, viewer && { ...viewer, isPlaytester: false }, now);
  if ("refused" in play) return play.refused === "missing" || play.refused === "not-out" ? "none" : play.refused;
  if (play.basis === "own_game") return "none";
  // Playing one of Ruken's own games will need no account. Buying always does.
  return viewer ? "card" : "sign-in";
}

/**
 * A game's store as one person sees it. Null is no store at all: buying isn't open yet, and then nothing is even read, or
 * this person can't see the game, or the game sells nothing. `paused` is Ruken's own switch for buying, read only for a store there is.
 */
export async function storeOf(
  slug: string,
  viewer: Viewer | null,
  { payments, paused }: { payments: Pick<StorePayments, "name">; paused: Paused },
  clock: Clock = systemClock,
): Promise<Store | null> {
  if (payments.name === "off") return null;
  const game = await shelfOf(slug, viewer?.userId ?? null),
    now = new Date(clock.epochMs());
  if (!game?.ageRating || !sells(game, now) || !visibleAges(viewer).includes(game.ageRating)) return null;
  const state = game.storeOff ? "store-off" : (await paused()) ? "paused" : "open";
  // After what is on sale comes what this person owns or has started to pay for, though it was taken out or the store is off, and a
  // season that is over, to say so.
  const sold = game.extras.filter(extra => onSale(extra, game, now));
  const shown = [
    ...sold,
    ...game.extras.filter(
      extra => !sold.includes(extra) && (extra.owned || extra.paying || (!extra.offAt && !game.storeOff)),
    ),
  ];
  return {
    state,
    step: buyStep(state, game, viewer, now),
    rows: shown.map(extra => ({
      id: extra.id,
      code: extra.code,
      kind: extra.kind,
      name: extra.name,
      says: extra.says,
      priceCents: extra.priceCents,
      version: extra.version,
      picture: extra.pictureKey && "/media/" + extra.pictureKey,
      lastDay: extra.lastDay,
      owned: extra.owned,
      over: isOver(extra, now),
      paying: extra.paying,
      pressed: !!extra.pressedAt && +now - Date.parse(extra.pressedAt) < PRESS_MS,
    })),
  };
}
