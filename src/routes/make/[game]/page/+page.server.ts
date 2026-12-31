import { askedOf, updatesOf } from "../../../../features/games/games.ts";
import { roomGame, summary, updateForMaker } from "../../../../features/studio/studio.ts";
import { editable } from "../../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const game = await editable(event);
  const [posts, asked] = await Promise.all([updatesOf(game).list(), askedOf(game)]);
  return { menu: "computer", game: roomGame(game), asked, answers: summary(game), posts: posts.map(updateForMaker) };
};
