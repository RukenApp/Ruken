import type { RequestHandler } from "./$types";
import { gate, deletePost, SAYS_MOST, sendClip } from "../../../../../features/creators/creators.ts";
import { creator, owner } from "../../creator.server.ts";
import { emptyPrivately } from "../../../../../lib/server/from-here.ts";
import { lockReportedPost } from "../../../../../features/childsafety/childsafety.ts";
import { problem, readJson } from "../../api.server.ts";
import { refused, words } from "../clip.server.ts";

export const PUT: RequestHandler = async event => {
  if (!gate(event.locals.root, "/api/v1/fan-clips/[post=id]")) return emptyPrivately(404);
  return creator(event, async caller => {
    const body = await readJson(event.request);
    if (!body || body.send !== true || Object.keys(body).some(key => key !== "says" && key !== "send"))
      return problem(400, words.changed);
    if (body.says !== undefined && body.says !== null && typeof body.says !== "string")
      return problem(400, words.changed);
    const says = body.says?.trim() || null;
    if (says && ([...says].length > SAYS_MOST || says.includes("\0"))) return problem(400, words.changed);
    const result = await sendClip(event.locals.root, await owner(caller), event.params.post, { says, send: true });
    if (typeof result !== "string") return refused(result.problem);
    if (result === "missing") return problem(404, words.missing);
    return result === "sent" ? emptyPrivately(204) : problem(409, words.changed);
  });
};

export const DELETE: RequestHandler = async event => {
  if (!gate(event.locals.root, "/api/v1/fan-clips/[post=id]")) return emptyPrivately(404);
  return creator(event, async ({ userId }) =>
    (await deletePost(event.locals.root, userId, event.params.post, lockReportedPost))
      ? emptyPrivately(204)
      : problem(404, words.missing),
  );
};
