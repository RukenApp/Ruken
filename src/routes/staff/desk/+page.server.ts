import { staffLoad } from "../../../features/staff/staff.ts";
import type { PageServerLoad } from "./$types";

/** The rooms come with the frame. Everything else on the Desk is Unit J's. */
export const load: PageServerLoad = event => staffLoad(event, "every_job", () => ({}));
