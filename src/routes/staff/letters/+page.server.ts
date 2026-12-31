import type { PageServerLoad } from "./$types";
import { letterList, staffLoad } from "../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({ view: await staffLoad(event, "letters", letterList) });
