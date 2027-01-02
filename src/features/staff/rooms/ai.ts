import { systemClock } from "../../../lib/clock.ts";
import { mostOf } from "../../../lib/server/ai-cost.ts";
import type { AppRoot } from "../../../lib/server/root.ts";
import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { empty } from "../../actions/actions.ts";
import { createChecks } from "../../checks/checks.ts";
import { GameError } from "../../games/games.ts";
import { looksToday, shutOut } from "../../looks/looks.ts";
import {
  aiSpentOn,
  aiStops,
  blot,
  disagreeRate,
  findingsOf,
  findingsOn,
  hidLately,
  looksOn,
  setAside,
  spotChecks,
  STOPS,
  unanswered,
  type AiAbout,
  type AiHold,
  type AiStop,
  type SpotCheck,
  type Stopped,
} from "../../record/record.ts";
import { askOf, decide } from "../ai/decisions.ts";
import { bySeen, seenAs, viewOf, type AiView, type Rest, type Said, type Seen } from "../finding.ts";
import { may } from "../jobs.ts";
import {
  adultsBy,
  firstPeriod,
  hiddenPosts,
  inTurn,
  isOn,
  judgedThings,
  keepAgain,
  keepCheck,
  keepFinding,
  keepLimit,
  keepNoAnswer,
  lastChanges,
  limitIs,
  makeAsk,
  MICROS_IN_A_CENT,
  NOBODYS,
  openCases,
  sawHidden,
  stillHere,
  whoseJudged,
  type Thing,
} from "../repository.ts";
import { MOST_CENTS, type Answers, type OurAiView, type Spot } from "./ai.browser.ts";
import { KINDS, limitAsks } from "./asks.ts";
import type { HiddenPost } from "./held.browser.ts";
import { whyIn } from "./people.ts";
import { ownFor, pressOf, tooMany } from "./record.ts";
import type { Access, PressRun } from "./shell.ts";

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

/** What staff read when there was no money to set aside. */
export const restAfter = (stop: AiStop): Rest => (stop === "day" || stop === "over" ? stop : "limit");
/** Why the AI answers nothing now, or null when it answers. `port` is what would be asked, and `micros` the least it can cost. */
export async function resting(
  { ai }: Ai,
  now = new Date(systemClock.epochMs()),
  port: "decisions" | "writer" = "decisions",
  micros = 0,
): Promise<Rest | null> {
  if (ai[port].name === "off") return "off";
  const stop = (await aiStops(now)).stopOf("staff", micros);
  return stop && restAfter(stop);
}

/** What a case says the AI found. */
export async function findingFor(root: Ai, about: About): Promise<AiView> {
  const said = (await saidOf([about]))(about);
  return said ? viewOf(said) : { state: (await resting(root)) ?? "none" };
}

/** A list with the most serious first, each row with what the AI made of it. */
export async function seriousFirst<T extends object>(
  rows: T[],
  aboutOf: (row: T) => About,
): Promise<(T & { seen?: Seen })[]> {
  const said = await saidOf(rows.map(aboutOf));
  return bySeen(
    rows.map(row => {
      const found = said(aboutOf(row));
      return found ? { ...row, seen: seenAs(found) } : row;
    }),
  );
}

/** What the AI hid until a person looks. */
export async function hiddenQueue(access: Pick<Access, "staff" | "power">): Promise<HiddenPost[]> {
  const rows = await hiddenPosts(),
    found = new Map((await findingsOf(rows.map(({ aiCallId }) => aiCallId))).map(said => [said.callId, viewOf(said)])),
    saw = await sawHidden(rows.map(({ kind, postId: id }) => ({ kind, id })));
  return Promise.all(
    rows.map(async ({ aiCallId, whose, hiddenAt, changedAt, ...row }) => ({
      ...row,
      since: hiddenAt.toISOString(),
      version: changedAt.toISOString(),
      ai: found.get(aiCallId) ?? saw.get(row.kind + " " + row.postId)?.ai,
      reported: !!whose.reporters.length,
      own: await ownFor(access, whose),
    })),
  );
}

const AN_HOUR = 50,
  AT_ONCE = 5;
/** How often it is asked about a case and gives no answer. Each try can cost money nobody tells us of, so then the case is a person's. */
const MOST_TRIES = 3;
type Root = Pick<AppRoot, "ai" | "play" | "files">;
/**
 * Asks the AI about what waits and it hasn't seen as it is now, the longest wait first, and answers how many it asked about.
 * With no service, or while another look is at it, it asks nothing and writes nothing.
 */
export const lookAtCases = async (root: Root, clock = systemClock): Promise<number> =>
  root.ai.decisions.name === "off" ? 0 : ((await inTurn(clock, () => look(root, clock))) ?? 0);

