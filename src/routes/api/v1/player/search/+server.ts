import { SEARCH_LONGEST, searchFeed } from "../../../../../features/feed/feed.ts";
import { reads } from "../player.server.ts";

export const GET = reads(async ({ url, locals: { viewer, root } }) => {
  const query = (url.searchParams.get("q") ?? "").slice(0, SEARCH_LONGEST).trim();
  const { games, makers, members } = await searchFeed(query, viewer.ageBand, viewer.userId, root.hides);
  return {
    games: games.map(({ slug, name, oneLine, maker }) => ({ slug, name, oneLine, maker })),
    makers: makers.map(({ handle, name, games: count, following }) => ({
      handle,
      name,
      games: count,
      following: !!following,
    })),
    people: members.map(({ handle, name, following }) => ({ handle, name, following: !!following })),
  };
});
