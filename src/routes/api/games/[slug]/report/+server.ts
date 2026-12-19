import type { RequestHandler } from "./$types";
import { readReport, saveReport } from "../../../../../features/games/games.ts";

export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  if (!locals.viewer) return new Response(null, { status: 401 });
  if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json")
    return new Response(null, { status: 415 });
  const input = readReport(await request.json().catch(() => null));
  if ("problem" in input) return new Response(null, { status: 400 });
  const result = await saveReport(locals.viewer, params.slug, input);
  if (typeof result === "object")
    return new Response(null, { status: 429, headers: { "retry-after": String(result.limited) } });
  return new Response(null, { status: { missing: 404, own: 403, made: 204, changed: 204 }[result] });
};
