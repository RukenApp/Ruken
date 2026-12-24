import { captureException } from "@sentry/sveltekit";
import { reviewsOf } from "../../../features/reviews/reviews.ts";
import { error, redirect } from "@sveltejs/kit";
import { checkResult, gamePage } from "../../../features/games/games.ts";
import { playtests } from "../../../features/playtest/playtest.ts";
import { playerFor } from "../../../features/play/play.ts";
import { ownedCodes, storeOf, storePaymentsOf } from "../../../features/store/store.ts";
import { pickStoreWords } from "../../../lib/words/store/index.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, params, url, parent, setHeaders, getClientAddress }) => {
  setHeaders({ "cache-control": "private, no-store" });
  const { viewer, root } = locals;
  const { slug } = params;
  const screen = { fullBleed: true, menu: false, slug };
  const isPlaytester = !!viewer && (await playtests(root).viewOf(slug, viewer)).action === "play";
  const play = await playerFor(root).startPlay({
    slug, viewer: viewer && { ...viewer, isPlaytester }, clientAddress: getClientAddress(),
  });
  if (!("refused" in play)) {
    // Nothing here may keep someone from their game. What can't be read is left out, or read again while they play.
    const missed = (cause: unknown) => { captureException(cause); return null; };
    const owns = async () => viewer ? ownedCodes(viewer.userId, play.game.id) : [];
    const [{ languages }, result, owned, store] = await Promise.all([
      parent(),
      reviewsOf(viewer, slug, { sort: "helpful", cursor: null }).catch(() => null),
      owns().catch(owns).catch(missed),
      // Ruken's own switch for buying comes with Unit O.
      (async () => storeOf(slug, viewer, { payments: storePaymentsOf(root), paused: false }))().catch(missed),
    ]);
    // A season that is over is in the store only to say so.
    const some = store?.rows.some(row => row.owned || row.paying || !row.over), { extras, whole } = pickStoreWords(languages).playing;
    return { ...screen, play, score: result?.score, owned, extras: some ? { title: extras, whole } : undefined };
  }
  switch (play.refused) {
    case "sign-in":
    case "join":
      return redirect(303, "/" + play.refused + "?next=" + encodeURIComponent(url.pathname));
    case "age-check": {
      const game = await gamePage(slug, viewer);
      if (game.state !== "ready" || !viewer) error(404);
      const initial = url.searchParams.has("checked") ? await checkResult(viewer) : undefined;
      return { ...screen, gate: { marks: game.marks, initial } };
    }
    case "busy": return error(429);
    case "unavailable": return error(503);
    case "not-out": return error(404);
    case "missing": {
      const game = await gamePage(slug, viewer);
      if (game.state === "gone") error(404, { message: "Not Found", gone: game });
      return error(404);
    }
  }
};
