import type { PageServerLoad } from "./$types";
import { staffLoad, reportList } from "../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({ view: await staffLoad(event, "reports", reportList) });
