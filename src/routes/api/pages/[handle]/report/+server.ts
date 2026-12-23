import { json } from "@sveltejs/kit";
import { pageReports, readPageReport } from "../../../../../features/profiles/profiles.ts";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ params, locals }) => {
  if (!locals.viewer) return new Response(null, { status: 401 });
  const reports = await pageReports(locals.viewer.userId, params.handle);
  if (typeof reports === "number") return new Response(null, { status: reports });
  return json(await reports.mine(), { headers: { "cache-control": "no-store" } });
};

export const POST: RequestHandler = async ({ request, url, params, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  if (!locals.viewer) return new Response(null, { status: 401 });
  if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json")
    return new Response(null, { status: 415 });
  const input = readPageReport(await request.json().catch(() => null));
  if (!input) return new Response(null, { status: 400 });
  const reports = await pageReports(locals.viewer.userId, params.handle);
  if (typeof reports === "number") return new Response(null, { status: reports });
  const result = await reports.save(input);
  if (result === 404) return new Response(null, { status: 404 });
  if (result) return new Response(null, { status: 429, headers: { "retry-after": String(result.limited) } });
  return new Response(null, { status: 204 });
};

export const DELETE: RequestHandler = async ({ request, url, params, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  if (!locals.viewer) return new Response(null, { status: 401 });
  const reports = await pageReports(locals.viewer.userId, params.handle);
  if (typeof reports === "number") return new Response(null, { status: reports });
  await reports.withdraw();
  return new Response(null, { status: 204 });
};
