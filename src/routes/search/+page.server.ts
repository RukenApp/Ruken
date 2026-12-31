import { SEARCH_LONGEST, searchFeed } from "../../features/feed/feed.ts";
import { pageAs } from "../../features/studios/studios.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ url, locals, setHeaders }) => {
  setHeaders({ "cache-control": "no-store", "x-robots-tag": "noindex" });
  const query = (url.searchParams.get("q") ?? "").slice(0, SEARCH_LONGEST).trim();
  const longest = SEARCH_LONGEST;
  try {
    return {
      ...pageAs(locals),
      query,
      longest,
      found: query
        ? await searchFeed(query, locals.viewer?.ageBand ?? null, locals.viewer?.userId ?? null, locals.root.hides)
        : null,
    };
  } catch {
    // A nonempty query with no answer is retryable. Never serialize database errors.
    return { ...pageAs(locals), query, longest, found: null };
  }
};
