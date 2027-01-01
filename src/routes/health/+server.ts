// /health (spec slice 1, criterion 2): what the deploy and the uptime check read. Never cached.
import { json, type RequestHandler } from "@sveltejs/kit";
import { healthOf } from "../../features/shell/health.ts";

export const GET: RequestHandler = async ({ locals, url }) => {
  const headers = { "cache-control": "no-store" };
  // For a check every few minutes: the database sleeps when nobody asks, and its free plan counts the hours it is awake.
  if (url.searchParams.get("only") === "site") return json({ ok: true }, { headers });
  const { status, body } = await healthOf(() => locals.root.askDatabase());
  return json(body, { status, headers });
};
