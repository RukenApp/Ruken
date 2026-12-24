import type { RequestHandler } from "./$types";
import { happenedTo, noStore, staffLoad } from "../../../../../../features/staff/staff.ts";

export const GET: RequestHandler = async event =>
  Response.json(await staffLoad(event, "look_up", access => happenedTo(access, event.params.id)), { headers: noStore });
