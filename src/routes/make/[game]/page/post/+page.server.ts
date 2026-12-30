import { error } from "@sveltejs/kit";
import { picturesOf, updatesOf } from "../../../../../features/games/games.ts";
import { roomGame, updateForMaker } from "../../../../../features/studio/studio.ts";
import { pageEditor } from "../../../../../features/profiles/profiles.ts";
import { editable, maker } from "../../../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const game = await editable(event);
  const id = event.url.searchParams.get("id");
  const post = id && (await updatesOf(game).list()).find(item => item.id === id);
  if (id && !post) error(404);
  const { userId, handle, name } = maker(event);
  const { files } = event.locals.root;
  const [pictures, profile] = await Promise.all([
    picturesOf(files, game).list(),
    handle ? pageEditor(userId, files, event.locals.root).read() : null,
  ]);
  return {
    menu: false,
    studio: profile?.name ?? name,
    game: roomGame(game),
    post: post ? updateForMaker(post) : null,
    pictures: [...pictures.public, ...pictures.held].map(({ key }) => ({ key, src: "/media/" + key })),
  };
};
