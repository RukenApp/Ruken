import { error, json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { accountsOf } from "../../../features/accounts/accounts.ts";
import { readFeedPublic } from "../../../features/feed/feed.ts";

export const POST: RequestHandler = async ({ request, url, params, locals }) => {
  if (request.headers.get("origin") !== url.origin) error(403);
  const choice = await request.json().catch(() => null);
  if (choice !== "yes" && choice !== "no" && choice !== "off") error(400);
  const { learned, teenPersonal } = readFeedPublic(locals.root.feedPublic, console.warn);
  const result = await accountsOf(locals.root)
    .parents(learned && teenPersonal)
    .answer(params.token, choice);
  return json(result, { headers: { "cache-control": "no-store" } });
};