async function look(root: Root, clock: typeof systemClock): Promise<number> {
  const { decisions } = root.ai,
    checks = createChecks(root, clock);
  // A finding is as old as the words it is about, so one changed while this runs is asked about again.
  // Its money counts then too, so a run that goes past midnight stays in the day and the month it began in.
  const read = new Date(clock.epochMs()),
    cases = await openCases({ games: await isOn("ai_game_check"), adultsAmong: adultsBy(clock) });
  const said = await saidOf(cases),
    tries = await unanswered(cases);
  const triedOut = (open: About) =>
    tries.filter(tried => keyOf(tried) === keyOf(open) && tried.at >= open.since).length >= MOST_TRIES;
  const fresh = cases.filter(open => !said(open) && !triedOut(open)).slice(0, AN_HOUR);
  const failed: unknown[] = [];
  let asked = 0,
    stopped = false;
  while (asked < fresh.length && !stopped) {
    if (!(await isOn("ai_game_check"))) fresh.push(...fresh.splice(asked).filter(({ purpose }) => purpose !== "game"));
    const few: { open: (typeof fresh)[number]; about: Parameters<typeof askOf>[0]; hold: AiHold }[] = [];
    // One at a time, here and below: a request has few connections to the database.
    for (const open of fresh.slice(asked, asked + AT_ONCE)) {
      // A phone number, an email or a birth date a member wrote never leaves Ruken.
      const words = Object.fromEntries(
        Object.entries(open.words).map(([name, text]) => [name, text && blot(text, read)]),
      );
      const about = { ...open, words },
        hold = await setAside({ lane: "staff", micros: mostOf(decisions, askOf(about)), at: read });
      if (typeof hold === "string") {
        stopped = true;
        break;
      }
      few.push({ open, about, hold });
    }
    const found = await Promise.all(few.map(async one => ({ ...one, finding: await decide(decisions, one.about) })));
    for (const { open, hold, finding } of found) {
      // One case that goes wrong stops none of the others. The job says so once they are done.
      await (
        finding
          ? keepFinding(open, decisions.name, hold, finding, read, checks)
          : keepNoAnswer(open, decisions.name, hold, read)
      ).catch(error => failed.push(error));
    }
    asked += few.length;
  }
  if (failed.length)
    throw new AggregateError(failed, `The staff AI's look went wrong for ${failed.length} of ${asked} cases.`);
  return asked;
}

/** The five are the week's calls in the order this gives their ids, which are random. It never changes, so neither do they. */
const SEED = "our-ai";
/** The limit is close once this much of it is spent or set aside. */
const CLOSE = 0.8;
/** The states a game sent in has a page in To check for. */
const OPENS = ["live", "waiting", "taken_off", "sent_back"];

/** Where to open what a call was about. A reported game has a page in Reports only while a report is open. */
function hrefOf(sent: boolean, { handle, slug, state = "", reported }: Thing) {
  if (handle) return "/staff/reports/page/" + handle;
  if (!slug) return null;
  if (!sent && reported) return "/staff/reports/" + slug;
  if (!sent && state === "live") return "/g/" + slug;
  return OPENS.includes(state) ? "/staff/games/" + slug : null;
}

async function spotOf(
  access: Access,
  call: SpotCheck,
  things: Map<string, Thing>,
  changes: Map<string, Date>,
): Promise<Spot> {
  const { id, at, purpose, agreed, subjectKind, subjectId, verdict, sure, answer } = call;
  const key = subjectKind + " " + subjectId,
    thing = things.get(key),
    changedAt = thing?.changedAt ?? changes.get(key),
    sent = purpose === "game";
  return {
    id,
    at,
    agreed,
    own: await ownFor(access, thing ? await whoseJudged(call) : NOBODYS),
    would: sent ? "game" : "does",
    said: viewOf({ verdict: verdict as Said["verdict"], sure: sure ?? 0, saw: answer ?? "" }) as Spot["said"],
    thing: thing
      ? {
          kind: thing.kind,
          name: thing.name,
          words: thing.words,
          changed: !!changedAt && changedAt.toISOString() > at,
          href: hrefOf(sent, thing),
        }
      : null,
  };
}

/** How many of the week's five calls nobody has checked. */
export async function spotsLeft(now: Date): Promise<{ n: number; of: number }> {
  const calls = await spotChecks(SEED, now);
  return { n: calls.filter(({ agreed }) => agreed === null).length, of: calls.length };
}

/** How the checks of new posts go. */
async function looksIn({ looker }: Access, now: Date) {
  const { looks: on, hide } = await looksOn(looker),
    { agreed, of } = await firstPeriod(now),
    { hid, back, stoppedAt } = await hidLately(now);
  return {
    on,
    shut: await shutOut(looker, now),
    ...(await looksToday(now)),
    agreed,
    of,
    hides: hide ? ("on" as const) : stoppedAt ? ("stopped" as const) : ("off" as const),
    hid,
    back,
  };
}

