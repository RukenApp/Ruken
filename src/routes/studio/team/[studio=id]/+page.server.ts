import { error } from "@sveltejs/kit";
import { teamView } from "../../../../features/studios/studios.ts";
import { onTeams } from "../../studios.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { userId } = onTeams(event);
  event.depends("studio:team");
  const team = await teamView(userId, event.params.studio);
  if (!team) error(404);
  return { menu: false, team };
};
