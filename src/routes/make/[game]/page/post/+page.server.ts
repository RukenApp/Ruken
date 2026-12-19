import { error } from "@sveltejs/kit";
import { picturesOf, updatesOf } from "../../../../../features/games/games.ts";
import { roomGame, updateForMaker } from "../../../../../features/studio/studio.ts";
import { editable } from "../../../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const game = await editable(event);
  const id = event.url.searchParams.get("id");
  const post = id && (await updatesOf(game).list()).find(item => item.id === id);
  if (id && !post) error(404);
  const pictures = await picturesOf(event.locals.root.files, game).list();
  return { menu: false, game: roomGame(game), post: post ? updateForMaker(post) : null,
    pictures: [...pictures.public, ...pictures.held].map(({ key }) => ({ key, src: "/media/" + key })) };
};
