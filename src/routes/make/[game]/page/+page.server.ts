import { updatesOf } from "../../../../features/games/games.ts";
import { roomGame, summary, updateForMaker } from "../../../../features/studio/studio.ts";
import { editable } from "../../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const game = await editable(event);
  const posts = await updatesOf(game).list();
  return { menu: false, game: roomGame(game), answers: summary(game), posts: posts.map(updateForMaker) };
};
