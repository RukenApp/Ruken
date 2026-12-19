import { outgoing } from "../../../features/profiles/profiles.ts";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ params, locals }) => {
  const location = await outgoing(params.link, locals.viewer);
  if (!location || new URL(location).protocol !== "https:") return new Response(null, { status: 404 });
  return new Response(null, { status: 303, headers: { location, "cache-control": "no-store" } });
};
