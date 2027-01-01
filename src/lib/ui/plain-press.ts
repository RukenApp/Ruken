/** For a link that the page opens its own way. A press meant for a new tab or window, and one the browser makes without a script, stay the browser's. */
export const plainPress =
  <Node extends HTMLElement>(open?: (event: MouseEvent & { currentTarget: Node }) => void) =>
  (event: MouseEvent & { currentTarget: Node }) => {
    if (!open || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    open(event);
  };
