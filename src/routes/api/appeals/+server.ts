import type { RequestHandler } from "./$types";
import { askLookAgain, noStore, readAppeal } from "../../../features/staff/staff.ts";

async function personal(answer: Promise<Response>) {
  const response = await answer;
  response.headers.set("cache-control", noStore["cache-control"]);
  return response;
}

export const GET: RequestHandler = event => personal(readAppeal(event));

export const POST: RequestHandler = event => {
  const { request, url } = event;
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  return personal(askLookAgain(event));
};
