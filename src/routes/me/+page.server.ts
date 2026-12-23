import type { PageServerLoad } from "./$types";
import { readScreen, viewerOf } from "./private.server.ts";
import { storePaymentsOf } from "../../features/store/store.ts";
import { home } from "../../features/you/you.ts";

export const load: PageServerLoad = async event => {
  const viewer = viewerOf(event), { root } = event.locals;
  return { screen: await readScreen(home(viewer, root.opensAt, storePaymentsOf(root).name !== "off")) ?? { load: "failed" as const, recent: [], count: 0, maker: false, owned: null } };
};
