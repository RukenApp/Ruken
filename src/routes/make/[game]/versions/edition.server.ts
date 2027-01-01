import { error, type RequestEvent } from "@sveltejs/kit";
import { editionsOf, type MakerGame } from "../../../../features/games/games.ts";
import { myEditions } from "../../../../features/studio/studio.ts";
import { editable } from "../../studio.server.ts";

/** Where a game's versions to pick from are listed: with its other versions once it is out, and beside its files before. */
const roomOf = ({ slug, state }: MakerGame) => `/make/${slug}/${state === "live" ? "versions" : "files"}`;

/** What the page to add one needs. */
export async function addPage(event: RequestEvent) {
  const game = await editable(event);
  return { menu: false, slug: game.slug, name: game.name, room: roomOf(game), grown: editionsOf(game).mayBeAdults };
}

/** What the pages about one version of a maker's own game need, and the game. */
export async function editionPage(event: RequestEvent) {
  const game = await editable(event),
    edition = (await myEditions(game)).find(({ code }) => code === event.params.edition);
  if (!edition) error(404);
  return { menu: "computer", slug: game.slug, name: game.name, room: roomOf(game), edition };
}
