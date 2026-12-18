import type { RequestHandler } from "@sveltejs/kit";
import { membershipOf } from "../../../features/membership/membership.ts";

export const POST: RequestHandler = async ({ request, locals }) =>
  new Response(null, { status: await membershipOf(locals.root).webhook(request) ? 200 : 401 });
