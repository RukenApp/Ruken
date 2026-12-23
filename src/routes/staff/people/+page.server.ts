import type { PageServerLoad } from "./$types";
import { staffLoad, teamRoom } from "../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({ view: await staffLoad(event, "staff_room", teamRoom) });
