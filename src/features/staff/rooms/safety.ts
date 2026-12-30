import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import {
  selvesOf,
  standing,
  STEP_REASONS,
  STEPS,
  STRIKE_REASONS,
  SUSPEND_DAYS,
  type StandingRefusal,
} from "../../accounts/accounts.ts";
import { commandId, empty } from "../../actions/actions.ts";
import { safetyRows } from "../../childsafety/childsafety.ts";
import { GameError } from "../../games/games.ts";
import { refundsOf, type Refunds } from "../../membership/membership.ts";
import { blot, namesOf } from "../../record/record.ts";
import { systemClock } from "../../../lib/clock.ts";
import { may } from "../jobs.ts";
import {
  askWith,
  closedWith,
  makeAsk,
  settleAsk,
  stillHere,
  stillOnStaff,
  takeStanding,
  type AskTx,
} from "../repository.ts";
import { moneyOn } from "../../money/money.ts";
import { ASK_WHY_LONGEST, type CodeProblem } from "./asks.browser.ts";
import {
  askerGone,
  banAsks,
  checkBan,
  endsWithAsker,
  isCodeProblem,
  kindOf,
  KINDS,
  noCode,
  seatOf,
  typedCode,
  yesTo,
} from "./asks.ts";
import { listIn } from "./payday.ts";
import {
  LIFT_WHY_LONGEST,
  STRIKE_NOTE_LONGEST,
  type Asked,
  type Decided,
  type Refused,
  type SafetyRow,
  type SafetyView,
  type Standing,
} from "./safety.browser.ts";
import { pressOf } from "./record.ts";
import { refundRoom } from "./refunds.ts";
import type { Access, PressRun } from "./shell.ts";

const { shell: words, account, standing: w, secondYes } = pickStaffWords("en");
const refusals: Record<Exclude<StandingRefusal, "missing">, string> = {
  leaving: w.leaving,
  staff: account.onStaff,
  gone: w.isGone,
  held: w.already,
  last: w.last,
  changed: w.changed,
};

export async function standingOf(access: Pick<Access, "staff" | "userId">, id: string): Promise<Standing> {
  const { staff, userId } = access,
    { strikes, holds, hold, heldBy, ...rest } = await standing().of(id),
    [ask = null] = await banAsks(access, id);
  const open =
    !ask &&
    !rest.onStaff &&
    (!hold || !!hold.until) &&
    may(staff.job, staff.ticks, KINDS.ban.ask, { own: (await selvesOf(userId)).includes(id), job: null });
  const seat = open && (await seatOf(staff, { about: id, askedById: userId, payload: { first: heldBy } }, "ban"));
  const row = ({ fromAt, until, ...one }: (typeof holds)[number]) => ({
    ...one,
    at: fromAt.toISOString(),
    until: until?.toISOString() ?? null,
  });
  return {
    ...rest,
    holds: holds.map(row),
    hold: hold && row(hold),
    ask,
    bans: !open ? null : seat === "alone" ? "alone" : "ask",
    strikes: strikes.map(({ givenAt, fadesAt, ...one }) => ({
      ...one,
      at: givenAt.toISOString(),
      fades: fadesAt.toISOString(),
    })),
  };
}

/** Words that were typed, or null for anything Postgres can't keep or that is longer than its box. */
export const typedIn = (value: unknown, longest: number) =>
  typeof value === "string" && !value.includes("\0") && value.trim().length <= longest ? value.trim() : null;
/** More than can run at once. */
const MOST_HOLDS = 20;
/** Whether a body has these fields and no other. */
export const only = (fields: Record<string, unknown>, ...names: string[]) =>
  Object.keys(fields).length === names.length && names.every(name => Object.hasOwn(fields, name));

/** What was pressed, or null when it is not one of the three. Only a strike and a suspension have a reason from the list. */
function readPress(fields: Record<string, unknown>) {
  if (fields.do === "strike" && only(fields, "do", "reason", "note", "step")) {
    const reason = STEP_REASONS.find(one => one === fields.reason),
      step = STEPS.find(one => one === fields.step);
    const note = typedIn(fields.note, STRIKE_NOTE_LONGEST);
    return reason && step && note !== null ? { do: "strike" as const, reason, step, note: note || null } : null;
  }
  if (fields.do === "hold" && only(fields, "do", "reason", "note", "days")) {
    const reason = STRIKE_REASONS.find(one => one === fields.reason),
      days = SUSPEND_DAYS.find(one => one === fields.days);
    const note = typedIn(fields.note, STRIKE_NOTE_LONGEST);
    return reason && days && note !== null ? { do: "hold" as const, reason, days, note: note || null } : null;
  }
  if (fields.do === "lift" && only(fields, "do", "holds", "why")) {
    const why = typedIn(fields.why, LIFT_WHY_LONGEST),
      { holds } = fields;
    const ids =
      Array.isArray(holds) && holds.length <= MOST_HOLDS
        ? holds.filter((id): id is string => typeof id === "string" && /^[\w-]{1,64}$/.test(id))
        : [];
    return why && Array.isArray(holds) && ids.length && ids.length === holds.length
      ? { do: "lift" as const, holds: ids, why }
      : null;
  }
  return null;
}

