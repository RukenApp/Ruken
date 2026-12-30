import { systemClock } from "../../../lib/clock.ts";
import type { AppRoot } from "../../../lib/server/root.ts";
import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { empty } from "../../actions/actions.ts";
import { GameError } from "../../games/games.ts";
import {
  askAbout,
  coinflowSaid,
  isAnother,
  lostPayouts,
  SAID_ASK,
  searchedOf,
  searchWord,
  standsAt,
  WrittenRefused,
  writtenProblem,
  type LostPayout,
  type Stands,
  type WrittenAnswer,
  type WrittenProblem,
} from "../../money/money.ts";
import { namesOf } from "../../record/record.ts";
import { may } from "../jobs.ts";
import {
  aloneWith,
  askAboutMoney,
  keepSaved,
  openAsks,
  stillHere,
  takeStanding,
  type Ask,
  type AskTx,
} from "../repository.ts";
import { ASK_WHY_LONGEST, type CoinflowSays } from "./asks.browser.ts";
import { isCodeProblem, noCode, saidAsks, typedCode, yesTo } from "./asks.ts";
import type { LostPay, PayoutAnswer } from "./lost-pay.browser.ts";
import { pressOf, refusal } from "./record.ts";
import { only, typedIn } from "./safety.ts";
import type { Access, PressRun } from "./shell.ts";

// A payout nobody can explain. Somebody writes to Coinflow, and two people then enter what it answered. Nothing here sends money, and Coinflow is asked right before each of the two presses.

const { shell, secondYes } = pickStaffWords("en"),
  {
    payday: { lost: w },
    close: {
      fine: { ruken },
    },
  } = pickMoneyDeskWords("en");
/** What Coinflow can have answered, as a press names it and as the books do. */
const SAID: Record<CoinflowSays, WrittenAnswer["said"]> = {
  arrived: "arrived",
  not_sent: "never-sent",
  came_back: "came-back",
};
const saysOf = (said: unknown) => (Object.keys(SAID) as CoinflowSays[]).filter(one => SAID[one] === said);
const isSays = (typed: unknown): typed is CoinflowSays => typeof typed === "string" && Object.hasOwn(SAID, typed);

const WHY: Record<WrittenProblem, string> = {
  off: w.down,
  down: w.down,
  state: shell.fresh,
  early: shell.fresh,
  number: w.badNumber,
  old: w.old,
  changed: w.changed,
};
function writtenOver(cause: unknown): never {
  throw cause instanceof WrittenRefused ? new GameError(WHY[cause.problem], 409) : cause;
}
const isSame = (one: Stands, other: Stands) =>
  one.state === other.state && one.turn === other.turn && one.search === other.search;

/** What an ask keeps: the answer, and how the payout stood when it was asked. */
function kept({ about, payload }: Ask): { answer: WrittenAnswer; stands: Stands } {
  const { said, number, stands } = payload as Omit<WrittenAnswer, "payoutId"> & { stands: Stands };
  return { answer: { payoutId: about, said, number }, stands };
}
/** What an ask says Coinflow answered, for whoever reads it. */
export function saidOf({ payload }: Ask): { said: CoinflowSays; number: string | null } {
  return {
    said: saysOf(payload.said)[0] ?? "arrived",
    number: typeof payload.number === "string" ? payload.number : null,
  };
}
/** Asks Coinflow once more, right before the yes and outside its transaction. Answers why the ask is over, when Coinflow says something else by now or the payout stands somewhere else. */
export async function saidOver(ask: Ask, root: AppRoot): Promise<string | null> {
  return isSame(await askAbout(root, ask.about).catch(writtenOver), kept(ask).stands) ? null : w.changed;
}
/** Enters it, in the transaction of the yes. */
export async function enterSaid(tx: AskTx, ask: Ask): Promise<void> {
  const { answer, stands } = kept(ask);
  await coinflowSaid(tx, answer, stands).catch(writtenOver);
}

const STANDS = {
  sending: "asking-coinflow",
  sent: "asking-coinflow",
  paid: "arrived",
  failed: "not-sent",
  returned: "came-back",
} as const satisfies Record<LostPayout["state"], LostPay["state"]>;
async function cardsOf(access: Access, rows: readonly LostPayout[]): Promise<LostPay[]> {
  if (!rows.length) return [];
  const { staff, userId } = access,
    moves = may(staff.job, staff.ticks, "money_move"),
    asks = await saidAsks(access),
    name = await namesOf(rows.flatMap(({ userId: whose }) => whose ?? [])),
    searched = await searchedOf(rows.map(({ id }) => id));
  return Promise.all(
    rows.map(async (row): Promise<LostPay> => {
      const ask = asks.find(({ payout }) => payout === row.id) ?? null;
      return {
        id: row.id,
        name: row.userId ? name(row.userId) : ruken,
        ...(!row.userId && { own: true }),
        cents: row.cents,
        since: row.sentAt.toISOString(),
        reason: row.reason,
        ...searched(row.id),
        ask,
        state: ask ? "asked" : row.lost ? "asking-coinflow" : STANDS[row.state],
        can: moves && !ask ? row.can.flatMap(saysOf) : [],
        alone:
          moves &&
          (await aloneWith(["money_move"], { writer: "", reporters: [...(row.userId ? [row.userId] : []), userId] })),
      };
    }),
  );
}
/** Every payout nobody can explain, those whose answer was written down lately, and `picked`. With `picked` alone, only that one. `of` is whose the page is about: makers' pay, or Ruken's own cash-outs. */
export const lostPays = async (
  access: Access,
  picked: string | null,
  { alone = false, of }: { alone?: boolean; of?: "makers" | "ruken" } = {},
): Promise<LostPay[]> =>
  alone && !picked ? [] : cardsOf(access, await lostPayouts({ picked: picked ?? undefined, alone, of }));

