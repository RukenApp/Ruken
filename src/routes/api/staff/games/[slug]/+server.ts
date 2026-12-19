import type { RequestHandler } from "./$types";
import { noStore, staffApi } from "../../../../../features/staff/staff.ts";

export const GET: RequestHandler = event => staffApi(event, false);

export const POST: RequestHandler = event => {
  const { request, url } = event;
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  return staffApi(event, false);
};
