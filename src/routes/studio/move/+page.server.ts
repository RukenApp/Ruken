import { redirect } from "@sveltejs/kit";
import { moneyOn } from "../../../features/money/money.ts";
import { movable } from "../../../features/studios/studios.ts";
import { onTeams } from "../studios.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { userId, ageBand } = onTeams(event);
  // Nobody under 18 owns a studio, or can start one.
  if (ageBand !== "adult") redirect(303, "/make");
  return { menu: false, to: event.url.searchParams.get("to"), ...(await movable(userId, moneyOn(event.locals.root))) };
};
