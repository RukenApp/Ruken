import { SEARCH_LONGEST, searchFeed } from "../../features/feed/feed.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ url }) => {
  const query = (url.searchParams.get("q") ?? "").slice(0, SEARCH_LONGEST).trim();
  const longest = SEARCH_LONGEST;
  try {
    return { query, longest, found: query ? await searchFeed(query) : null };
  } catch {
    // A nonempty query with no answer is retryable. Never serialize database errors.
    return { query, longest, found: null };
  }
};
