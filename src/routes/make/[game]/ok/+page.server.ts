import { redirect } from "@sveltejs/kit";
import { quietTeam } from "../../../../features/accounts/accounts.ts";
import { createChecks } from "../../../../features/checks/checks.ts";
import { askedOf, clearedHeld, mediaToOk } from "../../../../features/games/games.ts";
import { roomGame, summary } from "../../../../features/studio/studio.ts";
import { owned } from "../../studio.server.ts";
import type { PageServerLoad } from "./$types";

/** What is new in a game that someone else on the team changed, for an Owner to say yes to. Once that is answered there is nothing here. */
export const load: PageServerLoad = async event => {
  const { game, games, userId } = await owned(event, event.params.game, "private, no-store");
  const asked = await askedOf(game);
  if (!asked?.waits) redirect(303, "/make/" + game.slug);
  const [media, agreed, { look, byAi }, quiet] = await Promise.all([
    mediaToOk(game),
    games.hasAgreed(userId),
    createChecks(event.locals.root).makerState(userId, game.slug),
    quietTeam(game.makerUserId),
  ]);
  return {
    menu: false,
    game: roomGame(game),
    asked,
    quiet,
    seen: game.changedAt?.toISOString() ?? null,
    media,
    agreed,
    unfixed: game.toFix.length > 0,
    look,
    byAi,
    before: summary({ ...game, ...clearedHeld }),
    after: summary(game),
    newFiles: !!game.pendingPullId && game.pendingPullId !== game.livePullId,
  };
};
