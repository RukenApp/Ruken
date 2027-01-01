import { studiosOf } from "../../../features/studios/studios.ts";
import { onTeams } from "../studios.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { userId, ageBand } = onTeams(event);
  return {
    menu: "computer",
    studios: await studiosOf(userId, undefined, event.locals.using?.id),
    adult: ageBand === "adult",
  };
};
