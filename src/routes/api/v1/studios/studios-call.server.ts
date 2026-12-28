import type { RequestEvent } from "@sveltejs/kit";
import { teamsOf, type Team } from "../../../../features/accounts/accounts.ts";
import { mayPress, studiosOpen, type TeamProblem } from "../../../../features/studios/studios.ts";
import { pickStudiosWords } from "../../../../lib/words/studios/index.ts";
import { Answered, maker, problem, readJson } from "../api.server.ts";

const { wrong, cli } = pickStudiosWords("en");

/** Who asks. Until the owner's date there is no such address in production. */
export async function person(event: RequestEvent) {
  if (!studiosOpen(event.locals.root)) throw new Answered(problem(404, "We can't find that."));
  const { service, personId } = await maker(event);
  return { userId: personId, teams: await teamsOf(personId, service.clock) };
}
/** What they send, once the press is counted. */
export async function pressBy(event: RequestEvent, userId: string) {
  if (!await mayPress(userId)) throw new Answered(problem(429, wrong.many));
  return await readJson(event.request) ?? {};
}
/** The studio they work in, whose team it is about. */
export function working(teams: readonly Team[]) {
  const team = teams.find(one => one.working);
  if (!team) throw new Answered(problem(409, cli.ownStudio));
  return team;
}
/** Why nothing changed, in the site's own words. `gone` says what the terminal can do about it. */
export const refuse = (why: TeamProblem, gone: string) => problem(409, why === "gone" ? gone : wrong[why]);
export { cli };