/** The room. A Checker gets the week's calls to check, and nothing about money or who answers. */
export async function ourAi(access: Access): Promise<OurAiView> {
  const { staff, ai, pictures, translator } = access,
    now = new Date(systemClock.epochMs()),
    calls = await spotChecks(SEED, now),
    things = await judgedThings(calls);
  const changes = await lastChanges(
    calls.flatMap(({ subjectKind, subjectId }) =>
      subjectKind && subjectId ? [{ kind: subjectKind, id: subjectId }] : [],
    ),
  );
  const spots = await Promise.all(calls.map(call => spotOf(access, call, things, changes)));
  if (!may(staff.job, staff.ticks, "set_up")) return { spots, rest: null };
  const { limit, spent, held, stopped, short, stopOf } = await aiStops(now),
    money = short("staff");
  const answers = ({ name }: { name: string }, lane: "staff" | "languages" = "staff"): Answers => {
    const stop = stopOf(lane);
    if (name === "off") return "resting";
    // The made-up translator asks for no money, so nothing stops it.
    if (name === "fake" && lane === "languages") return "practice";
    if (stop) return stop === "over" ? "stopped" : "resting";
    return name === "fake" ? "practice" : "working";
  };
  const owner = may(staff.job, staff.ticks, "owner");
  return {
    spots,
    rest: {
      owner,
      asks: owner ? [] : await limitAsks(access),
      now: now.getTime(),
      limit: Math.floor(limit / MICROS_IN_A_CENT),
      spent: Math.round(spent / MICROS_IN_A_CENT),
      held: Math.ceil(held / MICROS_IN_A_CENT),
      stopped,
      state: !limit
        ? "none"
        : money === "month"
          ? "reached"
          : money === "day"
            ? "today"
            : spent + held >= limit * CLOSE
              ? "close"
              : "fine",
      ...(await disagreeRate()),
      answers: { decisions: answers(ai.decisions), writer: answers(ai.writer) },
      pages: {
        answers: answers(translator, "languages"),
        cents: (await aiSpentOn("languages", now)) / MICROS_IN_A_CENT,
      },
      pictures: pictures.name !== "off",
      looks: { ...(await looksIn(access, now)), out: short("words") === "words" },
    },
  };
}

const {
  shell: { fresh },
  secondYes,
} = pickStaffWords("en");
/** The room as it is after a press. One refused because the page was old gets it too. */
async function roomNow(access: Access, status: number, says = fresh) {
  if (status === 404 || !(await stillHere(access.staff))) return empty(404);
  const now = await ourAi(access);
  return status === 409 ? Response.json({ says, now }, { status }) : Response.json(now);
}

/** Says whether this person would have done the same as one of the week's five calls, and what they would have said if not. */
export const checkCall: PressRun = async (access, { agreed, why, ...rest }, { params }) => {
  const said = why === undefined ? undefined : whyIn(why);
  if (typeof agreed !== "boolean" || said === null || agreed === !!said || Object.keys(rest).length) return empty(400);
  const limited = await tooMany(access);
  if (limited) return limited;
  const at = new Date(systemClock.epochMs()),
    call = (await spotChecks(SEED, at)).find(({ id }) => id === params.id);
  return roomNow(access, call ? await keepCheck(pressOf(access), call, { agreed, why: said, seed: SEED, at }) : 404);
};

const isCents = (cents: unknown): cents is number =>
  typeof cents === "number" && Number.isInteger(cents) && cents >= 0 && cents <= MOST_CENTS;
/** Sets the monthly limit, in cents. `was` is the one the person saw. */
export const setLimit: PressRun = async (access, { cents, was, ...rest }) => {
  if (!isCents(cents) || !isCents(was) || cents === was || Object.keys(rest).length) return empty(400);
  return (
    (await tooMany(access)) ??
    roomNow(access, await keepLimit(access.staff, { cents, was, at: new Date(systemClock.epochMs()) }))
  );
};
/** Starts again what stopped itself. If what stopped it is still wrong, the next call stops it once more. */
export const tryAgain: PressRun = async (access, { what, ...rest }) => {
  if (!STOPS.includes(what as Stopped) || Object.keys(rest).length) return empty(400);
  return (
    (await tooMany(access)) ??
    roomNow(access, await keepAgain(access.staff, what as Stopped, new Date(systemClock.epochMs())))
  );
};
/** Asks the Owner for a higher limit. Nothing changes until they say yes. */
export const askForLimit: PressRun = async (access, { cents, was, why: typed, ...rest }) => {
  const why = whyIn(typed);
  if (!isCents(cents) || !isCents(was) || cents <= was || !why || Object.keys(rest).length) return empty(400);
  const limited = await tooMany(access),
    detail = { cents, was };
  if (limited) return limited;
  try {
    const no = await makeAsk(
      { staff: access.staff, press: { ...pressOf(access), why } },
      { kind: "ai_limit", subject: null, why, room: KINDS.ai_limit.room, detail },
      async (tx, at) => {
        if (!(await limitIs(tx, was, at))) throw new GameError(fresh, 409);
        return detail;
      },
    );
    return roomNow(access, no === "missing" ? 404 : no ? 409 : 200, no ? secondYes.already : undefined);
  } catch (cause) {
    if (!(cause instanceof GameError) || cause.status !== 409) throw cause;
    return roomNow(access, 409);
  }
};
