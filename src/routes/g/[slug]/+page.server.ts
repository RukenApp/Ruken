import { captureException } from "@sentry/sveltekit";
import { helpShut, openThreadId } from "../../../features/gethelp/gethelp.ts";
import { editsAs, ownsAs } from "../../../features/accounts/accounts.ts";
import { gate } from "../../../features/creators/creators.ts";
import { checksMessages } from "../../../features/looks/looks.ts";
import { pageAs } from "../../../features/studios/studios.ts";
import { pageActions } from "../../../features/actions/actions.ts";
import { pickSendWords } from "../../../lib/words/sends/index.ts";
import { reviewsSlot } from "./reviews-slot.server.ts";
import { storeSlot } from "./store-slot.server.ts";
import { talksSlot } from "./talks-slot.server.ts";
import { tileOf } from "../../../features/store/store.ts";
import { isOff } from "../../../lib/hidden.ts";
import { finishFirst } from "../../../lib/server/finish-first.ts";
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
  withBadges(
    await feedOf(locals.root, undefined, locals.viewer?.personId).pageForSlug(slug, ...(await feedViewer(locals))),
    locals,
  );

/**
 * Begins what the page shows beside the game while the game itself is still being read, so nobody waits for one after the other.
 * None of it may leave this page before the game turns out to be one this person can see, and `apart` tells of no fault in it before then.
 */
function begin(slug: string, locals: App.Locals) {
  const { viewer, root } = locals,
    helps = !isOff(root, "help");
  const begun = {
    // First, so that it doesn't wait behind the others for a connection.
    look: isOff(root, "early") ? null : playtests(root).viewOf(slug, viewer),
    behind: feedBehind(slug, locals),
    actions: pageActions(slug, viewer),
    reviews: isOff(root, "reviews") ? null : reviewsSlot(slug, locals),
    talks: isOff(root, "talks") ? null : talksSlot(slug, locals),
    thread: helps && viewer ? openThreadId(viewer, slug) : null,
    noHelp: helps ? helpShut(viewer, slug) : null,
    aiChecks: helps && viewer ? checksMessages(root.looker) : null,
  };
  // This also hears of each one that fails, so none is left unheard.
  finishFirst(Promise.allSettled(Object.values(begun)));
  return begun;
}

/** Whether it is being playtested or still to come. While its maker edits the look, nothing else has asked. */
const lookOf = (begun: ReturnType<typeof begin> | null, slug: string, { root, viewer }: App.Locals) =>
  begun ? begun.look : playtests(root).viewOf(slug, viewer);

/** What people do on the page: their marks, reviews, talks and help. */
async function partsOf(begun: ReturnType<typeof begin>) {
  const [actions, reviews, talks, thread, noHelp, aiChecks] = await Promise.all([
    begun.actions,
    begun.reviews && apart(begun.reviews, null),
    begun.talks && apart(begun.talks, null),
    // While nobody can say whether they have a thread open or may ask, the page doesn't offer help: a second thread could begin.
    begun.thread && apart(begun.thread, undefined),
    begun.noHelp ? apart(begun.noHelp, true) : true,
    begun.aiChecks,
  ]);
  return { actions, reviews, talks, thread: thread ?? null, noHelp: noHelp || thread === undefined, aiChecks };
}
/** Asking its maker for help, which isn't for the maker. */
const helpFor = (
  asks: boolean,
  { thread, noHelp, aiChecks }: Awaited<ReturnType<typeof partsOf>> | typeof NO_PARTS,
) => ({
  openHelpThreadId: asks ? thread : null,
  noHelp,
  aiChecksHelp: asks ? aiChecks : null,
});

/** The store's tile, while the store is in sight. */
const storeOf = (root: App.Locals["root"], ...given: Parameters<typeof storeSlot>) =>
  isOff(root, "store") ? null : storeSlot(...given);
/** Whose fans' clips the page shows, while those are open. */
const fansOf = (root: App.Locals["root"], slug: string) =>
  gate(root, "/api/games/[slug]/fan-clips") ? { fans: slug } : {};
/** Who asks to edit the page's look: the person, by what they are on its team, and never a studio's own right. */
const editorIn = (person: App.Locals["person"], url: URL) => (url.searchParams.get("edit") === "1" ? person : null);
const NO_PARTS = { actions: null, reviews: null, talks: null, thread: null, noHelp: false, aiChecks: null };

export const load: PageServerLoad = async ({ locals, params, parent, request, cookies, url, untrack }) => {
  // Read again each time they come to this address, as the game above is.
  void url.pathname;
  const { slug } = params,
    { viewer, person, root } = locals,
    edits = editorIn(person, url),
    begun = edits ? null : begin(slug, locals);
  // Words that are read again once they are translated leave all of this as it is, with whatever they are doing on the page.
  const { game, languages } = await untrack(parent),
    now = new Date(systemClock.epochMs()),
    ready = game.state === "ready" ? game : null,
    adult = ready?.age === "age_18";
  const result = adult && person && url.searchParams.has("checked") ? await checkResult(person) : undefined;
  const editor = ready && edits ? await themeEditor(slug, editsAs(edits), ownsAs(edits)) : null;
  const soon = !!ready?.released && ready.released > now;
  const early = !!ready && !isOff(root, "early");
  // By a try link they can't use. Its card says the game isn't out, so an old address says nothing once it is.
  const tried =
    early && url.searchParams.has("try") && eligible({ state: "live", releasedAt: ready.released }, now, root.opensAt);
  // The page as players see it. While its maker edits the look, the rest of the page isn't read.
  const shown = ready && !editor ? ready : null;
  const beside = shown && (begun ?? begin(slug, locals));
  const [look, behind, parts, store] = await Promise.all([
    early ? lookOf(beside, slug, locals) : null,
    beside && !adult ? apart(beside.behind, null) : null,
    beside ? partsOf(beside) : NO_PARTS,
    shown && storeOf(root, tileOf, slug, shown.maker, languages, { locals, request, cookies }),
  ]);
  const { actions, reviews, talks } = parts;
  const unseenLabel = behind?.unseen ? pickSendWords(languages).yourTurn.unseenLabel : undefined;
  const asks = !!actions && !actions.own;
  const counts = deeperOpen(root);
  return {
    // The account this was read for, over what the game says above: somebody can switch in another tab before its words are read again.
    ...pageAs(locals),
    counts,
    by: counts ? handedOn(request.headers.get("referer"), url.origin) : null,
    ...(shown && !soon && fansOf(root, slug)),
    ...helpFor(asks, parts),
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
