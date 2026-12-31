import { library } from "../../../../../features/you/you.ts";
import { isOff } from "../../../../../lib/hidden.ts";
import { reads } from "../player.server.ts";

const named = ({ slug, name }: { slug: string | null; name: string }) => ({ slug, name });

export const GET = reads(async ({ locals: { viewer, root } }) => {
  const { played, wishlist, playtests } = await library(viewer, root.opensAt, undefined, !isOff(root, "early"));
  return {
    played: played.map(game => ({ ...named(game), seconds: game.seconds, lastPlayed: game.lastPlayed })),
    wishlist: wishlist.map(game => ({ ...named(game), release: game.release })),
    playtests: playtests.map(named),
  };
});
