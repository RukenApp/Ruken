import type { RequestHandler } from "@sveltejs/kit";
import { forgetPulse } from "../../../../features/play/play.ts";

/** Has this server count who plays now anew, for a journey that has just written who does. It isn't there in production. */
export const DELETE: RequestHandler = ({ locals }) => {
  if (locals.root.auth.production) return new Response(null, { status: 404 });
  forgetPulse();
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
};
