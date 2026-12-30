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
import { emptyPrivately, fromHerePrivately, privately } from "../../../../../../lib/server/from-here.ts";

export const POST: RequestHandler = fromHerePrivately(async ({ request, locals, params }) => {
  if (!gate(locals.root, "/api/creators/posts/[post=id]/report")) return emptyPrivately(404);
  if (!locals.viewer) return emptyPrivately(401);
  const { userId, ageBand } = locals.viewer;
  const seen =
    (await seenPosts(locals.root, { userId, ageBand, apart: await apartOf(userId) }, [params.post])).get(params.post) ??
    (await openReportOf(locals.root, userId, params.post));
  if (!seen) return emptyPrivately(404);
  const body = await fieldsOf(request);
  if (body instanceof Response) return emptyPrivately(body.status);
  const { reason, note, ...extra } = body,
    picked = POST_REPORTS.find(one => one === reason);
  if (
    !picked ||
    Object.keys(extra).length ||
    (note != null && (typeof note !== "string" || note.length > 500 || note.includes("\0")))
  )
    return emptyPrivately(400);
  const limit = await reportLimit(userId);
  if (!limit.allowed)
    return new Response(null, {
      status: 429,
      headers: { ...privately, "retry-after": String(limit.retryAfterSeconds) },
    });
  const result = await reportPost(userId, seen, {
    reason: picked,
    note: (typeof note === "string" && note.trim()) || null,
  });
  if (result === "missing") return emptyPrivately(404);
  return Response.json({ result }, { status: result === "kept" ? 200 : 409, headers: privately });
});
