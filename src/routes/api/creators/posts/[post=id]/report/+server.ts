import { fieldsOf } from "../../../../../../features/actions/actions.ts";
import {
  gate,
  openReportOf,
  POST_REPORTS,
  reportLimit,
  reportPost,
  seenPosts,
} from "../../../../../../features/creators/creators.ts";
import { apartOf } from "../../../../../../features/people/people.ts";
import type { RequestHandler } from "./$types";

const noStore = { "cache-control": "private, no-store" };
const empty = (status: number) => new Response(null, { status, headers: noStore });

export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!gate(locals.root, "/api/creators/posts/[post=id]/report")) return empty(404);
  if (!locals.viewer) return empty(401);
  const { userId, ageBand } = locals.viewer;
  const seen =
    (await seenPosts(locals.root, { userId, ageBand, apart: await apartOf(userId) }, [params.post])).get(params.post) ??
    (await openReportOf(locals.root, userId, params.post));
  if (!seen) return empty(404);
  const body = await fieldsOf(request);
  if (body instanceof Response) return empty(body.status);
  const { reason, note, ...extra } = body,
    picked = POST_REPORTS.find(one => one === reason);
  if (
    !picked ||
    Object.keys(extra).length ||
    (note != null && (typeof note !== "string" || note.length > 500 || note.includes("\0")))
  )
    return empty(400);
  const limit = await reportLimit(userId);
  if (!limit.allowed)
    return new Response(null, { status: 429, headers: { ...noStore, "retry-after": String(limit.retryAfterSeconds) } });
  const result = await reportPost(userId, seen, {
    reason: picked,
    note: (typeof note === "string" && note.trim()) || null,
  });
  if (result === "missing") return empty(404);
  return Response.json({ result }, { status: result === "kept" ? 200 : 409, headers: noStore });
};
