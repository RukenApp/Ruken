// Which press leads to a page, and which page couldn't be asked for (OnTheWay.svelte).

/** The address of the page on Ruken that this press on a link leads to. */
export function linkPressed(event: MouseEvent, here: string): string | undefined {
  if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
    return;
  const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
  if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
  // Kit leaves these to the browser, which shows its own way of loading.
  if (link.closest("[data-sveltekit-reload]") || /\bexternal\b/.test(link.rel)) return;
  const [to, from] = [new URL(link.href, here), new URL(here)];
  if (to.origin !== from.origin || to.pathname + to.search === from.pathname + from.search) return;
  return to.pathname + to.search + to.hash;
}

/**
 * The page whose ask got lost: null when this is another failure, undefined when it can't be told which page. Safari names no
 * address, so there it is the link that was pressed.
 */
export function lostAddress(reason: unknown, pressed: string | undefined): string | undefined | null {
  const said = reason instanceof Error ? reason.message : "";
  const asked = /https?:\/\/[^\s/]+(\/\S*?)__route\.js/.exec(said)?.[1];
  if (!asked) return said.includes("Importing a module script failed") ? pressed : null;
  const path = asked.replace(/(?<=.)\/$/, "");
  // What was pressed has the search as well.
  return pressed?.split(/[?#]/)[0] === path ? pressed : path;
}

/**
 * A page that only writes its own plain address into the history, as a game's does, goes nowhere: what was pressed there is still on
 * its way. It may have been opened with a search, which that address leaves out. With one, it opens something, as the store does.
 */
export function staysOn({ type, from, to }: { type: string | null; from: Place | null; to: Place | null }): boolean {
  return type === "goto" && !!from && !!to && from.url.pathname === to.url.pathname && !to.url.search;
}
type Place = { url: URL };
