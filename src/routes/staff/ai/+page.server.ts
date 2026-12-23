import type { PageServerLoad } from "./$types";
import { ourAi, staffLoad } from "../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({ view: await staffLoad(event, "spot_checks", ourAi) });
