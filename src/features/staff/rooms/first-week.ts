import { pickMakerWords } from "../../../lib/words/maker/index.ts";
import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { empty, fingerprint, keyed } from "../../actions/actions.ts";
import { GameError } from "../../games/games.ts";
import { caseView } from "../case.ts";
import { may, type Power } from "../jobs.ts";
import {
  answersOf,
  callOf,
  callsOf,
  casesOf,
  keepAnswer,
  linesCalled,
  lookOver,
  pastCases,
  pressOnce,
  stillHere,
  teamMember,
  thingsOf,
  type PastCase,
  type Standing,
} from "../repository.ts";
import {
  PRACTICE_CALLS,
  type PracticeAnswer,
  type PracticeCase,
  type PracticeView,
  type WeekView,
} from "./first-week.browser.ts";
import { pagesFor } from "./how.ts";
import { personRoom, refuse, staying, whyIn } from "./people.ts";
import { roomLines, tooMany } from "./record.ts";
import type { Access, PressRun } from "./shell.ts";

/** How many past cases a first week asks for (staff spec, section 7.6: proposed). */
const PRACTICE = 20;
/** Only a game that was let in has a day it came out, so this row would give the team's call away. */
const RELEASE = pickMakerWords("en").checks.parts.release[0];

/** How someone's practice is going, and the cases they have left. Their own job and ticks say which cases those are. */
async function practiceOf({ id, job, ticks }: Pick<Standing, "id" | "job" | "ticks">) {
  const answers = await answersOf(id),
    done = answers.length,
    can = (power: Power) => may(job, ticks, power);
  const left = await pastCases(
    id,
    { games: can("to_check"), posts: can("reports") },
    answers.map(({ caseRef }) => caseRef),
    PRACTICE - done,
  );
  return {
    answers,
    left,
    score: { done, of: done + left.length, same: answers.filter(({ call, teamCall }) => call === teamCall).length },
  };
}

/** One person's first week, as they see it or as whoever runs it does. */
export async function weekRoom(access: Access, id: string): Promise<WeekView> {
  const person = await personRoom(access, id),
    found = (await teamMember(id))!;
  const { answers, score } = await practiceOf(found),
    calls = person.firstWeek ? await callsOf(id) : [];
  const lines = await roomLines(
      calls.map(({ line }) => line),
      access,
    ),
    cases = await casesOf(
      calls.map(({ line }) => line),
      !person.own && may(access.staff.job, access.staff.ticks, "look_up"),
    );
  const past = person.own ? [] : await linesCalled(answers.map(({ caseRef }) => caseRef)),
    abouts = await roomLines(past, access);
  // Whoever looks over a call sees what it was about. The person's own page never repeats it, and nor does one already looked over.
  const { staff } = access,
    looks = person.firstWeek && !person.shut && may(staff.job, staff.ticks, "reports");
  const things = await thingsOf(looks ? calls.flatMap(({ line, look }) => (look ? [] : [line])) : []);
  return {
    person,
    practice: score,
    pages: person.own ? pagesFor(found, access) : [],
    answers: person.own
      ? []
      : answers.map(({ caseRef, call, teamCall }) => ({
          id: caseRef,
          call,
          team: teamCall,
          about: abouts.find(line => line.id === caseRef)?.about ?? null,
        })),
    calls: calls.map(({ line: { id }, look }, i) => ({
      id,
      look,
      line: lines[i]!,
      href: cases.get(id) ?? null,
      ...things.get(id),
    })),
  };
}

/** Says whether a first-week call was right, for someone who may change the person who made it. */
export const decideLookOver: PressRun = async (access, { agreed, why: typed, ...rest }, { request, params }) => {
  const { staff, userId, needs } = access,
    call = await callOf(params.id ?? ""),
    found = call && (await teamMember(call.actorId));
  if (!found) return empty(404);
  const own = call.actorId === userId,
    touch = (job: Standing["job"]) => may(staff.job, staff.ticks, "staff_room", { own, job });
  needs("staff_room", { own, job: found.job });
  const why = agreed === false ? whyIn(typed) : undefined;
  if (typeof agreed !== "boolean" || why === null || (agreed && typed !== undefined) || Object.keys(rest).length)
    return empty(400);
  const kind = "staff-look-over",
    by = { actorId: userId, job: staff.job, doneAlone: false, why };
  try {
    const answer = await keyed(request, async id =>
      pressOnce(
        { userId, id, kind, fingerprint: await fingerprint(kind, { call: call.id, agreed, why: why ?? null }) },
        staff,
        call.actorId,
        refuse(staying),
        (tx, at) => lookOver(tx, at, by, call, agreed, touch),
      ),
    );
    return !answer.ok
      ? answer
      : (await stillHere(staff))
        ? Response.json(await weekRoom(access, call.actorId))
        : empty(404);
  } catch (cause) {
    if (!(cause instanceof GameError) || cause.status !== 409) throw cause;
    // Someone else was first, so the page comes back as it is now.
    return (await stillHere(staff))
      ? Response.json(
          { says: pickStaffWords("en").shell.fresh, now: await weekRoom(access, call.actorId) },
          { status: 409 },
        )
      : empty(404);
  }
};

/** A past case as a screen shows it, without the team's call. */
async function shown({ checks, userId }: Access, { id, about }: PastCase): Promise<PracticeCase> {
  if (about.kind !== "game") return { id, ...about };
  const view = caseView(await checks.gameForReview(userId, about.slug), []);
  return {
    id,
    kind: "game",
    game: view.name,
    maker: view.maker,
    picture: view.clips[0]?.poster ?? view.pictures[0]?.src ?? null,
    rows: view.rows.flatMap(({ title, value }) => (value && title !== RELEASE ? [{ title, value }] : [])),
  };
}
const me = ({ staff, userId }: Access) => ({ id: userId, job: staff.job, ticks: staff.ticks });

export async function practiceRoom(access: Access): Promise<PracticeView> {
  const { score, left } = await practiceOf(me(access));
  return { ...score, now: left[0] ? await shown(access, left[0]) : null };
}

/**
 * Keeps a practice call and says what the team did. It changes nothing about the case. One that was answered before says what
 * the answer was, so a press whose answer was lost is made again with nothing changed.
 */
export const decidePractice: PressRun = async (access, { case: id, call: asked, ...rest }) => {
  const { staff, userId } = access,
    call = [...PRACTICE_CALLS.game, ...PRACTICE_CALLS.post].find(one => one === asked);
  if (typeof id !== "string" || !call || Object.keys(rest).length) return empty(400);
  const limited = await tooMany(access);
  if (limited) return limited;
  const { answers, left } = await practiceOf(me(access)),
    past = left.find(one => one.id === id);
  const calls: readonly string[] = PRACTICE_CALLS[past?.about.kind === "game" ? "game" : "post"];
  if (past && !calls.includes(call)) return empty(400);
  const kept = past && (await keepAnswer(staff, past, call));
  if (kept === 404 || (!past && !(await stillHere(staff)))) return empty(404);
  const mine =
    past && kept
      ? { call, teamCall: past.team }
      : (past ? await answersOf(userId) : answers).find(({ caseRef }) => caseRef === id);
  if (!mine) throw new GameError(pickStaffWords("en").shell.changed, 409);
  const [line] = await roomLines(past ? [past.line] : await linesCalled([id]), access);
  const answer: PracticeAnswer = {
    call: mine.call,
    team: mine.teamCall as PracticeAnswer["team"],
    line: line!,
    next: await practiceRoom(access),
  };
  return Response.json(answer, { status: kept ? 200 : 409 });
};
