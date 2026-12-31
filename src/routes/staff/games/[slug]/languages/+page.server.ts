import type { PageServerLoad } from "./$types";
import { languagesCase, staffLoad } from "../../../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({ view: await staffLoad(event, "to_check", languagesCase) });
