import { captureException } from "@sentry/sveltekit";
import { broughtBy, gate } from "../../../features/creators/creators.ts";
import { reviewsOf } from "../../../features/reviews/reviews.ts";
import { error, redirect } from "@sveltejs/kit";
import { checkResult, deeperOpen, gamePage, keepWhatBrought, sourceOfPlay } from "../../../features/games/games.ts";
import { countsFor, reportsOpen, saidYesToEvents } from "../../../features/kit/kit.ts";
import { playtests } from "../../../features/playtest/playtest.ts";
import { deviceOf, playerFor } from "../../../features/play/play.ts";
import { ownedCodes, storeOf } from "../../../features/store/store.ts";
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

export const load: PageServerLoad = async ({ locals, params, url, parent, request, setHeaders, getClientAddress }) => {
  setHeaders({ "cache-control": "private, no-store" });
  const { viewer, root } = locals;
  const { slug } = params;
  const screen = { fullBleed: true, menu: false, slug };
  // The post they came from, which nobody reads before the day of its gate.
  const from = gate(root, "brings") ? url.searchParams.get("from") : null;
  // Where they were before sign-in or an age check, which would otherwise be all that the request says.
  const by = deeperOpen(root)
    ? sourceOfPlay(url.searchParams.get("by"), request.headers.get("referer"), url.origin)
    : null;
  const isPlaytester = !!viewer && (await playtests(root).viewOf(slug, viewer)).action === "play";
  const version = versionIn(url.searchParams);
  const play = await playerFor(root).startPlay({
    slug,
    viewer: viewer && { ...viewer, isPlaytester },
    clientAddress: getClientAddress(),
    version,
  });
  // A version that is gone, or that isn't for them, opens the one for everyone. It says nothing of why, so nobody learns there is one for grown-ups.
  const refused = "refused" in play && play.refused;
  if (version && (refused === "missing" || refused === "age-check" || refused === "not-out"))
    redirect(303, playAddress(slug, { from, by }));
  if (!("refused" in play)) {
    // It is kept beside the play, on a connection of its own, and nothing here waits for it.
    if (viewer && from)
      root.runInBackground(() =>
        broughtBy(root, viewer, from, play.session.id).catch(() => {
          captureException(new Error("Who brought a player wasn't kept"));
        }),
      );
    if (viewer && by) {
      const device = deviceOf(request.headers.get("user-agent"));
      root.runInBackground(async () => {
        await keepWhatBrought(play.session.id, by, device);
      });
    }
    const [{ languages }, result] = await Promise.all([
      parent(),
      reviewsOf(viewer, slug, { sort: "helpful", cursor: null }).catch(() => null),
    ]);
    // Nothing here may keep someone from their game. What can't be read in time is read again while they play. These two come last,
    // because a request has one connection, and a slow read would hold the others.
    const missed = (cause: unknown) => {
      captureException(cause);
      return undefined;
    };
    const owns = async () => (viewer ? ownedCodes(viewer.userId, play.game.id) : []);
    const [had, store] = await Promise.all([
      soon(owns().catch(owns)).catch(missed),
      soon((async () => storeOf(slug, viewer, buyingOf(root)))()).catch(missed),
    ]);
    const owned = had ?? store?.rows.filter(row => row.owned).map(row => row.code) ?? null;
    // Null is no store. One that couldn't be read may have something. A season that is over is in the store only to say so.
    const unread = store === undefined,
      some = unread || store?.rows.some(row => row.owned || row.paying || !row.over);
    const { extras, whole } = pickStoreWords(languages).playing;
    // What the page need send of what this game says. The server decides again when it comes.
    const counts = countsFor(play.basis),
      reports = reportsOpen(root) ? { stats: counts, events: counts && saidYesToEvents(locals.consent) } : undefined;
    return {
      ...screen,
      play,
      reports,
      score: result?.score,
      owned,
      extras: some ? { title: extras, whole, unread } : undefined,
    };
  }
  switch (play.refused) {
    case "sign-in":
    case "join":
      return redirect(
        303,
        "/" + play.refused + "?next=" + encodeURIComponent(playAddress(slug, { from, by, version })),
      );
    case "age-check": {
      const game = await gamePage(slug, viewer);
      if (game.state !== "ready" || !viewer) error(404);
      const initial = url.searchParams.has("checked") ? await checkResult(viewer) : undefined;
      return { ...screen, gate: { marks: game.marks, initial, next: playAddress(slug, { from, by, checked: true }) } };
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
};
