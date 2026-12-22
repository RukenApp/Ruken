import type { RequestHandler } from "@sveltejs/kit";
import { staffDoor } from "../../../features/staff/staff.ts";
import { hasJobSecret } from "../../../lib/server/job-secret.ts";

/** The Owner's lost phone, run by hand. It resets the Owner's code app and nobody else's. */
export const POST: RequestHandler = async ({ request, locals }) => {
  if (!hasJobSecret(request, locals.root.jobs.secret)) return new Response(null, { status: 404 });
  const reset = await staffDoor(locals.root).resetOwner();
  return Response.json({ reset }, { status: reset ? 200 : 409, headers: { "cache-control": "no-store" } });
};
