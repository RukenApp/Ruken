import type { PageServerLoad } from "./$types";
import { viewerOf } from "../private.server.ts";
import { preferences } from "../../../features/you/you.ts";
import { accountsOf } from "../../../features/accounts/accounts.ts";

export const load: PageServerLoad = async event => {
  const viewer = viewerOf(event);
  const { root, consent } = event.locals;
  const { teen, learning, parent } = await accountsOf(root).settings(viewer.userId, consent, null);
  return {
    screen: {
      personal: learning,
      parent: teen ? parent : null,
      chips: !teen || parent === "yes" ? await preferences(viewer, (await event.parent()).languages) : [],
    },
  };
};
