import { error } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";
import { staffLoad } from "../../../../../features/staff/staff.ts";
import { caseForStaff } from "../../../../../features/gethelp/gethelp.ts";

export const load: PageServerLoad = async event => {
  event.setHeaders({ "x-robots-tag": "noindex" });
  const view = await staffLoad(event, ({ userId }) => caseForStaff(userId, event.params.id));
  if (!view) error(404);
  return { fullBleed: true, menu: false, topRow: false, view };
};
