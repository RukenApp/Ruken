import type { PageServerLoad } from "./$types";
import { questionsRoom, staffLoad } from "../../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({ view: await staffLoad(event, "money_see", questionsRoom) });
