import { shellOf, staffLoad, STAFF_SIGN_IN } from "../../features/staff/staff.ts";
import type { LayoutServerLoad } from "./$types";

const pages = Object.keys(import.meta.glob("./*/+page.server.ts")).map(path => "/staff/" + path.split("/")[1]);
const shell = shellOf(pages),
  frame = { fullBleed: true, menu: false, topRow: false };

/** The room list round every staff page. The door has none, since nobody is through it yet. */
export const load: LayoutServerLoad = async event => {
  if (event.route.id === STAFF_SIGN_IN) return { ...frame, shell: null };
  return { ...frame, shell: await staffLoad(event, "every_job", shell) };
};
