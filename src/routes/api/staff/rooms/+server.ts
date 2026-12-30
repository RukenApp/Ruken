import type { RequestHandler } from "./$types";
import { noStore, roomCounts, staffLoad } from "../../../../features/staff/staff.ts";

/** What waits in each room, for the list of rooms after a press. */
export const GET: RequestHandler = async event =>
  Response.json(await staffLoad(event, "every_job", roomCounts), { headers: noStore });
