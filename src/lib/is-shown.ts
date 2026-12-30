/**
 * Whether an element is drawn: it has a box, and with `visibility` it isn't hidden by that property either. It is the browser's own
 * `checkVisibility()`, which Safari has only from 17.4 on. Ruken is built for 16.4, where the boxes say the same.
 */
export function isShown(element: Element, { visibility = false } = {}): boolean {
  // One option under two names: Chrome before 121 knows only the first.
  return (
    (element as Partial<Element>).checkVisibility?.({
      checkVisibilityCSS: visibility,
      visibilityProperty: visibility,
    }) ??
    (element.getClientRects().length > 0 && (!visibility || getComputedStyle(element).visibility === "visible"))
  );
}
