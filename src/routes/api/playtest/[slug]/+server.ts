import { json } from "@sveltejs/kit";
import { playtests } from "../../../../features/playtest/playtest.ts";
import type { RequestHandler } from "./$types";
import { signedIn } from "../../../../lib/server/from-here.ts";

export const POST: RequestHandler = signedIn(async ({ params, locals }, viewer) => {
  const look = await playtests(locals.root).change(params.slug, viewer, "ask");
  return look ? json(look) : new Response(null, { status: 404 });
});

export const DELETE: RequestHandler = signedIn(async ({ url, params, locals }, viewer) => {
  const action = url.searchParams.has("leave") ? "leave" : "withdraw";
  const look = await playtests(locals.root).change(params.slug, viewer, action);
  return look ? json(look) : new Response(null, { status: 404 });
});
