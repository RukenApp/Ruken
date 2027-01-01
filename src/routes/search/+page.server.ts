import { browseFeed, SEARCH_LONGEST, searchFeed } from "../../features/feed/feed.ts";
import { lastPlayed } from "../../features/you/you.ts";
import type { PageServerLoad } from "./$types";

/** The most of their own games shown over the new ones: one row on a computer, two on a phone. */
const LAST_PLAYED = 4;

export const load: PageServerLoad = async ({ url, locals, setHeaders }) => {
  setHeaders({ "cache-control": "no-store", "x-robots-tag": "noindex" });
  const query = (url.searchParams.get("q") ?? "").slice(0, SEARCH_LONGEST).trim();
  const longest = SEARCH_LONGEST;
  const viewer = locals.viewer;
  if (!query) {
    // Without either, the page still says what to type.
    const [browse, played] = await Promise.all([
      browseFeed(viewer?.ageBand ?? null, viewer?.userId ?? null).catch(() => null),
      viewer ? lastPlayed(viewer, LAST_PLAYED).catch(() => []) : [],
    ]);
    return { query, longest, found: null, browse, played };
  }
  try {
    return {
      query,
      longest,
      found: await searchFeed(query, viewer?.ageBand ?? null, viewer?.userId ?? null, locals.root.hides),
    };
  } catch {
    // A nonempty query with no answer is retryable. Never serialize database errors.
    return { query, longest, found: null };
  }
};