/** Gives a strike, suspends, or lifts a suspension. */
export const decideStanding: PressRun = async (access, fields, { request, params }) => {
  const { userId, needs } = access,
    about = params.id ?? "",
    on = { own: (await selvesOf(userId)).includes(about), job: null };
  needs(fields.do === "lift" ? "lift" : "reports", on);
  const input = readPress(fields),
    id = request.headers.get("Idempotency-Key");
  if (!input || !id || !commandId.test(id)) return empty(400);
  if (!(await takeStanding(userId)).allowed) throw new GameError(words.limited, 429);
  // All staff read a note, so what is personal in it is blotted out first.
  const blotted = (note: string | null) => note && blot(note, new Date(systemClock.epochMs()));
  const press = {
      ...pressOf(access),
      still: (tx: Parameters<typeof stillOnStaff>[0]) => stillOnStaff(tx, access.staff, about),
    },
    rows = standing();
  const decided = await (input.do === "lift"
    ? rows.lift(about, { ...press, why: input.why }, input)
    : input.do === "hold"
      ? rows.hold(
          about,
          { ...press, why: input.note ?? undefined },
          { ...input, id, note: input.note && blotted(w.holdNote(w.reasons[input.reason], input.note)) },
        )
      : rows.strike(about, { ...press, why: input.note ?? undefined }, { ...input, id, note: blotted(input.note) }));
  if (decided === "missing") return empty(404);
  if (typeof decided === "string")
    return Response.json({ says: refusals[decided], standing: await standingOf(access, about) } satisfies Refused, {
      status: 409,
    });
  return Response.json({
    until: decided.until?.toISOString() ?? null,
    standing: await standingOf(access, about),
  } satisfies Decided);
};

/** Who waits for a second yes, who is suspended or gone, and who was. */
export async function safetyRoom(access: Access): Promise<SafetyView> {
  const { on, over } = await standing().everyone(),
    closed = await closedWith(on.filter(({ until }) => !until).map(({ userId }) => userId));
  const name = await namesOf([
    ...[...on, ...over].flatMap(({ madeById, liftedById }) => [madeById, liftedById]),
    ...closed.map(({ answeredById }) => answeredById),
  ]);
  const row = ({
    id,
    userId,
    user,
    reason,
    fromAt,
    until,
    liftedAt,
    madeById,
    liftedById,
  }: (typeof on)[number]): SafetyRow => {
    const yes = until ? undefined : closed.find(({ subjectId }) => subjectId === userId);
    return {
      id,
      account: userId,
      name: user.name,
      reason,
      at: fromAt.toISOString(),
      until: until?.toISOString() ?? null,
      by: name(madeById),
      lifted: liftedAt && { by: name(liftedById), at: liftedAt.toISOString() },
      yes: yes ? { why: yes.why, by: name(yes.answeredById), alone: yes.doneAlone } : null,
    };
  };
  return {
    now: systemClock.epochMs(),
    you: access.viewer.name,
    asks: await banAsks(access),
    held: on.map(row),
    ended: over.map(row),
  };
}

/** Runs an ask or an answer. A refusal that says why comes with the account it is about as it is now, so the next press is about that. */
async function asked(
  access: Access,
  about: string | null,
  press: () => Promise<"missing" | "answered" | "waiting" | CodeProblem | null>,
  refunds?: Refunds,
) {
  const now = async (): Promise<Asked> => ({
    standing: about && may(access.staff.job, access.staff.ticks, "reports") ? await standingOf(access, about) : null,
    ...(about && refunds && { refund: await refundRoom(access, about, refunds) }),
  });
  let says: string;
  try {
    const no = await press();
    if (no === "missing") return empty(404);
    if (isCodeProblem(no)) return noCode(no);
    if (!no) return Response.json(await now());
    says = secondYes[no === "waiting" ? "already" : "answered"];
  } catch (cause) {
    if (!(cause instanceof GameError) || cause.status !== 409) throw cause;
    says = cause.message;
  }
  return Response.json({ says, ...(await now()) }, { status: 409 });
}

/**
 * Asks for an account to be closed for good. Nothing about the account changes until someone says yes. `case` comes from the
 * Owner's page about a child safety case, and only one that was reported, about something this account sent, is an answer to it.
 */
export const askForGood: PressRun = async (access, fields) => {
  const { kind, account: about, reason: code, why: typed, case: from } = fields,
    { needs, userId, staff } = access;
  needs("ban_ask", { own: typeof about === "string" && (await selvesOf(userId)).includes(about), job: null });
  if (from !== undefined) needs("owner");
  const reason = STRIKE_REASONS.find(one => one === code),
    why = typedIn(typed, ASK_WHY_LONGEST);
  if (
    !only(fields, "kind", "account", "reason", "why", ...(from === undefined ? [] : ["case"])) ||
    kind !== "ban" ||
    typeof about !== "string" ||
    !/^[\w-]{1,64}$/.test(about) ||
    !reason ||
    !why
  )
    return empty(400);
  if (from !== undefined && (typeof from !== "string" || !/^[\w-]{1,64}$/.test(from) || reason !== "child_safety"))
    return empty(400);
  if (!(await takeStanding(userId)).allowed) throw new GameError(words.limited, 429);
  if (typeof from === "string" && !(await safetyRows().reported(from, about))) return empty(404);
  return asked(access, about, () =>
    makeAsk(
      { staff, press: { ...pressOf(access), why } },
      { kind, subject: { kind: "account", id: about }, why, room: KINDS.ban.room, detail: { reason } },
      (tx, at) => checkBan(tx, about, at, reason),
    ),
  );
};

