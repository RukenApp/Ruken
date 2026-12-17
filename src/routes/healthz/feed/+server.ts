import { json, type RequestHandler } from "@sveltejs/kit";
import { feedOf } from "../../../features/feed/feed.ts";

export const GET: RequestHandler = async ({ locals }) =>
  json(await feedOf(locals.root).health(), { headers: { "cache-control": "no-store" } });
