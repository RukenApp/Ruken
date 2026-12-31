import { captureException } from "@sentry/sveltekit";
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

/** A part of the page that the rest stands without. One that can't be read is told of, and `instead` takes its place. */
const apart = <T, U>(part: Promise<T>, instead: U): Promise<T | U> =>
  part.catch((cause: unknown) => {
    captureException(cause);
    return instead;
  });

/** The feed that starts with this game, behind its page. */
const feedBehind = async (slug: string, locals: App.Locals) =>
  withBadges(await feedOf(locals.root).pageForSlug(slug, ...(await feedViewer(locals))), locals);

/** What people do on the page: their marks, reviews, talks and help. */
async function partsOf(slug: string, locals: App.Locals) {
  const { viewer, root } = locals;
  const [actions, reviews, talks, thread, noHelp, aiChecks] = await Promise.all([
    pageActions(slug, viewer),
    apart(reviewsSlot(slug, locals), null),
    apart(talksSlot(slug, locals), null),
    // While nobody can say whether they have a thread open or may ask, the page doesn't offer help: a second thread could begin.
    apart(viewer ? openThreadId(viewer, slug) : Promise.resolve(null), undefined),
    apart(helpShut(viewer, slug), true),
    viewer ? checksMessages(root.looker) : null,
  ]);
  return { actions, reviews, talks, thread: thread ?? null, noHelp: noHelp || thread === undefined, aiChecks };
}
const NO_PARTS = { actions: null, reviews: null, talks: null, thread: null, noHelp: false, aiChecks: null };

export const load: PageServerLoad = async ({ locals, params, parent, request, cookies, url }) => {
  const { game, languages } = await parent(),
    { slug } = params,
    { viewer, root } = locals,
    now = new Date(systemClock.epochMs()),
    ready = game.state === "ready" ? game : null,
    adult = ready?.age === "age_18";
  const result = adult && viewer && url.searchParams.has("checked") ? await checkResult(viewer) : undefined;
  const editor =
    ready && viewer && url.searchParams.get("edit") === "1"
      ? await themeEditor(slug, editsAs(viewer), ownsAs(viewer))
      : null;
  const soon = !!ready?.released && ready.released > now;
  // By a try link they can't use. Its card says the game isn't out, so an old address says nothing once it is.
  const tried =
    url.searchParams.has("try") &&
    !!ready &&
    eligible({ state: "live", releasedAt: ready.released }, now, root.opensAt);
  // The page as players see it. While its maker edits the look, the rest of the page isn't read.
  const shown = ready && !editor ? ready : null;
  const [look, behind, parts, store] = await Promise.all([
    ready && playtests(root).viewOf(slug, viewer),
    shown && !adult ? apart(feedBehind(slug, locals), null) : null,
    shown ? partsOf(slug, locals) : NO_PARTS,
    shown && storeSlot(tileOf, slug, shown.maker, languages, { locals, request, cookies }),
  ]);
  const { actions, reviews, talks, thread, noHelp, aiChecks } = parts;
  const unseenLabel = behind?.unseen ? pickSendWords(languages).yourTurn.unseenLabel : undefined;
  const asks = !!actions && !actions.own;
  const fans = !!shown && !soon && gate(root, "/api/games/[slug]/fan-clips");
  const counts = deeperOpen(root);
  return {
    counts,
    by: counts ? handedOn(request.headers.get("referer"), url.origin) : null,
    ...(fans && { fans: slug }),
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
    staff: !!viewer?.isStaff,
  };
};
