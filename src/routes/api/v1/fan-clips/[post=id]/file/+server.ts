import type { RequestHandler } from "./$types";
import {
  gate,
  canBeLookedAt,
  CLIP_BYTES,
  mayPost,
  takeClipFile,
} from "../../../../../../features/creators/creators.ts";
import { checkedLength } from "../../../../../../features/games/games.ts";
import { creator, owner } from "../../../creator.server.ts";
import { emptyPrivately } from "../../../../../../lib/server/from-here.ts";
import { refused, words } from "../../clip.server.ts";
import { systemClock } from "../../../../../../lib/clock.ts";
import { problem } from "../../../api.server.ts";

export const PUT: RequestHandler = async event => {
  if (!gate(event.locals.root, "/api/v1/fan-clips/[post=id]/file")) return emptyPrivately(404);
  return creator(event, async caller => {
    const {
      request,
      locals: { root },
    } = event;
    if (!request.body) return problem(400, words.post.file.unreadable);
    const bytes = checkedLength(request, CLIP_BYTES, () => words.post.file.tooBig);
    if (!(await caller.service.uploadAllowed(caller.userId))) {
      const response = problem(429, words.limited);
      response.headers.set("retry-after", "3600");
      return response;
    }
    const blocked = await mayPost(await owner(caller), gate(root, "young"));
    if (blocked) return problem(403, words.post[blocked]);
    if (!(await canBeLookedAt(root, new Date(systemClock.epochMs())))) return refused("break");
    const result = await takeClipFile(root, caller.userId, event.params.post, request.body, bytes);
    if (result === "missing") return problem(404, words.missing);
    return result === "taken" ? emptyPrivately(204) : refused(result, true);
  });
};
