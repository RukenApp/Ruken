import { browseFeed, SEARCH_LONGEST, searchFeed } from "../../features/feed/feed.ts";
import { pageAs } from "../../features/studios/studios.ts";
import { lastPlayed } from "../../features/you/you.ts";
import type { PageServerLoad } from "./$types";

/** The most of their own games shown over the new ones: one row on a computer, two on a phone. */
const LAST_PLAYED = 4;

export const load: PageServerLoad = async ({ url, locals, setHeaders }) => {
  setHeaders({ "cache-control": "no-store", "x-robots-tag": "noindex" });
  const query = (url.searchParams.get("q") ?? "").slice(0, SEARCH_LONGEST).trim();
  const longest = SEARCH_LONGEST;
  // Nobody plays as a studio, so what they played last is their own.
  const { viewer, person } = locals;
  if (!query) {
    // Without either, the page still says what to type.
    const [browse, played] = await Promise.all([
      browseFeed(viewer?.ageBand ?? null, viewer?.userId ?? null, viewer?.personId).catch(() => null),
      person ? lastPlayed(person, LAST_PLAYED).catch(() => []) : [],
    ]);
    return { ...pageAs(locals), query, longest, found: null, browse, played };
  }
  try {
    return {
      ...pageAs(locals),
      query,
      longest,
      found: await searchFeed(
        query,
        viewer?.ageBand ?? null,
        viewer?.userId ?? null,
        locals.root.hides,
        viewer?.personId,
      ),
    };
  } catch {
    // A nonempty query with no answer is retryable. Never serialize database errors.
    return { ...pageAs(locals), query, longest, found: null };
  }
};
