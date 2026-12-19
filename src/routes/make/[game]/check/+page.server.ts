import { redirect } from "@sveltejs/kit";
import { createChecks } from "../../../../features/checks/checks.ts";
import { gameFilesOf } from "../../../../features/gamefiles/gamefiles.ts";
import { recordClips, testPlayPullId } from "../../../../features/games/games.ts";
import { roomGame, summary } from "../../../../features/studio/studio.ts";
import { owned } from "../../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const owner = await owned(event, event.params.game);
  const { games, userId } = owner;
  let { game } = owner;
  const root = event.locals.root;
  if (!["draft", "waiting", "sent_back"].includes(game.state)) redirect(303, "/make/" + game.slug);
  if (game.clipCount && !game.encodedClips) {
    await recordClips(root.files, game.id);
    game = (await owned(event, game.slug)).game;
  }
  const pull = testPlayPullId(game);
  const [agreed, acceptance, report] = await Promise.all([
    games.hasAgreed(userId), createChecks(root).acceptance(), pull && gameFilesOf(root).makerReport(userId, pull),
  ]);
  return { menu: false, game: roomGame(game), answers: summary(game), agreed, acceptance,
    report: report ? report.unlistedHosts.length ? "found" : "clean" : null };
};
