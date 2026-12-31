// One page follows another as in an app (owner, 2026-12-29 15:58 UTC): moves.css draws it. The browser holds a picture of the
// old page while Kit puts the new one in, so everything is in its place from the start. A browser that can't just changes page.
import { onNavigate } from "$app/navigation";
import { holdClips, takeFrame } from "../../lib/ui/held-clips.ts";
import { moves } from "../../lib/ui/moves.ts";
import { hasOwnMove } from "./own-moves.ts";

export function movePages() {
  // Until the browser has its picture of the old page, the next page waits. One asked for meanwhile waits behind it, or the
  // earlier page would be drawn over the later one.
  let started: Promise<void> | undefined;
  // The page on its way in. Pressed meanwhile, Back leaves that one, though Kit still says it leaves the page before it.
  let coming: string | undefined;
  onNavigate(navigation => {
    const { from, to, shallow, complete } = navigation;
    if (shallow || !from || !to) {
      coming = undefined;
      return started;
    }
    const comes = to.url.pathname,
      // The page on its way in, asked for again, still leaves the one before it.
      leaves = coming && coming !== comes ? coming : from.url.pathname;
    coming = comes;
    complete.then(
      () => (coming = undefined),
      () => {},
    );
    // A frame kept from an earlier visit is out of date, however the feed is left.
    if (leaves.startsWith("/feed")) takeFrame();
    // Safari draws its own move for a swipe back.
    if (navigation.type === "popstate" && navigation.event.hasUAVisualTransition) return started;
    const held =
      leaves !== comes && !(leaves.startsWith("/feed") && comes.startsWith("/feed")) ? holdClips(complete) : undefined;
    // Each waits behind the one before, also for its clips: Kit draws both, and the later one must be drawn last.
    const before = Promise.all([started, held]).then(() => {});
    if (hasOwnMove(leaves, comes) || !document.startViewTransition || !moves()) return (started = before);
    const move = () =>
      new Promise<void>(go => {
        document.documentElement.dataset.going = navigation.type === "popstate" && navigation.delta < 0 ? "back" : "on";
        // Settings is a card over an empty page, which may open only once its screen is in.
        document.documentElement.toggleAttribute(
          "data-cards",
          [leaves, comes].some(path => path.startsWith("/settings")),
        );
        const pages = document.startViewTransition(() => {
          // A card that is there from the start comes in with its page (Card.svelte).
          const arrived = () => document.documentElement.toggleAttribute("data-arriving", false);
          document.documentElement.toggleAttribute("data-arriving", true);
          go();
          complete.then(arrived, arrived);
          return complete;
        });
        // Another page asked for meanwhile, or a hidden window, ends the move early. The page is there either way.
        const early = () => {};
        pages.ready.catch(early);
        pages.updateCallbackDone.catch(early);
        pages.finished.catch(early);
      });
    // A move that fails must not hold up its page, or any after it.
    return (started = before.then(move).catch(() => {}));
  });
}
