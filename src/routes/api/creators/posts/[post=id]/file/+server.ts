import { empty, noStore } from "../../../../../../features/actions/actions.ts";
import { canBeLookedAt, gate, mayPost, takeClipFile } from "../../../../../../features/creators/creators.ts";
import { systemClock } from "../../../../../../lib/clock.ts";
import type { RequestHandler } from "./$types";

export const PUT: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!gate(locals.root, "/api/creators/posts/[post=id]/file")) return empty(404);
  const { root, viewer } = locals;
  if (!viewer) return empty(401);
  if (!request.body) return empty(400);
  if (await mayPost(viewer, gate(root, "young"))) return empty(403);
  if (!(await canBeLookedAt(root, new Date(systemClock.epochMs()))))
    return Response.json({ problem: "break" }, { status: 409, headers: noStore });
  const result = await takeClipFile(
    root,
    viewer.userId,
    params.post,
    request.body,
    Number(request.headers.get("content-length")),
  );
  if (result === "taken" || result === "missing") return empty(result === "taken" ? 204 : 404);
  return Response.json({ problem: result }, { status: result === "size" ? 413 : 400, headers: noStore });
};
