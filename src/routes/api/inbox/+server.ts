import type { RequestHandler } from "./$types";
import { decodeCursor, empty, inboxLimit, inboxPage, noStore } from "../../../features/inbox/inbox.ts";

export const GET: RequestHandler = async ({ locals, url }) => {
  if (!locals.viewer) return empty(401);
  const limit = await inboxLimit(locals.viewer.userId, "read");
  if (!limit.allowed) return empty(429, limit.retryAfterSeconds);
  const params = url.searchParams;
  const filter = params.get("filter") ?? "everything";
  if (filter !== "everything" && filter !== "answers" && filter !== "games") return empty(400);
  const raw = params.get("cursor");
  const cursor = raw === null ? null : decodeCursor(raw);
  if (raw !== null && !cursor) return empty(400);
  const page = await inboxPage(
    locals.viewer,
    { opensAt: locals.root.opensAt, production: locals.root.auth.production },
    filter,
    cursor,
  );
  return Response.json(page, { headers: noStore });
};
