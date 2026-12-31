import { studiosOf } from "../../../features/studios/studios.ts";
import { onTeams } from "../studios.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { userId, ageBand } = onTeams(event);
  return { menu: "computer", studios: await studiosOf(userId), adult: ageBand === "adult" };
};
