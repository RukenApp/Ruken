import type { LayoutServerLoad } from "./$types";

/** Each public page holds one person's language and cookie choices, so none is kept for anyone else. */
export const load: LayoutServerLoad = ({ setHeaders }) => {
  setHeaders({ "cache-control": "private, no-store" });
  return { topRow: false, menu: false, sideMenu: true };
};
