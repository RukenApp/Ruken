import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { didBy, readDid } from "../../../../features/studio/studio.ts";
import { usingOpen } from "../../../../features/studios/studios.ts";
import { emptyPrivately as empty, privately } from "../../../../lib/server/from-here.ts";

/** More of what a studio's team did, for its Owners and the people who can edit. */
export const GET: RequestHandler = async ({ url, locals }) => {
  if (!usingOpen(locals.root)) return empty(404);
  if (!locals.person) return empty(401);
  if (!locals.studio) return empty(404);
  const from = readDid(url.searchParams.get("before"));
  if (!from) return empty(400);
  return json(await didBy(locals.studio.id, locals.person.userId, from), { headers: privately });
};
