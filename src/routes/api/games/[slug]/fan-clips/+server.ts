import { slugProblem } from "../../../../../features/games/games.ts";
import { gameFans, gate } from "../../../../../features/creators/creators.ts";
import { fileReader } from "../../../../feed/viewer.server.ts";
import type { RequestHandler } from "./$types";

const noStore = { "cache-control": "private, no-store" };

export const GET: RequestHandler = async ({ locals, cookies, params }) => {
  if (!gate(locals.root, "/api/games/[slug]/fan-clips")) return new Response(null, { status: 404, headers: noStore });
  if (slugProblem(params.slug)) return new Response(null, { status: 404, headers: noStore });
  const fans = await gameFans(locals.root, locals.viewer, params.slug, fileReader(locals, cookies).cookie);
  return fans ? Response.json(fans, { headers: noStore }) : new Response(null, { status: 404, headers: noStore });
};
