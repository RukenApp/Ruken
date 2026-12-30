import { answerInvite, invitationsTo, typedHandle } from "../../../../../features/studios/studios.ts";
import { api, problem } from "../../api.server.ts";
import { cli, person, pressBy, refuse } from "../studios-call.server.ts";

const list = async (userId: string) => ({
  invites: (await invitationsTo(userId)).map(({ handle, studio, by, role }) => ({ handle, studio, by, role })),
});

/** The studios that asked them onto their team. */
export const GET = api(async event => Response.json(await list((await person(event)).userId)));

/** Says yes, and works there from now on, or no. */
export const POST = api(async event => {
  const { userId } = await person(event),
    { studio, yes } = await pressBy(event, userId);
  const handle = typeof studio === "string" ? typedHandle(studio) : "",
    invitation = (await invitationsTo(userId)).find(one => one.handle === handle);
  if (!invitation || typeof yes !== "boolean") return problem(404, cli.noInvite);
  const said = await answerInvite(userId, invitation.id, yes);
  return "problem" in said ? refuse(said.problem, cli.noInvite) : Response.json(await list(userId));
});
