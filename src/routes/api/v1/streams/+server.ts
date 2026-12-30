import type { RequestHandler } from "./$types";
import { gate, myChannels, postsOfPerson } from "../../../../features/creators/creators.ts";
import { creator, owner } from "../creator.server.ts";
import { emptyPrivately, privately } from "../../../../lib/server/from-here.ts";
import { apartOf } from "../../../../features/people/people.ts";

export const GET: RequestHandler = async event => {
  if (!gate(event.locals.root, "/api/v1/streams")) return emptyPrivately(404);
  return creator(event, async caller => {
    const viewer = await owner(caller);
    const cards = await postsOfPerson(
      event.locals.root,
      { ...viewer, apart: await apartOf(viewer.userId) },
      viewer.userId,
    );
    const streams = cards.flatMap(({ seen, game, about }) =>
      seen.as === "creator" && "place" in about && about.channel && (seen.state === "live" || seen.state === "ended")
        ? [{ id: seen.post, game: game.slug, place: about.place, channel: about.channel, state: seen.state }]
        : [],
    );
    return Response.json({ channels: await myChannels(viewer.userId), streams }, { headers: privately });
  });
};
