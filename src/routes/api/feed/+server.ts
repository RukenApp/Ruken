import { feedViewer, fileReader, withBadges } from "../../feed/viewer.server.ts";
import { error, json, type RequestHandler } from "@sveltejs/kit";
import { feedOf } from "../../../features/feed/feed.ts";

export const GET: RequestHandler = async ({ url, locals, cookies }) => {
  const page = await feedOf(locals.root, fileReader(locals, cookies), locals.viewer?.personId).page(
    url.searchParams.get("after") ?? "",
    ...(await feedViewer(locals)),
  );
  if (page === null) error(400, "That is not a page of the feed.");
  return json(await withBadges(page, locals), { headers: { "cache-control": "no-store" } });
};
