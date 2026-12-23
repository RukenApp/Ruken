import type { PageServerLoad } from "./$types";
import { practiceRoom, staffLoad } from "../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({ view: await staffLoad(event, "every_job", practiceRoom) });
