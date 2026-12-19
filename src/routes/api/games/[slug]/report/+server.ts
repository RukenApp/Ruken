import type { RequestHandler } from "./$types";
import { json } from "@sveltejs/kit";
import { myGameReport, readReport, saveReport, slugProblem } from "../../../../../features/games/games.ts";

const noStore = { "cache-control": "no-store" };
const empty = (status: number) => new Response(null, { status, headers: noStore });

export const GET: RequestHandler = async ({ locals, params }) => {
  if (!locals.viewer) return empty(401);
  if (slugProblem(params.slug)) return empty(404);
  const reports = await myGameReport(locals.viewer, params.slug);
  return typeof reports === "number" ? empty(reports) : json(await reports.mine(), { headers: noStore });
};

export const DELETE: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return empty(401);
  if (slugProblem(params.slug)) return empty(404);
  const reports = await myGameReport(locals.viewer, params.slug);
  if (typeof reports === "number") return empty(reports);
  await reports.withdraw();
  return empty(204);
};

export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return empty(401);
  if (slugProblem(params.slug)) return empty(404);
  if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json")
    return empty(415);
  const input = readReport(await request.json().catch(() => null));
  if ("problem" in input) return empty(400);
  const result = await saveReport(locals.viewer, params.slug, input);
  if (typeof result === "object")
    return new Response(null, { status: 429, headers: { ...noStore, "retry-after": String(result.limited) } });
  return empty({ missing: 404, own: 403, made: 204, changed: 204 }[result]);
};
