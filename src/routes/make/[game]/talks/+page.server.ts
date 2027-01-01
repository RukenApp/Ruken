import { error } from "@sveltejs/kit";
import { offsetOf, makerTalks } from "../../../../features/talks/talks.ts";
import { owned } from "../../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { game } = await owned(event, event.params.game, "private, no-store");
  if (game.state !== "live") error(404);
  const { slug, name } = game;
  const offset = offsetOf(event.url.searchParams);
  if (offset === null) error(400);
  const result = await makerTalks(event.locals.viewer, slug, "busy", offset);
  if (!result) error(404);
  return { menu: "computer", slug, name, talks: result.talks, next: result.next };
};
