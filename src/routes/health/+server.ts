// /health (spec slice 1, criterion 2): what the deploy and the uptime check read. Never cached.
import { json, type RequestHandler } from "@sveltejs/kit";
import { healthOf } from "../../features/shell/health.ts";

export const GET: RequestHandler = async ({ locals }) => {
  const { status, body } = await healthOf(() => locals.root.askDatabase());
  return json(body, { status, headers: { "cache-control": "no-store" } });
};
