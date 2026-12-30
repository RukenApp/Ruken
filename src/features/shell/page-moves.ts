// One page follows another as in an app (owner, 2026-12-29 15:58 UTC): moves.css draws it. The browser holds a picture of the
// old page while Kit puts the new one in, so everything is in its place from the start. A browser that can't just changes page.
import { onNavigate } from "$app/navigation";
import { moves } from "../../lib/ui/moves.ts";
import { hasOwnMove } from "./own-moves.ts";

export function movePages() {
  onNavigate(navigation => {
    const { from, to, shallow, complete } = navigation;
    if (shallow || !from || !to || hasOwnMove(from.url.pathname, to.url.pathname)) return;
    if (!document.startViewTransition || !moves()) return;
    document.documentElement.dataset.going = navigation.type === "popstate" && navigation.delta < 0 ? "back" : "on";
    // Settings is a card over an empty page, which may open only once its screen is in.
    document.documentElement.toggleAttribute(
      "data-cards",
      [from, to].some(({ url }) => url.pathname.startsWith("/settings")),
    );
    return new Promise<void>(go => {
      const move = document.startViewTransition(() => {
        go();
        return complete;
      });
      // Another page asked for meanwhile, or a hidden window, ends the move early. The page is there either way.
      const early = () => {};
      move.ready.catch(early);
      move.updateCallbackDone.catch(early);
      move.finished.catch(early);
    });
  });
}
