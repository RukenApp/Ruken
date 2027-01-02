import { systemClock } from "../../../lib/clock.ts";
import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { empty, fingerprint, keyed } from "../../actions/actions.ts";
import { facesOf } from "../../accounts/accounts.ts";
import { GameError } from "../../games/games.ts";
import { inJob, may, POWERS, TICK_ROOMS } from "../jobs.ts";
import {
  addPerson,
  changePerson,
  notLookedOver,
  pressOnce,
  pressWithCode,
  stillHere,
  team,
  teamDetails,
  teamMember,
  type Standing,
  type TeamChange,
  type TeamRefusal,
  type TypedCode,
} from "../repository.ts";
import { OFF_REASONS, WHY_LONGEST, type PersonView, type TeamRow, type TeamView } from "./people.browser.ts";
import type { CodeProblem } from "./asks.browser.ts";
import { noCode, typedCode } from "./codes.ts";
import type { Access, PressRun } from "./shell.ts";

const {
  shell: words,
  team: { adding },
  person,
} = pickStaffWords("en");
const JOBS = POWERS.every_job;
/** What each refusal says. Someone who isn't there reads as a missing address does. */
const refusals = (held: string, leaving: string): Record<Exclude<TeamRefusal, "missing">, string> => ({
  held,
  leaving,
  already: adding.already,
  was: adding.was,
  changed: words.changed,
});
const joining = refusals(adding.held, adding.leaving);
export const staying = refusals(person.held, person.leaving);
export const refuse =
  (says: typeof joining) =>
  (no: TeamRefusal): 404 => {
    if (no === "missing") return 404;
    throw new GameError(says[no], 409);
  };

const makesLeads = ({ staff }: Access) => staff.job === "owner";
type Faces = Awaited<ReturnType<typeof facesOf>>;
const rowOf = (
  { userId }: Access,
  { id, name, job, firstWeek, pausedAt, endedAt, setUp, asked }: Standing,
  faceOf: Faces,
): TeamRow => ({
  id,
  name,
  photo: faceOf(id),
  own: id === userId,
  job,
  firstWeek,
  paused: !!pausedAt,
  setUp,
  asked,
  left: endedAt?.toISOString() ?? null,
});

/** Everyone on staff, and who left. */
export async function teamRoom(access: Access): Promise<TeamView> {
  const { staff, userId } = access,
    people = await team(),
    calls: TeamView["calls"] = {};
  // The same people as the count on the Desk that leads here.
  const mine = people.filter(
    ({ id, job, firstWeek, endedAt }) =>
      firstWeek && !endedAt && may(staff.job, staff.ticks, "staff_room", { own: id === userId, job }),
  );
  for (const { by } of await notLookedOver(mine.map(({ id }) => id))) calls[by] = (calls[by] ?? 0) + 1;
  const faces = await facesOf(people.map(({ id }) => id));
  return { makesLeads: makesLeads(access), calls, people: people.map(one => rowOf(access, one, faces)) };
}

/** One person on staff, with what the person looking may change. */
export async function personRoom(access: Access, id: string): Promise<PersonView> {
  const { staff, userId } = access,
    found = await teamMember(id);
  if (!found) throw new GameError("", 404);
  const { job, addedAt, pausedAt, endedAt, endedWhy, version } = found,
    { ticks, lastHere, offBy } = await teamDetails(id);
  const own = id === userId,
    open = may(staff.job, staff.ticks, "staff_room", { own, job });
  return {
    ...rowOf(access, found, await facesOf([id])),
    version,
    now: systemClock.epochMs(),
    makesLeads: makesLeads(access),
    ...(access.open("money_move") && { pays: true }),
    shut: open ? null : own ? "own" : job === "owner" ? "owner" : "lead",
    since: addedAt?.toISOString() ?? null,
    pausedAt: pausedAt?.toISOString() ?? null,
    lastHere: lastHere?.toISOString() ?? null,
    off: endedAt && { by: offBy, why: endedWhy },
    ticks: TICK_ROOMS.map(room => {
      const given = ticks.find(one => one.room === room);
      return {
        room,
        state: inJob(job, room) ? "inJob" : given ? "on" : "off",
        by: given?.by ?? null,
        at: given?.at.toISOString() ?? null,
      };
    }),
  };
}

/** Runs a press that brought six numbers, or one that needs none, and says why the numbers didn't count when they didn't. */
async function press(
  request: Request,
  { staff, userId }: Access,
  kind: string,
  what: Parameters<typeof fingerprint>[1],
  about: string,
  refusal: (no: TeamRefusal) => 404,
  code: TypedCode | null,
  run: Parameters<typeof pressWithCode>[5],
): Promise<Response> {
  let problem: CodeProblem | undefined;
  const answer = await keyed(request, async id => {
    const receipt = { userId, id, kind, fingerprint: await fingerprint(kind, what) };
    if (!code) return pressOnce(receipt, staff, about, refusal, run);
    const made = await pressWithCode(receipt, staff, about, refusal, code, run);
    problem = made.problem;
    return made.answer;
  });
  return problem ? noCode(problem) : answer;
}

