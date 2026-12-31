import type { RequestHandler } from "./$types";
import { forMaker, noStore, studioQuery } from "../../../../features/gethelp/gethelp.ts";
import { empty, inboxLimit } from "../../../../features/inbox/inbox.ts";

export const GET: RequestHandler = async ({ url, locals }) => {
  if (!locals.viewer) return empty(401);
  const query = studioQuery(url.searchParams);
  if (!query) return empty(400);
  const { userId } = locals.viewer;
  const limit = await inboxLimit(locals.viewer, "read");
  if (!limit.allowed) return empty(429, limit.retryAfterSeconds);
  return Response.json(
    await forMaker(userId, { ...query, hides: locals.root.hides, edits: locals.studio?.role === "edit" }),
    {
      headers: noStore,
    },
  );
};
