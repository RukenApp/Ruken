import type { PageServerLoad } from "./$types";
import { staffLoad, reportList } from "../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({ fullBleed: true, menu: false, topRow: false, view: await staffLoad(event, "reports", reportList) });
