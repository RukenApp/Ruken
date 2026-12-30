import { json } from "@sveltejs/kit";
import { GameError } from "../../../../../features/games/games.ts";
import { playtests, type MakerAction } from "../../../../../features/playtest/playtest.ts";
import type { RequestHandler, RequestEvent } from "./$types";

async function handle({ locals, params, request }: RequestEvent) {
  if (!locals.viewer) return new Response(null, { status: 401 });
  const tests = playtests(locals.root);
  const args = [params.game, locals.viewer.userId] as const;
  const headers = { "cache-control": "private, no-store" };
  try {
    if (request.method === "GET") return json(await tests.pageFor(...args), { headers });
    const body = await request.json().catch(() => null);
    let action: MakerAction;
    if (request.method === "PATCH" && typeof body?.asking === "boolean") action = { asking: body.asking };
    else if (request.method === "POST" && (body?.link === "get" || body?.link === "new")) action = { link: body.link };
    else if (
      request.method === "POST" &&
      typeof body?.id === "string" &&
      (body.action === "yes" || body.action === "no")
    )
      action = { id: body.id, action: body.action };
    else if (request.method === "DELETE" && typeof body?.id === "string") action = { id: body.id, action: "stop" };
    else return new Response(null, { status: 400 });
    return json(await tests.manage(...args, action), { headers });
  } catch (cause) {
    if (cause instanceof GameError) return new Response(null, { status: cause.status });
    throw cause;
  }
}

export const GET: RequestHandler = async event => {
  const { request, url } = event;
  const origin = request.headers.get("origin");
  if (origin && origin !== url.origin) return new Response(null, { status: 403 });
  return handle(event);
};

export const POST: RequestHandler = async event => {
  const { request, url } = event;
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  return handle(event);
};

export const PATCH: RequestHandler = async event => {
  const { request, url } = event;
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  return handle(event);
};

export const DELETE: RequestHandler = async event => {
  const { request, url } = event;
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  return handle(event);
};
