import type { PageServerLoad } from "./$types";
import { numbersRoom, staffLoad } from "../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({
  view: await staffLoad(event, "owner", () => numbersRoom()),
});
