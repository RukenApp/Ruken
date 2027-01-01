import { error } from "@sveltejs/kit";
import { gate, myChannels, streamsHidden } from "../../../../features/creators/creators.ts";
import { match } from "../../../../params/place.ts";
import { maker } from "../../../make/studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  if (!gate(event.locals.root, "/studio/creator/streams")) error(404);
  const { userId, ageBand } = maker(event, "private, no-store");
  const [channels, stopped] = await Promise.all([myChannels(userId), streamsHidden(userId)]);
  const query = event.url.searchParams,
    place = query.get("place") ?? "",
    result = query.get("result");
  const answer =
    match(place) &&
    (result === "down" ||
      result === "said-no" ||
      result === "kept" ||
      result === "stale" ||
      (result === "linked" && channels[place]))
      ? ({ place, result } as const)
      : null;
  return { menu: "computer", channels, stopped, adult: ageBand === "adult", answer };
};
