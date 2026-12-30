import {
  editorsOpen,
  invite,
  mayPress,
  removeMember,
  takeInviteBack,
  teamView,
  typedHandle,
} from "../../../../../features/studios/studios.ts";
import { pickStudiosWords } from "../../../../../lib/words/studios/index.ts";
import { api, problem } from "../../api.server.ts";
import { cli, person, pressBy, refuse, working } from "../studios-call.server.ts";

async function team(userId: string, studioId: string) {
  const view = await teamView(userId, studioId);
  if (!view) return problem(404, cli.noStudio);
  return Response.json({
    studio: view.name,
    people: view.people.map(({ handle, name, role }) => ({ handle, name, role })),
    asked: view.asked.map(({ handle, name, role }) => ({ handle, name, role })),
  });
}

/** Who is on the team of the studio they work in. */
export const GET = api(async event => {
  const { userId, teams } = await person(event);
  return team(userId, working(teams).id);
});

/** Asks someone to see the numbers, or to edit, takes that back, or takes them off the team. Only the site makes an Owner, so no key and no helper can. */
export const POST = api(async event => {
  const { userId, teams } = await person(event),
    { id, role } = working(teams),
    { do: what, who, role: gets = "numbers" } = await pressBy(event, userId);
  if (role !== "owner") return problem(403, role === "edit" ? cli.ownerOnly : cli.numbersOnly);
  if (gets !== "numbers" && (gets !== "edit" || !editorsOpen(event.locals.root))) return problem(400, cli.badRole);
  const handle = typeof who === "string" ? typedHandle(who) : "";
  if (what === "invite" && !(await mayPress(userId, "invite"))) return problem(429, pickStudiosWords("en").wrong.many);
  const said =
    what === "invite"
      ? await invite(userId, id, handle, gets)
      : what === "take-back"
        ? await takeInviteBack(userId, id, handle)
        : what === "remove"
          ? await removeMember(userId, id, handle)
          : { problem: "gone" as const };
  return "problem" in said ? refuse(said.problem, cli.noMember) : team(userId, id);
});
