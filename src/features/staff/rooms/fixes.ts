import { systemClock, type Clock } from "../../../lib/clock.ts";
import type { AppRoot } from "../../../lib/server/root.ts";
import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { empty } from "../../actions/actions.ts";
import { GameError } from "../../games/games.ts";
import {
  anyPaid,
  closedMonths,
  FIX_ASK,
  fixLooks,
  fixMonth,
  fixProblem,
  FixRefused,
  ODD_MONEY,
  oddMoney,
  splitsOf,
  stillOdd,
  toMonth,
  type Fix,
  type FixProblem,
  type LedgerTx,
  type OddMoney,
} from "../../money/money.ts";
import { blot, namesOf } from "../../record/record.ts";
import { may } from "../jobs.ts";
import { aloneWith, askAboutMoney, called, newestAsk, stillHere, takeStanding } from "../repository.ts";
import { MOST_CENTS } from "./ai.browser.ts";
import { ASK_WHY_LONGEST } from "./asks.browser.ts";
import { fixAsks, isCodeProblem, noCode, typedCode, yesTo } from "./asks.ts";
import type { FixLook, FixRow, FixSeen, FixView } from "./fixes.browser.ts";
import { pressOf, refusal } from "./record.ts";
import { only, typedIn } from "./safety.ts";
import type { Access, PressRun } from "./shell.ts";

const { secondYes, shell } = pickStaffWords("en"),
  { fix: w } = pickMoneyDeskWords("en");
const refuse = (says: string) => new GameError(says, 409);
const SAYS: Record<FixProblem, string> = {
  early: w.wrong.early,
  nothing: w.wrong.amount,
  month: w.wrong.month,
  gone: w.wrong.gone,
  owed: w.wrong.owed,
};
/** Says why a fix can't be made any more. */
export function fixOver(cause: unknown): never {
  throw cause instanceof FixRefused ? refuse(SAYS[cause.problem]) : cause;
}

/** The fix that an ask keeps. */
export const fixOf = ({ makerUserId, cents, about, says }: Record<string, unknown>): Fix =>
  typeof makerUserId === "string"
    ? { makerUserId, cents: Number(cents), about: toMonth(String(about)), says: String(says) }
    : { cents: Number(cents) };
/** All it would do now. The month can close before the yes, so no ask keeps which one it goes on. */
export async function fixSeen(kept: Record<string, unknown>, now: Date): Promise<FixSeen> {
  const fix = fixOf(kept),
    { makerUserId: maker } = fix,
    name = await namesOf(maker ? [maker] : []);
  return {
    cents: fix.cents,
    maker: maker ? { name: name(maker) } : null,
    month: await fixMonth(now),
    about: fix.makerUserId === undefined ? null : fix.about,
    says: fix.makerUserId === undefined ? null : fix.says,
    settles: (kept.settles ?? null) as FixSeen["settles"],
  };
}

/** Refuses a fix that settles something which fits the books by now, or which another fix settled. `about` is that thing's id, and it is asked under the ledger's lock. */
export async function mustNotFit(tx: LedgerTx, about: string, settles: unknown): Promise<void> {
  if (settles && !(await stillOdd(tx, about, settles as Omit<OddMoney, "id">))) throw refuse(w.wrong.odd);
}

/** Whose money a fix is: the maker's, and that of everyone who shares their studio in the month it is written in. */
export async function whoseFix({ makerUserId: maker }: Fix, now: Date, tx?: LedgerTx): Promise<string[]> {
  if (maker === undefined) return [];
  const shares = await splitsOf([maker], tx);
  return [...new Set([maker, ...shares(maker, await fixMonth(now, tx)).map(({ userId }) => userId)])];
}

/** Put a mistake right. */
export async function fixRoom(access: Access, root: AppRoot, clock: Clock = systemClock): Promise<FixView> {
  const now = new Date(clock.epochMs()),
    { rows, sure } = await oddMoney(root, now);
  return {
    now: now.getTime(),
    can: may(access.staff.job, access.staff.ticks, "money_move"),
    early: !(await anyPaid()),
    months: (await closedMonths()).filter(({ state }) => state === "final").map(({ month }) => month),
    odd: rows.map(({ id, what, why, cents, number }) => ({ id, what, why, cents, number })),
    sure,
    asks: await fixAsks(access),
    last: await newestAsk(FIX_ASK),
  };
}
/** What the list of money rooms says of it, or null while nobody ever paid. */
export async function fixRow(access: Access): Promise<FixRow | null> {
  if (!(await anyPaid())) return null;
  const asks = await fixAsks(access);
  return {
    ask: asks.some(({ seat }) => seat === "second" || seat === "alone") ? "yours" : asks.length ? "asked" : null,
  };
}