/** Reads the answer to an ask, or null when it isn't one: a no has its why, and a yes about money the six numbers and the list that was seen. */
function answerIn(
  fields: Parameters<PressRun>[1],
  money: (typeof KINDS)[keyof typeof KINDS]["money"],
  root: App.Locals["root"],
) {
  const { do: act } = fields;
  if (act === "take-back") return only(fields, "do") ? { act } : null;
  if (act === "no") {
    const why = typedIn(fields.why, ASK_WHY_LONGEST);
    return why && only(fields, "do", "why") ? { act, why } : null;
  }
  if (act !== "yes") return null;
  const code = money?.code ? typedCode(fields.code, root) : undefined,
    saw = money?.list ? listIn(fields.list) : undefined;
  if (code === null || saw === null) return null;
  return only(fields, "do", ...(money?.code ? ["code"] : []), ...(saw ? ["list"] : [])) ? { act, code, saw } : null;
}

/** Answers an ask, or takes one's own back. Any kind is answered here, and `KINDS` says who may and what a yes does. */
export const answerAsk: PressRun = async (access, fields, { params, locals }) => {
  const { staff, userId } = access,
    ask = await askWith(params.id ?? ""),
    name = ask && kindOf(ask.kind);
  if (!ask || !name) return empty(404);
  const kind = KINDS[name],
    can = (power: typeof kind.ask) => may(staff.job, staff.ticks, power);
  if ((!can(kind.ask) && !can(kind.yes)) || (kind.money && !moneyOn(locals.root))) return empty(404);
  const typed = answerIn(fields, kind.money, locals.root);
  if (!typed) return empty(400);
  const { act, why, code, saw } = typed;
  if (!(await takeStanding(userId)).allowed) throw new GameError(words.limited, 429);
  const { room } = kind,
    by = { staff, press: { ...pressOf(access), why: why ?? undefined } };
  const yes = yesTo(access, ask, name, locals.root, saw),
    { seat, money } = yes;
  // What a no or a take-back was about is in the line when no account is.
  const detail = ask.subject ? undefined : kind.detail?.(ask);
  const { over } = kind,
    run = over && ((tx: AskTx) => over(tx, ask, userId, why ?? null));
  const settle = () =>
    settleAsk(
      ask,
      act === "yes" && kind.why ? { staff, press: { ...by.press, why: kind.why(ask) } } : by,
      act === "yes"
        ? { ...yes, code }
        : act === "no"
          ? { answer: "no", action: "ask.refuse", room, detail, money, seat, run }
          : {
              answer: "taken_back",
              action: "ask.take_back",
              room,
              detail,
              money,
              run,
              seat: async () => (ask.askedById === userId && can(kind.ask) ? { doneAlone: false } : null),
            },
    );
  return asked(
    access,
    ask.subject?.kind === "account" ? ask.about : null,
    async () => {
      // Only for someone whose yes would count. Anybody else is refused below, as ever.
      const asks =
        act === "yes" &&
        ask.answer === null &&
        endsWithAsker(name) &&
        ["second", "alone"].includes(await seatOf(staff, ask, name)) &&
        (await stillHere(staff));
      const takeBack = (why: string, still: (tx: AskTx) => Promise<boolean>) =>
        settleAsk(
          ask,
          { staff, press: { ...by.press, why } },
          {
            answer: "taken_back",
            action: "ask.take_back",
            room,
            detail,
            money,
            run,
            seat: async tx => ((await still(tx)) ? { doneAlone: false } : null),
          },
        );
      const gone = asks ? await askerGone(ask, name) : null;
      // Somebody can have put whoever asked back to work since, or answered it. Then this yes goes on as any other.
      if (gone && !(await takeBack(gone, async tx => !!(await askerGone(ask, name, tx)))))
        throw new GameError(gone, 409);
      const ends = asks ? await kind.before?.(ask, locals.root) : null;
      if (ends) {
        await takeBack(ends, async () => true);
        throw new GameError(ends, 409);
      }
      const no = await settle();
      // A yes that was kept and never finished is finished by the next one, which is then told that it was answered, or that it failed.
      const said = act === "yes" && (!no || (no === "answered" && (await askWith(ask.id))?.answer === "yes"));
      const failed = said && (await kind.finish?.(ask, locals.root));
      if (failed) throw new GameError(failed, 409);
      return no;
    },
    name === "refund" ? refundsOf(locals.root) : undefined,
  );
};
