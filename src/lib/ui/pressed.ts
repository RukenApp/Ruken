// WebKit gives a pressed button no focus, so what opened a card is what was pressed last there. It is kept apart from Card,
// whose code may come only after the press that opens it.
export const last: { button: Element | null } = { button: null };
if (typeof document !== "undefined")
  addEventListener("click", ({ target }) => (last.button = (target as Element).closest("button")), true);
