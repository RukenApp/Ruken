import { deskRoom, staffLoad } from "../../../features/staff/staff.ts";
import type { PageServerLoad } from "./$types";

/** The rooms come with the frame. */
export const load: PageServerLoad = async event => ({ desk: await staffLoad(event, "every_job", deskRoom) });
