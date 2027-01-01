import type { RequestHandler } from "./$types";
import { stopNews, stopOf } from "../../../../features/notices/notices.ts";
import { empty, noStore } from "../../../../lib/server/from-here.ts";

/** A mail app calls it when someone presses Unsubscribe there (RFC 8058). The address is the proof, so it asks for nothing else. */
export const POST: RequestHandler = async ({ locals, params }) => {
  const stop = stopOf(locals.root, params.token);
  if (!stop) return empty(404);
  await stopNews(stop);
  return empty(200);
};

/** An older mail app opens the same address instead. That only asks, because some look at every link before the person does. */
export const GET: RequestHandler = ({ params }) =>
  new Response(null, {
    status: 303,
    headers: { ...noStore, location: "/stop-emails/" + encodeURIComponent(params.token) },
  });
