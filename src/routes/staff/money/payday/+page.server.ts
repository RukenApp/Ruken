import type { PageServerLoad } from "./$types";
import { paydayRoom, staffLoad } from "../../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({ view: await staffLoad(event, "money_see", access => paydayRoom(access, event.url.searchParams.get("list"))) });
