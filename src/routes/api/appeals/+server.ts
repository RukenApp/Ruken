import type { RequestHandler } from "./$types";
import { askLookAgain, noStore, readAppeal } from "../../../features/staff/staff.ts";
import { fromHere } from "../../../lib/server/from-here.ts";

async function personal(answer: Promise<Response>) {
  const response = await answer;
  response.headers.set("cache-control", noStore["cache-control"]);
  return response;
}

export const GET: RequestHandler = event => personal(readAppeal(event));

export const POST: RequestHandler = fromHere(event => {
  return personal(askLookAgain(event));
});
