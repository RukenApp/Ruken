import { redirect } from "@sveltejs/kit";
import { invitationTo, teamView } from "../../../../features/studios/studios.ts";
import { onTeams } from "../../studios.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { userId } = onTeams(event),
    { studio } = event.params;
  const invitation = await invitationTo(userId, studio);
  // They said yes already, on another device or before they came back here.
  if (!invitation && (await teamView(userId, studio))) redirect(303, "/studio/team/" + studio);
  return { menu: false, invitation };
};
