import type { PageServerLoad } from "./$types";
import { rukenMoney, staffLoad } from "../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({ view: await staffLoad(event, "money_see", () => rukenMoney()) });