/** Reads what somebody says Coinflow wrote, or null when it isn't all there. Only a payout that was never sent can have no number. */
function saidIn(fields: Parameters<PressRun>[1], root: App.Locals["root"]) {
  const { coinflowSays: says, alone, search, reference } = fields,
    why = typedIn(fields.why, ASK_WHY_LONGEST),
    code = typedCode(fields.code, root),
    number = reference === null ? null : typedIn(reference, 200);
  if (!only(fields, "coinflowSays", "reference", "why", "code", "alone", "search")) return null;
  if (!isSays(says) || !why || !code || typeof alone !== "boolean") return null;
  if (!number && (says !== "not_sent" || reference !== null)) return null;
  if (search !== null && typeof search !== "string") return null;
  return { says, why, code, number, alone, search };
}

/**
 * Asks Coinflow about a payout again, `{ look: true }`, or enters what it wrote, `{ coinflowSays, reference, why, code, alone, search }`, which asks for a second yes. `reference` is Coinflow's own number
 * for the payout, and null for one that was never sent and that we have no number of. `search` is what the page said of Coinflow's search. When a new look says something else, nothing is written down, because
 * nobody read that yet. Someone alone says yes with the same press. Either way Coinflow is asked first, and what it says is written down and can move the payout.
 */
export const pressPayout: PressRun = async (access, fields, { params: { payout: id = "" }, locals: { root } }) => {
  const { staff, userId } = access,
    typed = fields.look === true && only(fields, "look") ? "look" : saidIn(fields, root);
  if (!typed) return empty(400);
  const no = refusal(await takeStanding(userId));
  if (no) return no;
  const before = await standsAt(id),
    pay = async () => (await lostPays(access, id, { alone: true }))[0] ?? null;
  if (!before || !(await stillHere(staff))) return empty(404);
  const refused = async (text: string) => Response.json({ says: text, pay: await pay() }, { status: 409 });
  // Coinflow isn't asked again for a press that was sent twice.
  if (typed !== "look" && (await openAsks([SAID_ASK], id)).length) return refused(secondYes.already);
  try {
    const stands = await askAbout(root, id);
    if (typed === "look") {
      const line = {
        actor: "person",
        actorId: userId,
        job: staff.job,
        doneAlone: false,
        at: new Date(systemClock.epochMs()),
        action: "payout.look",
        room: "money",
        subjectKind: "payout",
        subjectId: id,
        detail: { state: stands.state },
      } as const;
      return (await keepSaved(staff, line))
        ? Response.json({
            pay: await pay(),
            same: isSame({ ...before, ...(before.search === "down" && { search: stands.search }) }, stands),
          } satisfies PayoutAnswer)
        : empty(404);
    }
    const { says, why, code, number, alone, search } = typed;
    // That explained it, or it isn't what they read any more. A page doesn't say which other payout it is about, so a new one counts too.
    if (
      before.state !== stands.state ||
      search !== searchWord(stands.search) ||
      (isAnother(stands.search) && before.search !== stands.search)
    )
      return refused(w.changed);
    const [row] = await lostPayouts({ picked: id, alone: true }),
      answer: WrittenAnswer = { payoutId: id, said: SAID[says], number };
    if (!row) return empty(404);
    const made = await askAboutMoney(
      { staff, press: { ...pressOf(access), why } },
      { kind: SAID_ASK, subject: { kind: "payout", id }, why, room: "money", detail: { said: answer.said } },
      async tx => {
        const problem = await writtenProblem(tx, answer);
        if (problem) throw new WrittenRefused(problem);
        return {
          said: answer.said,
          number,
          stands: { ...stands },
          cents: row.cents,
          first: row.userId ? [row.userId] : [],
        };
      },
      { code, ...(alone && { alone: ask => yesTo(access, ask, SAID_ASK, root) }) },
    );
    if (made.no !== null)
      return made.no === "missing" ? empty(404) : isCodeProblem(made.no) ? noCode(made.no) : refused(secondYes.already);
    return Response.json({ pay: await pay(), done: made.done } satisfies PayoutAnswer);
  } catch (cause) {
    if (cause instanceof WrittenRefused) return refused(WHY[cause.problem]);
    if (cause instanceof GameError && cause.status === 409) return refused(cause.message);
    throw cause;
  }
};
