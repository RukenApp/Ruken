import type { PageServerLoad } from "./$types";
import { openedCase, staffLoad } from "../../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({
  view: await staffLoad(event, "owner", access => openedCase(access, event.params.id, event.locals.root.files)) });
