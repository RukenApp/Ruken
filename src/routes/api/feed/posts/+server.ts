import { error, json, type RequestHandler } from "@sveltejs/kit";
import { empty } from "../../../../features/actions/actions.ts";
import { gate } from "../../../../features/creators/creators.ts";
import { feedOf } from "../../../../features/feed/feed.ts";
import { fileReader, withBadges } from "../../../feed/viewer.server.ts";

/** The posts for the first page that is on a screen: `seed` is that page's, and `games` its games in the order they show. */
export const GET: RequestHandler = async ({ url, locals, cookies }) => {
  if (!gate(locals.root, "/api/feed/posts")) return empty(404);
  const { viewer } = locals,
    games = (url.searchParams.get("games") ?? "").split(",");
  const page = await feedOf(locals.root, fileReader(locals, cookies)).postsPage(
    url.searchParams.get("seed") ?? "",
    games,
    viewer?.userId ?? null,
    viewer?.ageBand ?? null,
  );
  if (!page) error(400, "That is not a page of the feed.");
  return json(
    { posts: (await withBadges(page, locals))?.posts ?? [] },
    { headers: { "cache-control": "private, no-store" } },
  );
};
