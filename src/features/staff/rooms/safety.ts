import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { standing, STEP_REASONS, STEPS, STRIKE_REASONS, SUSPEND_DAYS, type StandingRefusal } from "../../accounts/accounts.ts";
import { commandId, empty } from "../../actions/actions.ts";
import { GameError } from "../../games/games.ts";
import { blot } from "../../record/record.ts";
import { systemClock } from "../../../lib/clock.ts";
import { takeStanding } from "../repository.ts";
import { LIFT_WHY_LONGEST, STRIKE_NOTE_LONGEST, type Decided, type Refused, type Standing } from "./safety.browser.ts";
import type { PressRun } from "./shell.ts";

const { shell: words, account, standing: w } = pickStaffWords("en");
const refusals: Record<Exclude<StandingRefusal, "missing">, string> = {
  leaving: w.leaving, staff: account.onStaff, gone: w.isGone, held: w.already, last: w.last, changed: words.changed,
};

export async function standingOf(id: string): Promise<Standing> {
  const { strikes, holds, hold, ...rest } = await standing().of(id);
  const row = ({ fromAt, until, ...one }: (typeof holds)[number]) => ({ ...one, at: fromAt.toISOString(), until: until?.toISOString() ?? null });
  return { ...rest, holds: holds.map(row), hold: hold && row(hold),
    strikes: strikes.map(({ givenAt, fadesAt, ...one }) => ({ ...one, at: givenAt.toISOString(), fades: fadesAt.toISOString() })) };
}

/** Words that were typed, or null for anything Postgres can't keep or that is longer than its box. */
const typedIn = (value: unknown, longest: number) =>
  typeof value === "string" && !value.includes("\0") && value.trim().length <= longest ? value.trim() : null;
/** More than can run at once. */
const MOST_HOLDS = 20;
const only = (fields: Record<string, unknown>, ...names: string[]) =>
  Object.keys(fields).length === names.length && names.every(name => Object.hasOwn(fields, name));

/** What was pressed, or null when it is not one of the three. Only a strike and a suspension have a reason from the list. */
function readPress(fields: Record<string, unknown>) {
  if (fields.do === "strike" && only(fields, "do", "reason", "note", "step")) {
    const reason = STEP_REASONS.find(one => one === fields.reason), step = STEPS.find(one => one === fields.step);
    const note = typedIn(fields.note, STRIKE_NOTE_LONGEST);
    return reason && step && note !== null ? { do: "strike" as const, reason, step, note: note || null } : null;
  }
  if (fields.do === "hold" && only(fields, "do", "reason", "note", "days")) {
    const reason = STRIKE_REASONS.find(one => one === fields.reason), days = SUSPEND_DAYS.find(one => one === fields.days);
    const note = typedIn(fields.note, STRIKE_NOTE_LONGEST);
    return reason && days && note !== null ? { do: "hold" as const, reason, days, note: note || null } : null;
  }
  if (fields.do === "lift" && only(fields, "do", "holds", "why")) {
    const why = typedIn(fields.why, LIFT_WHY_LONGEST), { holds } = fields;
    const ids = Array.isArray(holds) && holds.length <= MOST_HOLDS ? holds.filter((id): id is string => typeof id === "string" && /^[\w-]{1,64}$/.test(id)) : [];
    return why && Array.isArray(holds) && ids.length && ids.length === holds.length ? { do: "lift" as const, holds: ids, why } : null;
  }
  return null;
}

/** Gives a strike, suspends, or lifts a suspension. */
export const decideStanding: PressRun = async (access, fields, { request, params }) => {
  const { staff, userId, needs } = access, about = params.id ?? "", on = { own: about === userId, job: null };
  needs(fields.do === "lift" ? "lift" : "reports", on);
  const input = readPress(fields), id = request.headers.get("Idempotency-Key");
  if (!input || !id || !commandId.test(id)) return empty(400);
  if (!(await takeStanding(userId)).allowed) throw new GameError(words.limited, 429);
  // All staff read a note, so what is personal in it is blotted out first.
  const blotted = (note: string | null) => note && blot(note, new Date(systemClock.epochMs()));
  const press = { actorId: userId, job: staff.job, doneAlone: false }, rows = standing();
  const because = (reason: keyof typeof w.reasons, note: string | null) => w.reasons[reason] + (note ? ": " + note : "");
  const decided = await (input.do === "lift" ? rows.lift(about, { ...press, why: input.why }, input)
    : input.do === "hold" ? rows.hold(about, { ...press, why: because(input.reason, input.note) },
      { ...input, id, note: input.note && blotted(w.holdNote(w.reasons[input.reason], input.note)) })
    : rows.strike(about, { ...press, why: because(input.reason, input.note) },
      { ...input, id, note: blotted(input.note) }));
  if (decided === "missing") return empty(404);
  if (typeof decided === "string") return Response.json({ says: refusals[decided], standing: await standingOf(about) } satisfies Refused, { status: 409 });
  return Response.json({ until: decided.until?.toISOString() ?? null, standing: await standingOf(about) } satisfies Decided);
};
