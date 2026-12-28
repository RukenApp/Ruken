import { error } from "@sveltejs/kit";
import { appealOnHold } from "../../../../features/staff/staff.ts";
import { heldTeam, teamView } from "../../../../features/studios/studios.ts";
import { onTeams } from "../../studios.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { userId } = onTeams(event);
  event.depends("studio:team");
  const team = await teamView(userId, event.params.studio);
  if (team) return { menu: false, team, held: null };
  const held = await heldTeam(userId, event.params.studio);
  if (!held) error(404);
  return { menu: false, team: null, held: { team: held, look: held.reason && await appealOnHold(held.id) } };
};
