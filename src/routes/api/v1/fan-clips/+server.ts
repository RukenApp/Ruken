import type { RequestHandler } from "./$types";
import { gate, creatorStudio, startClip } from "../../../../features/creators/creators.ts";
import { creator, owner } from "../creator.server.ts";
import { emptyPrivately, privately } from "../../../../lib/server/from-here.ts";
import { problem, readJson } from "../api.server.ts";
import { refused, words } from "./clip.server.ts";

export const GET: RequestHandler = async event => {
  if (!gate(event.locals.root, "/api/v1/fan-clips")) return emptyPrivately(404);
  return creator(event, async caller => {
    const studio = await creatorStudio(event.locals.root, await owner(caller), null);
    return Response.json({ clips: studio?.clips ?? [] }, { headers: privately });
  });
};

export const POST: RequestHandler = async event => {
  if (!gate(event.locals.root, "/api/v1/fan-clips")) return emptyPrivately(404);
  return creator(event, async caller => {
    const body = await readJson(event.request);
    if (!body || Object.keys(body).length !== 3) return problem(400, words.changed);
    const { game, bytes, type } = body;
    if (typeof game !== "string" || !game || game.length > 100 || typeof bytes !== "number" || typeof type !== "string")
      return problem(400, words.changed);
    const result = await startClip(event.locals.root, await owner(caller), { game, bytes, type });
    return "id" in result ? Response.json(result, { status: 201, headers: privately }) : refused(result.problem);
  });
};
