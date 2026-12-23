import type { PageServerLoad } from "./$types";
import { readScreen, viewerOf } from "./private.server.ts";
import { storePaymentsOf } from "../../features/store/store.ts";
import { home, ownedRow } from "../../features/you/you.ts";

export const load: PageServerLoad = async event => {
  const viewer = viewerOf(event), { root } = event.locals, buying = storePaymentsOf(root).name !== "off";
  const [screen, bought] = await Promise.all([
    readScreen(home(viewer, root.opensAt)), readScreen(ownedRow(viewer, buying).then(row => ({ row }))),
  ]);
  // When only the store can't be read, the rest shows. The row has no number then, and while nobody can buy there is none, because
  // this person may own nothing.
  const owned = bought ? bought.row : buying ? { count: null } : null;
  return { screen: { ...screen ?? { load: "failed" as const, recent: [], count: 0, maker: false }, owned } };
};
