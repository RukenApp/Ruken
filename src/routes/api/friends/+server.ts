import type { RequestHandler } from "./$types";
import { empty, noStore } from "../../../features/actions/actions.ts";
import { friendsOf } from "../../../features/sends/sends.ts";

export const GET: RequestHandler = async ({ locals }) => {
  if (!locals.viewer) return empty(401);
  return Response.json({ friends: await friendsOf(locals.viewer.userId) }, { headers: noStore });
};
