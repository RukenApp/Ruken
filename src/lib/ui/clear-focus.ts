/** Attach to a page with a bar over it: a control that keys or a gamepad reach scrolls clear of the bar. The page sets
 *  `scroll-margin-block` on its controls, which WebKit doesn't always leave by itself. A press by hand moves nothing. */
export function clearFocus(page: HTMLElement): () => void {
  const clear = ({ target }: FocusEvent) => {
    const { way, pad } = document.documentElement.dataset;
    if ((way !== "pointer" || pad === "on") && target instanceof Element && target.matches(":focus-visible"))
      target.scrollIntoView({ block: "nearest" });
  };
  page.addEventListener("focusin", clear);
  return () => page.removeEventListener("focusin", clear);
}
