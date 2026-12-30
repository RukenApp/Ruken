/**
 * Shows an element over everything, an open card included, and lets the rest of the page be used. That is the browser's own popover,
 * which Safari has only from 17.0 on. Ruken is built for 16.4, where a bare modal dialog round the element puts it as high. The page
 * behind is shut away then, so a press outside lands on that dialog (`.rk-on-top`).
 */
const hasPopover = () => "showPopover" in HTMLElement.prototype;
const layers = new WeakMap<HTMLElement, HTMLDialogElement>();

/** `inside` is where the element goes first: a card shuts away what isn't in it. */
export function showOnTop(element: HTMLElement, inside?: Element): void {
  hideOnTop(element);
  inside?.append(element);
  if (hasPopover()) return element.showPopover();
  // A browser that knows the attribute and not the function would hide the element.
  element.removeAttribute("popover");
  const layer = document.createElement("dialog");
  layer.className = "rk-on-top";
  // Escape alone doesn't put it away, so whoever shows the element knows whether it is up.
  layer.addEventListener("cancel", event => event.preventDefault());
  // Safari on an iPhone makes a click only where something listens for one, and a press beside a list closes it by its click.
  layer.addEventListener("click", () => {});
  element.replaceWith(layer);
  layer.append(element);
  layers.set(element, layer);
  layer.showModal();
  // A card that closes stops drawing the layer in it, but the layer would go on shutting the page away.
  layer.parentElement?.closest("dialog")?.addEventListener(
    "close",
    () => {
      if (layers.get(element) === layer) hideOnTop(element);
    },
    { once: true },
  );
}

/** Puts it away again. One that isn't up stays as it is. */
export function hideOnTop(element: HTMLElement): void {
  const layer = layers.get(element);
  if (layer) {
    layers.delete(element);
    layer.close();
    // Its page may have taken it away already.
    if (element.parentNode === layer) layer.replaceWith(element);
    else layer.remove();
  } else if (hasPopover() && element.matches(":popover-open")) element.hidePopover();
}
