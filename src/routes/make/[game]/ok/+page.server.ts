import { redirect } from "@sveltejs/kit";
import { askedOf, clearedHeld, mediaToOk } from "../../../../features/games/games.ts";
import { roomGame, summary } from "../../../../features/studio/studio.ts";
import { owned } from "../../studio.server.ts";
import type { PageServerLoad } from "./$types";

/** What is new in a game that someone else on the team changed, for an Owner to say yes to. Once that is answered there is nothing here. */
export const load: PageServerLoad = async event => {
  const { game, games, userId } = await owned(event, event.params.game, "private, no-store");
  const asked = await askedOf(game);
  if (!asked?.waits) redirect(303, "/make/" + game.slug);
  const [media, agreed] = await Promise.all([mediaToOk(game), games.hasAgreed(userId)]);
  return { menu: false, game: roomGame(game), asked, seen: game.changedAt?.toISOString() ?? null, media, agreed,
    before: summary({ ...game, ...clearedHeld }), after: summary(game), newFiles: !!game.pendingPullId && game.pendingPullId !== game.livePullId };
};
