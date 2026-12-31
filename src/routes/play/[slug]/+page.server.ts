import { captureException } from "@sentry/sveltekit";
import { broughtBy, gate } from "../../../features/creators/creators.ts";
import { reviewsOf } from "../../../features/reviews/reviews.ts";
import { error, redirect } from "@sveltejs/kit";
import { checkResult, deeperOpen, gamePage, keepWhatBrought, sourceOfPlay } from "../../../features/games/games.ts";
import { countsFor, reportsOpen, saidYesToEvents } from "../../../features/kit/kit.ts";
import { playtests } from "../../../features/playtest/playtest.ts";
import { deviceOf, playerFor } from "../../../features/play/play.ts";
import { ownedCodes, storeOf } from "../../../features/store/store.ts";
import { isOff } from "../../../lib/hidden.ts";
import { playAddress, versionIn } from "../../../lib/play-address.ts";
import { pickStoreWords } from "../../../lib/words/store/index.ts";
import { buyingOf } from "../../api/buying.server.ts";
import type { PageServerLoad } from "./$types";

/** The longest a game waits for what its player owns and for its store. */
const READ_MS = 1000;
async function soon<T>(read: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, fail) => {
    timer = setTimeout(() => fail(new Error("The store took too long for a game")), READ_MS);
  });
  try {
    return await Promise.race([read, late]);
  } finally {
    clearTimeout(timer);
  }
}

const screenOf = (slug: string) => ({ fullBleed: true, menu: false, slug });
type Viewer = App.Locals["viewer"];
type AppRoot = App.Locals["root"];

/** Keeps who or what brought a player, beside the play. It has a connection of its own, and nothing waits for it. */
function keepSource(
  root: AppRoot,
  viewer: NonNullable<Viewer>,
  playId: string,
  from: string | null,
  by: ReturnType<typeof sourceOfPlay> | null,
  userAgent: string | null,
) {
  if (from)
    root.runInBackground(() =>
      broughtBy(root, viewer, from, playId).catch(() => {
        captureException(new Error("Who brought a player wasn't kept"));
      }),
    );
  if (by) {
    const device = deviceOf(userAgent);
    root.runInBackground(async () => {
      await keepWhatBrought(playId, by, device);
    });
  }
}

/**
 * What they have from this game's store, and whether it has something for them. Nothing here may keep someone from their game. What
 * can't be read in time is read again while they play. These come last, because a request has one connection, and a slow read would hold the others.
 */
async function whatTheyOwn(root: AppRoot, slug: string, viewer: Viewer, gameId: string) {
  if (isOff(root, "store")) return { owned: [], unread: false, some: false };
  const missed = (cause: unknown) => {
    captureException(cause);
    return undefined;
  };
  const owns = async () => (viewer ? ownedCodes(viewer.userId, gameId) : []);
  const [had, store] = await Promise.all([
    soon(owns().catch(owns)).catch(missed),
    soon((async () => storeOf(slug, viewer, buyingOf(root)))()).catch(missed),
  ]);
  const owned = had ?? store?.rows.filter(row => row.owned).map(row => row.code) ?? null;
  // Null is no store. One that couldn't be read may have something. A season that is over is in the store only to say so.
  const unread = store === undefined;
  return { owned, unread, some: unread || store?.rows.some(row => row.owned || row.paying || !row.over) };
}

type Refused = Extract<Awaited<ReturnType<ReturnType<typeof playerFor>["startPlay"]>>, { refused: unknown }>["refused"];

/** Where someone goes who can't play now, or the check of their age that comes first. */
async function turnedAway(
  refused: Refused | undefined,
  { slug, ...came }: Parameters<typeof playAddress>[1] & { slug: string },
  viewer: Viewer,
  checked: boolean,
) {
  switch (refused) {
    case "sign-in":
    case "join":
      return redirect(303, "/" + refused + "?next=" + encodeURIComponent(playAddress(slug, came)));
    case "age-check": {
      const game = await gamePage(slug, viewer);
      if (game.state !== "ready" || !viewer) error(404);
      const initial = checked ? await checkResult(viewer) : undefined;
      const next = playAddress(slug, { from: came.from, by: came.by, checked: true });
      return { ...screenOf(slug), gate: { marks: game.marks, initial, next } };
    }
    case "busy":
      return error(429);
    case "unavailable":
      return error(503);
    case "not-out":
      return error(404);
    case "missing": {
      const game = await gamePage(slug, viewer);
      if (game.state === "gone") error(404, { message: "Not Found", gone: game });
      return error(404);
    }
  }
}

export const load: PageServerLoad = async ({ locals, params, url, parent, request, setHeaders, getClientAddress }) => {
  setHeaders({ "cache-control": "private, no-store" });
  const { viewer, root } = locals;
  const { slug } = params;
  // The post they came from, which nobody reads before the day of its gate.
  const from = gate(root, "brings") ? url.searchParams.get("from") : null;
  // Where they were before sign-in or an age check, which would otherwise be all that the request says.
  const by = deeperOpen(root)
    ? sourceOfPlay(url.searchParams.get("by"), request.headers.get("referer"), url.origin)
    : null;
  const isPlaytester =
    !!viewer && !isOff(root, "early") && (await playtests(root).viewOf(slug, viewer)).action === "play";
  const version = versionIn(url.searchParams);
  const play = await playerFor(root).startPlay({
    slug,
    viewer: viewer && { ...viewer, isPlaytester },
    clientAddress: getClientAddress(),
    version,
  });
  // A version that is gone, or that isn't for them, opens the one for everyone. It says nothing of why, so nobody learns there is one for grown-ups.
  const refused = "refused" in play ? play.refused : undefined;
  if (version && (refused === "missing" || refused === "age-check" || refused === "not-out"))
    redirect(303, playAddress(slug, { from, by }));
  if (!("refused" in play)) {
    if (viewer) keepSource(root, viewer, play.session.id, from, by, request.headers.get("user-agent"));
    const [{ languages }, result] = await Promise.all([
      parent(),
      isOff(root, "reviews") ? null : reviewsOf(viewer, slug, { sort: "helpful", cursor: null }).catch(() => null),
    ]);
    const { owned, some, unread } = await whatTheyOwn(root, slug, viewer, play.game.id);
    const { extras, whole } = pickStoreWords(languages).playing;
    // What the page need send of what this game says. The server decides again when it comes.
    const counts = countsFor(play.basis),
      reports = reportsOpen(root) ? { stats: counts, events: counts && saidYesToEvents(locals.consent) } : undefined;
    return {
      ...screenOf(slug),
      play,
      reports,
      score: result?.score,
      owned,
      extras: some ? { title: extras, whole, unread } : undefined,
    };
  }
  return turnedAway(play.refused, { slug, from, by, version }, viewer, url.searchParams.has("checked"));
};
