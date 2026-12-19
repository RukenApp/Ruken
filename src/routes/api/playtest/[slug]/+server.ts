import { json } from "@sveltejs/kit";
import { playtests } from "../../../../features/playtest/playtest.ts";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async ({ request, url, params, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  if (!locals.viewer) return new Response(null, { status: 401 });
  const look = await playtests(locals.root).change(params.slug, locals.viewer, "ask");
  return look ? json(look) : new Response(null, { status: 404 });
};

export const DELETE: RequestHandler = async ({ request, url, params, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  if (!locals.viewer) return new Response(null, { status: 401 });
  const action = url.searchParams.has("leave") ? "leave" : "withdraw";
  const look = await playtests(locals.root).change(params.slug, locals.viewer, action);
  return look ? json(look) : new Response(null, { status: 404 });
};
