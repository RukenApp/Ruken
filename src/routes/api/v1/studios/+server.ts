import { studiosOf, typedHandle, workIn } from "../../../../features/studios/studios.ts";
import { api, problem } from "../api.server.ts";
import { cli, person, pressBy, refuse } from "./studios-call.server.ts";

const list = async (userId: string, only?: string) => ({
  studios: (await studiosOf(userId))
    .filter(({ id }) => !only || (id ?? userId) === only)
    .map(({ handle, name, role, games, now, paused }) => ({ handle, name, role, games, now, paused })),
});

/** A key with a role sees only the one it is for. */
export const GET = api(async event => {
  const { userId, scope } = await person(event);
  return Response.json(await list(userId, scope?.makerId));
});

/** Works in another studio from now on, as on the site. `me` is their own. */
export const PUT = api(async event => {
  const { userId, teams } = await person(event),
    { studio } = await pressBy(event, userId);
  const handle = typeof studio === "string" ? typedHandle(studio) : "",
    team = teams.find(one => one.handle === handle);
  if (!team && handle !== "me") return problem(404, cli.noStudio);
  const said = await workIn(userId, team?.id ?? null);
  return "problem" in said ? refuse(said.problem, cli.noStudio) : Response.json(await list(userId));
});
