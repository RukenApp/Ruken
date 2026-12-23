import type { RequestHandler } from "./$types";
import { askLookAgain, noStore, readAppeal } from "../../../features/staff/staff.ts";

export const GET: RequestHandler = event => readAppeal(event);

export const POST: RequestHandler = event => {
  const { request, url } = event;
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  return askLookAgain(event);
};
