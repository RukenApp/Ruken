import type { PageServerLoad } from "./$types";
import { letterPage, staffLoad } from "../../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({
  view: await staffLoad(event, "letters", () => letterPage(event.params.id)),
});