type Typed = { cents: number; why: string; odd?: string; studio?: string; about?: string };
/** What was typed, or null when it isn't of the shape. What it says can still be wrong. */
function typedFix({ against, studio, cents, about, why: said, odd, ...rest }: Record<string, unknown>): Typed | null {
  const why = typedIn(said, ASK_WHY_LONGEST),
    look = rest.look === true;
  if (
    !why ||
    typeof cents !== "number" ||
    !Number.isInteger(cents) ||
    Math.abs(cents) > MOST_CENTS ||
    (odd !== undefined && typeof odd !== "string")
  )
    return null;
  if (
    look
      ? !only(rest, "look")
      : !only(rest, "code", "alone", "last") ||
        typeof rest.alone !== "boolean" ||
        (rest.last !== null && typeof rest.last !== "string")
  )
    return null;
  if (against === "books") return studio === undefined && about === undefined ? { cents, why, odd } : null;
  const handle = typedIn(studio, 100);
  return against === "maker" && handle && typeof about === "string" ? { cents, why, odd, studio: handle, about } : null;
}
/** The fix that was typed, checked against the books. It throws the words for what is wrong with it. */
async function readFix({ cents, why, odd, studio, about }: Typed, root: AppRoot, now: Date) {
  // A fix of 0 moves nothing, so it has to settle something, and a maker's line always has an amount.
  if (!cents && (studio !== undefined || odd === undefined)) throw refuse(w.wrong.amount);
  const maker = studio === undefined ? undefined : (await called("@" + studio)).people[0];
  if (studio !== undefined && !maker) throw refuse(w.wrong.studio);
  if (about !== undefined && !(await closedMonths()).some(({ month, state }) => month === about && state === "final"))
    throw refuse(w.wrong.month);
  const fix: Fix = maker ? { makerUserId: maker, cents, about: toMonth(about!), says: blot(why, now) } : { cents };
  const problem = await fixLooks(fix, now);
  if (problem) throw refuse(SAYS[problem]);
  if (odd === undefined) return { fix, settles: null };
  const { rows, sure } = await oddMoney(root, now),
    found = rows.find(({ id }) => id === odd);
  if (!found) throw refuse(sure ? w.wrong.odd : w.wrong.unsure);
  const { what, why: odds, number, paymentId, state } = found;
  return {
    fix,
    settles: { what, why: odds, cents: found.cents, number, ...(paymentId !== undefined && { paymentId, state }) },
  };
}

/**
 * Puts a mistake right, with two people. With `look` it only says what that would do, and keeps nothing. Else it asks for a second yes, with the six numbers. `alone` is
 * what the person read: that nobody else can say yes. Then the one press asks and says yes. `last` is the newest ask their page knew of. A fix is only in our books, so no provider is told of it.
 */
export const askForFix: PressRun = async (access, fields, { locals: { root } }) => {
  const typed = typedFix(fields),
    look = fields.look === true,
    code = look ? undefined : typedCode(fields.code, root);
  if (!typed || code === null) return empty(400);
  const no = refusal(await takeStanding(access.userId));
  if (no) return no;
  if (!(await stillHere(access.staff))) return empty(404);
  const now = new Date(systemClock.epochMs()),
    { fix, settles } = await readFix(typed, root, now),
    kept = { ...fix, ...(settles && { settles }) },
    { why, odd } = typed;
  if (!code) {
    const alone = await aloneWith(["money_move"], {
      writer: "",
      reporters: [...(await whoseFix(fix, now)), access.userId],
    });
    return Response.json({ fix: await fixSeen(kept, now), alone } satisfies FixLook);
  }
  // One waits for each studio, one for the books, and one for each thing that doesn't fit, so a press that is sent again is the same ask.
  const subject =
    odd === undefined
      ? { kind: FIX_ASK, id: fix.makerUserId === undefined ? "books" : "fix-" + fix.makerUserId }
      : { kind: ODD_MONEY, id: odd };
  const made = await askAboutMoney(
    { staff: access.staff, press: { ...pressOf(access), why } },
    { kind: FIX_ASK, subject, why, room: "money", detail: { cents: fix.cents } },
    async (tx, at) => {
      if ((await newestAsk(FIX_ASK, tx)) !== fields.last) throw refuse(shell.fresh);
      const problem = await fixProblem(tx, fix, at);
      if (problem) throw refuse(SAYS[problem]);
      await mustNotFit(tx, subject.id, settles);
      return { ...kept, first: await whoseFix(fix, at, tx) };
    },
    { code, ...(fields.alone === true && { alone: ask => yesTo(access, ask, FIX_ASK, root) }) },
  );
  if (made.no !== null)
    return made.no === "missing"
      ? empty(404)
      : isCodeProblem(made.no)
        ? noCode(made.no)
        : Response.json({ says: secondYes.already }, { status: 409 });
  return Response.json({ done: made.done });
};
