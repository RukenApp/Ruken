import { systemClock } from "../../../lib/clock.ts";
import { noAnswer } from "../../../lib/server/picture-check.ts";
import type { AppRoot } from "../../../lib/server/root.ts";
import { createChecks } from "../../checks/checks.ts";
import { aiBudget, blot, findingsOf, findingsOn, unanswered, type AiAbout } from "../../record/record.ts";
import { decide } from "../ai/decisions.ts";
import { bySeen, seenAs, viewOf, type AiView, type Seen } from "../finding.ts";
import { hiddenPosts, inTurn, isOn, keepFinding, keepNoAnswer, openCases } from "../repository.ts";
import type { HiddenPost } from "./held.browser.ts";
import { ownFor } from "./record.ts";
import type { Access } from "./shell.ts";

type Ai = Pick<AppRoot, "ai">;
/** A case the AI may have looked at. What it said before `since` was about something else. */
type About = AiAbout & { since: Date };
const keyOf = ({ kind, id, purpose }: AiAbout) => [kind, id, purpose].join(" ");

/** What the AI last said about each case, as it is now. */
async function saidOf(abouts: About[]) {
  const last = new Map((await findingsOn(abouts)).map(found => [keyOf(found), found]));
  return (about: About) => {
    const found = last.get(keyOf(about));
    return found && found.at >= about.since ? found : null;
  };
}

/** Why the AI answers nothing now: no service, or this month's limit. Null when it answers. */
export async function resting({ ai }: Ai, now = new Date(systemClock.epochMs())): Promise<"off" | "limit" | null> {
  if (ai.decisions.name === "off") return "off";
  return (await aiBudget(now)).reached ? "limit" : null;
}

/** What a case says the AI found. */
export async function findingFor(root: Ai, about: About): Promise<AiView> {
  const said = (await saidOf([about]))(about);
  return said ? viewOf(said) : { state: await resting(root) ?? "none" };
}

/** A list with the most serious first, each row with what the AI made of it. */
export async function seriousFirst<T extends object>(rows: T[], aboutOf: (row: T) => About): Promise<(T & { seen?: Seen })[]> {
  const said = await saidOf(rows.map(aboutOf));
  return bySeen(rows.map(row => {
    const found = said(aboutOf(row));
    return found ? { ...row, seen: seenAs(found) } : row;
  }));
}

/** What the AI hid until a person looks. */
export async function hiddenQueue(access: Pick<Access, "staff" | "power">): Promise<HiddenPost[]> {
  const rows = await hiddenPosts(), found = new Map((await findingsOf(rows.map(({ aiCallId }) => aiCallId))).map(said => [said.callId, viewOf(said)]));
  return Promise.all(rows.map(async ({ aiCallId, whose, hiddenAt, ...row }) =>
    ({ ...row, since: hiddenAt.toISOString(), ai: found.get(aiCallId), own: await ownFor(access, whose) })));
}

const AN_HOUR = 50, AT_ONCE = 5;
/** How often it is asked about a case and gives no answer. Each try can cost money nobody tells us of, so then the case is a person's. */
const MOST_TRIES = 3;
type Root = Pick<AppRoot, "ai" | "play" | "files">;
/**
 * Asks the AI about what waits and it hasn't seen as it is now, the longest wait first, and answers how many it asked about.
 * With no service, or while another look is at it, it asks nothing and writes nothing.
 */
export const lookAtCases = async (root: Root, clock = systemClock): Promise<number> =>
  root.ai.decisions.name === "off" ? 0 : await inTurn(clock, () => look(root, clock)) ?? 0;

async function look(root: Root, clock: typeof systemClock): Promise<number> {
  const { decisions } = root.ai, checks = createChecks(root, clock);
  // A finding is as old as the words it is about, so one changed while this runs is asked about again.
  const now = () => new Date(clock.epochMs()), read = now(), cases = await openCases({ games: await isOn("ai_game_check") });
  const said = await saidOf(cases), tries = await unanswered(cases);
  const triedOut = (open: About) => tries.filter(tried => keyOf(tried) === keyOf(open) && tried.at >= open.since).length >= MOST_TRIES;
  const fresh = cases.filter(open => !said(open) && !triedOut(open)).slice(0, AN_HOUR);
  const failed: unknown[] = [];
  let asked = 0;
  while (asked < fresh.length && !(await aiBudget(now())).reached) {
    const few = fresh.slice(asked, asked + AT_ONCE);
    const found = await Promise.all(few.map(async open => {
      // A phone number, an email or a birth date a member wrote never leaves Ruken.
      const words = Object.fromEntries(Object.entries(open.words).map(([name, text]) => [name, text && blot(text, read)]));
      return { open, finding: await decide(decisions, { ...open, words }) };
    }));
    // One at a time: a request has one connection to the database.
    for (const { open, finding } of found) {
      // One case that goes wrong stops none of the others. The job says so once they are done.
      await (finding === noAnswer ? keepNoAnswer(open, decisions.name, read) : keepFinding(open, decisions.name, finding, read, checks)).catch(error => failed.push(error));
    }
    asked += few.length;
  }
  if (failed.length) throw new AggregateError(failed, `The staff AI's look went wrong for ${failed.length} of ${asked} cases.`);
  return asked;
}
