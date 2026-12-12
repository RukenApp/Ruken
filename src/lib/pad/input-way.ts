// Which way the person last used: a finger or a mouse, or keys (the gamepad marks itself with `data-pad`). A field holds
// the focus while it is typed in, and browsers count a pressed field as a key's focus, so the fields read this to keep
// the white ring for keys and the pad only (REVIEW.md: a focus ring shows only for keyboard focus). Set on <html> as
// `data-way="pointer"` or `data-way="keys"`.

let watching = false;

/** Starts watching once for the whole page; later calls do nothing. */
export function watchInputWay(): void {
  if (watching || typeof document === "undefined") return;
  watching = true;
  const root = document.documentElement;
  addEventListener("pointerdown", () => (root.dataset.way = "pointer"), { capture: true, passive: true });
  addEventListener("keydown", () => (root.dataset.way = "keys"), { capture: true, passive: true });
}
