// One page follows another as in an app (owner, 2026-12-29 15:58 UTC): moves.css draws it. The browser holds a picture of the
// old page while Kit puts the new one in, so everything is in its place from the start. A browser that can't just changes page.
import { onNavigate } from "$app/navigation";
import { holdClips } from "../../lib/ui/held-clips.ts";
import { moves } from "../../lib/ui/moves.ts";
import { hasOwnMove } from "./own-moves.ts";

export function movePages() {
  // Until the browser has its picture of the old page, the next page waits. One asked for meanwhile waits behind it, or the
  // earlier page would be drawn over the later one.
  let started: Promise<void> | undefined;
  onNavigate(navigation => {
    const { from, to, shallow, complete } = navigation;
    if (shallow || !from || !to) return started;
    // Safari draws its own move for a swipe back.
    if (navigation.type === "popstate" && navigation.event.hasUAVisualTransition) return started;
    const [leaves, comes] = [from.url.pathname, to.url.pathname];
    const held =
      leaves !== comes && !(leaves.startsWith("/feed") && comes.startsWith("/feed")) ? holdClips(complete) : undefined;
    if (hasOwnMove(leaves, comes) || !document.startViewTransition || !moves())
      return held ? Promise.all([held, started]).then(() => {}) : started;
    document.documentElement.dataset.going = navigation.type === "popstate" && navigation.delta < 0 ? "back" : "on";
    // Settings is a card over an empty page, which may open only once its screen is in.
    document.documentElement.toggleAttribute(
      "data-cards",
      [from, to].some(({ url }) => url.pathname.startsWith("/settings")),
    );
    const move = () =>
      new Promise<void>(go => {
        const pages = document.startViewTransition(() => {
          go();
          return complete;
        });
        // Another page asked for meanwhile, or a hidden window, ends the move early. The page is there either way.
        const early = () => {};
        pages.ready.catch(early);
        pages.updateCallbackDone.catch(early);
        pages.finished.catch(early);
      });
    return (started = held ? held.then(move) : move());
  });
}
