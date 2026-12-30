import { helpShut, openThreadId } from "../../../features/gethelp/gethelp.ts";
import { editsAs, ownsAs } from "../../../features/accounts/accounts.ts";
import { gate } from "../../../features/creators/creators.ts";
import { checksMessages } from "../../../features/looks/looks.ts";
import { pageActions } from "../../../features/actions/actions.ts";
import { pickSendWords } from "../../../lib/words/sends/index.ts";
import { reviewsSlot } from "./reviews-slot.server.ts";
import { storeSlot } from "./store-slot.server.ts";
import { talksSlot } from "./talks-slot.server.ts";
import { tileOf } from "../../../features/store/store.ts";
import { systemClock } from "../../../lib/clock.ts";
import { eligible, playtests } from "../../../features/playtest/playtest.ts";
import { feedViewer, withBadges } from "../../feed/viewer.server.ts";
import { feedOf } from "../../../features/feed/feed.ts";
import { checkResult, deeperOpen, handedOn, themeEditor } from "../../../features/games/games.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, params, parent, request, cookies, url }) => {
  const { game, languages } = await parent();
  const adult = game.state === "ready" && game.age === "age_18";
  const result =
    adult && locals.viewer && url.searchParams.has("checked") ? await checkResult(locals.viewer) : undefined;
  const editor =
    game.state === "ready" && locals.viewer && url.searchParams.get("edit") === "1"
      ? await themeEditor(params.slug, editsAs(locals.viewer), ownsAs(locals.viewer))
      : null;
  const first = async () =>
    withBadges(await feedOf(locals.root).pageForSlug(params.slug, ...(await feedViewer(locals))), locals);
  const now = new Date(systemClock.epochMs());
  const soon = game.state === "ready" && !!game.released && game.released > now;
  // By a try link they can't use. Its card says the game isn't out, so an old address says nothing once it is.
  const tried =
    url.searchParams.has("try") &&
    game.state === "ready" &&
    eligible({ state: "live", releasedAt: game.released }, now, locals.root.opensAt);
  const [look, behind, actions, reviews, talks, thread, noHelp, aiChecks, store] = await Promise.all([
    game.state === "ready" ? playtests(locals.root).viewOf(params.slug, locals.viewer) : null,
    game.state === "ready" && !editor && !adult ? first() : null,
    game.state === "ready" && !editor ? pageActions(params.slug, locals.viewer) : null,
    game.state === "ready" && !editor ? reviewsSlot(params.slug, locals) : null,
    game.state === "ready" && !editor ? talksSlot(params.slug, locals) : null,
    game.state === "ready" && !editor && locals.viewer ? openThreadId(locals.viewer, params.slug) : null,
    game.state === "ready" && !editor ? helpShut(locals.viewer, params.slug) : false,
    game.state === "ready" && !editor && locals.viewer ? checksMessages(locals.root.looker) : null,
    game.state === "ready" && !editor
      ? storeSlot(tileOf, params.slug, game.maker, languages, { locals, request, cookies })
      : null,
  ]);
  const unseenLabel = behind?.unseen ? pickSendWords(languages).yourTurn.unseenLabel : undefined;
  const asks = !!actions && !actions.own;
  const fans = game.state === "ready" && !editor && !soon && gate(locals.root, "/api/games/[slug]/fan-clips");
  const counts = deeperOpen(locals.root);
  return {
    counts,
    by: counts ? handedOn(request.headers.get("referer"), url.origin) : null,
    ...(fans && { fans: params.slug }),
    openHelpThreadId: asks ? thread : null,
    noHelp,
    aiChecksHelp: asks ? aiChecks : null,
    editor,
    first: behind,
    unseenLabel,
    result,
    look,
    tried,
    soon,
    now,
    actions,
    reviews,
    talks,
    storeTile: store,
    staff: !!locals.viewer?.isStaff,
  };
};
