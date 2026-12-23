/** Gives the focus to `to` after the page has changed, as when a card closes and what was behind it can be used again.
 *  While any stylesheet is still on its way, WebKit's `focus()` goes by the styles it worked out before the change and
 *  refuses what was shut away then, with no error. Reading the layout makes it work them out first. */
export function giveFocus(to: HTMLElement | null | undefined, options?: FocusOptions): void {
  to?.getBoundingClientRect();
  to?.focus(options);
}
