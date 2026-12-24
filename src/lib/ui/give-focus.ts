import { tick } from "svelte";

/** Gives the focus to `to` after the page has changed, as when a card closes and what was behind it can be used again.
 *  While any stylesheet is still on its way, WebKit's `focus()` goes by the styles it worked out before the change and
 *  refuses what was shut away then, with no error. Reading the layout makes it work them out first. */
export function giveFocus(to: HTMLElement | null | undefined, options?: FocusOptions): void {
  to?.getBoundingClientRect();
  to?.focus(options);
  if (!options?.preventScroll && to && to.ownerDocument?.activeElement === to)
    to.scrollIntoView?.({ block: "nearest", inline: "nearest" });
}

/** The same once the page has changed, and only when what had the focus is gone or shut away: a button that was pressed and has nothing left to do. */
export async function giveLostFocus(to: () => HTMLElement | null | undefined): Promise<void> {
  await tick();
  const at = document.activeElement;
  if (!at || at === document.body || at.closest("dialog:not([open])")) giveFocus(to());
}
