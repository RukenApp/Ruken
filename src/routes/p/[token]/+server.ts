import { redirect } from "@sveltejs/kit";
import { linkPath, playtests } from "../../../features/playtest/playtest.ts";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ params, locals, setHeaders }) => {
  setHeaders({ "cache-control": "private, no-store", "referrer-policy": "no-referrer" });
  if (!/^[\w-]{22}$/.test(params.token)) redirect(303, "/feed");
  if (!locals.viewer) redirect(303, "/sign-in?next=" + linkPath(params.token));
  const slug = await playtests(locals.root).openLink(params.token, locals.viewer);
  redirect(303, slug ? "/g/" + slug : "/feed");
};
