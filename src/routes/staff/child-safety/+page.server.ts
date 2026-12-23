import type { PageServerLoad } from "./$types";
import { caseList, staffLoad } from "../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({ view: await staffLoad(event, "owner", caseList) });
