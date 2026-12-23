import type { LayoutServerLoad } from "./$types";

/** A visitor sees a wrong address in the public pages' frame, so the app's own rows stay away. */
export const load: LayoutServerLoad = ({ locals }) =>
  locals.viewer ? {} : { topRow: false, menu: false, sideMenu: true };
