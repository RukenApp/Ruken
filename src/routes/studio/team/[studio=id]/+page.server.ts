import { error } from "@sveltejs/kit";
import { appealOnHold } from "../../../../features/staff/staff.ts";
import { editorsOpen, heldTeam, teamView, usingOpen } from "../../../../features/studios/studios.ts";
import { onTeams } from "../../studios.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { userId } = onTeams(event);
  event.depends("studio:team");
  const team = await teamView(userId, event.params.studio);
  if (team)
    return {
      menu: "computer",
      team,
      edits: editorsOpen(event.locals.root),
      uses: usingOpen(event.locals.root),
      held: null,
    };
  const held = await heldTeam(userId, event.params.studio);
  if (!held) error(404);
  return {
    menu: "computer",
    team: null,
    edits: false,
    uses: false,
    held: { team: held, look: held.reason && (await appealOnHold(held.id)) },
  };
};
