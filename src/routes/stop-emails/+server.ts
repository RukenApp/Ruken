import { redirect } from "@sveltejs/kit";
import { listOf, PICKED_AT, readStop, stopNews } from "../../features/notices/notices.ts";
import type { RequestHandler } from "./$types";

/** The mail app's own Unsubscribe button. The address itself is the proof, so nobody signs in, and no cookie is read. */
export const POST: RequestHandler = async ({ url, locals }) => {
  const stop = readStop(url, locals.root.stops.key);
  if (stop) await stopNews(stop);
  return new Response(null, { status: stop ? 200 : 400, headers: { "cache-control": "no-store" } });
};

/** Opened as a page it changes nothing, because scanners open every address in a mail. It leads to the choices. */
export const GET: RequestHandler = ({ url }) => redirect(303, PICKED_AT[listOf(url) ?? "player"]);
