import { makerPage } from "../../../../../../features/profiles/profiles.ts";
import { reads } from "../../player.server.ts";

/** Someone's page, as this person reads it. */
export const GET = reads(async ({ params, locals: { viewer } }) => {
  const page = await makerPage(params.handle!, viewer, undefined, undefined, ["en"]);
  if (!page) return null;
  const { handle, name, relation, restricted, counts, details, games } = page;
  return {
    handle,
    name,
    relation,
    restricted,
    counts,
    oneLine: details?.oneLine ?? null,
    games: games.map(game => ({ slug: game.slug, name: game.name })),
  };
}, "We can't find that page.");
