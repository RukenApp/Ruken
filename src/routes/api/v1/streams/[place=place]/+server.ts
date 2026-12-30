import type { RequestHandler } from "./$types";
import { gate, unlinkChannel } from "../../../../../features/creators/creators.ts";
import { creator, empty } from "../../creator.server.ts";
import { match } from "../../../../../params/place.ts";
import { pickCreatorsWords } from "../../../../../lib/words/creators/index.ts";
import { problem } from "../../api.server.ts";

export const DELETE: RequestHandler = async event => {
  if (!gate(event.locals.root, "/api/v1/streams/[place=place]")) return empty(404);
  return creator(event, async ({ userId }) => {
    const { place } = event.params;
    return match(place) && (await unlinkChannel(userId, place))
      ? empty(204)
      : problem(404, pickCreatorsWords("en").missing);
  });
};
