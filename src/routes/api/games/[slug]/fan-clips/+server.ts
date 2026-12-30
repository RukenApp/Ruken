import { slugProblem } from "../../../../../features/games/games.ts";
import { gameFans, gate } from "../../../../../features/creators/creators.ts";
import { fileReader } from "../../../../feed/viewer.server.ts";
import type { RequestHandler } from "./$types";
import { privately } from "../../../../../lib/server/from-here.ts";

export const GET: RequestHandler = async ({ locals, cookies, params }) => {
  if (!gate(locals.root, "/api/games/[slug]/fan-clips")) return new Response(null, { status: 404, headers: privately });
  if (slugProblem(params.slug)) return new Response(null, { status: 404, headers: privately });
  const fans = await gameFans(locals.root, locals.viewer, params.slug, fileReader(locals, cookies).cookie);
  return fans ? Response.json(fans, { headers: privately }) : new Response(null, { status: 404, headers: privately });
};
