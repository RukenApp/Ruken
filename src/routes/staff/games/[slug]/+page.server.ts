import type { PageServerLoad } from "./$types";
import { staffLoad, review } from "../../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({ fullBleed: true, menu: false, topRow: false, view: await staffLoad(event, "to_check", review) });
