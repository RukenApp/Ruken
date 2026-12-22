import type { RequestHandler } from "./$types";
import { heldQueue, noStore, staffLoad } from "../../../../features/staff/staff.ts";

export const GET: RequestHandler = async event =>
  Response.json(await staffLoad(event, "reports", access => heldQueue(access, event.url)), { headers: noStore });