/** Puts a member on staff with a job. Only the Owner makes a Lead, and nobody makes an Owner. */
export const addToStaff: PressRun = async (
  access,
  { account, job: asked, code: typed, ...rest },
  { request, locals },
) => {
  const { staff, userId, needs } = access,
    job = JOBS.find(one => one === asked),
    code = typedCode(typed, locals.root);
  if (typeof account !== "string" || !/^[\w-]{1,64}$/.test(account) || !job || Object.keys(rest).length)
    return empty(400);
  needs("staff_room", { own: account === userId, job });
  if (!code) return empty(400);
  const kind = "staff-add",
    by = { actorId: userId, job: staff.job, doneAlone: false };
  const answer = await press(request, access, kind, { account, job }, account, refuse(joining), code, (tx, at) =>
    addPerson(tx, at, by, account, job),
  );
  return !answer.ok ? answer : (await stillHere(staff)) ? Response.json(await teamRoom(access)) : empty(404);
};

/** What was typed as a why, or null when it is empty, too long or something Postgres can't keep. */
export const whyIn = (typed: unknown) =>
  typeof typed === "string" && !typed.includes("\0") && typed.trim() && typed.trim().length <= WHY_LONGEST
    ? typed.trim()
    : null;

/** The change that was pressed, or null when it is none of them. */
function readChange({ do: act, version, ...rest }: Record<string, unknown>): TeamChange | null {
  if (typeof version !== "string") return null;
  const only = (...names: string[]) =>
    Object.keys(rest).length === names.length && names.every(name => Object.hasOwn(rest, name));
  if ((act === "reset" || act === "let-back" || act === "put-back" || act === "alone") && only())
    return { do: act, version };
  if (act === "job" && only("job")) {
    const job = JOBS.find(one => one === rest.job);
    return job ? { do: act, version, job } : null;
  }
  if (act === "tick" && only("tick", "on")) {
    const tick = TICK_ROOMS.find(one => one === rest.tick);
    return tick && typeof rest.on === "boolean" ? { do: act, version, tick, on: rest.on } : null;
  }
  if (act === "pause" && only("why")) {
    const why = whyIn(rest.why);
    return why ? { do: act, version, why } : null;
  }
  if (act === "end") {
    const code = OFF_REASONS.find(one => one === rest.reason),
      other = code === "other";
    const why = code && (other ? whyIn(rest.why) : person.offReasons[code]);
    return why && only("reason", ...(other ? ["why"] : [])) ? { do: act, version, code, why } : null;
  }
  return null;
}

/** What lets someone do more, or lets a new phone in as them, takes new numbers. What takes something away never waits for any. */
const givesMore = (change: TeamChange) =>
  change.do !== "pause" && change.do !== "end" && !(change.do === "tick" && !change.on);

/** Changes one person's job, a tick or their access. Who they are to the presser is asked before anything else, and again once they are locked. */
export const decidePerson: PressRun = async (access, { code: typed, ...fields }, { request, params, locals }) => {
  const { staff, userId, needs } = access,
    about = params.id ?? "",
    own = about === userId;
  const touch = (job: Standing["job"]) => may(staff.job, staff.ticks, "staff_room", { own, job });
  const found = await teamMember(about);
  if (!found) return empty(404);
  needs("staff_room", { own, job: found.job });
  const change = readChange(fields);
  if (!change) return empty(400);
  const code = typedCode(typed, locals.root);
  if (givesMore(change) ? !code : typed !== undefined) return empty(400);
  if (change.do === "job") needs("staff_room", { own, job: change.job });
  const kind = "staff-person",
    by = { actorId: userId, job: staff.job, doneAlone: false };
  try {
    const answer = await press(request, access, kind, { about, ...change }, about, refuse(staying), code, (tx, at) =>
      changePerson(tx, at, by, about, change, touch),
    );
    return !answer.ok ? answer : (await stillHere(staff)) ? Response.json(await personRoom(access, about)) : empty(404);
  } catch (cause) {
    if (!(cause instanceof GameError) || cause.status !== 409) throw cause;
    if (!(await stillHere(staff))) return empty(404);
    // The page was old, so it gets the person as they are now, and the next press is about that.
    return Response.json(
      { says: cause.message === words.changed ? words.fresh : cause.message, now: await personRoom(access, about) },
      { status: 409 },
    );
  }
};
