import { systemClock, type Clock } from "../../../lib/clock.ts";
import type { AppRoot } from "../../../lib/server/root.ts";
import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { empty } from "../../actions/actions.ts";
import { GameError } from "../../games/games.ts";
import {
  anyPaid,
  askForCashOut,
  askStops,
  buildCashOut,
  CASH_ASK,
  CashOutRefused,
  cashOuts,
  isAmount,
  oddPayouts,
  PaydayRefused,
  readyNow,
  RUKEN,
  rukenPlace,
  rukenPlaces,
  WAY_ASK,
  type CashOut,
  type NewPlace,
} from "../../money/money.ts";
import { namesOf } from "../../record/record.ts";
import { may } from "../jobs.ts";
import {
  aloneWith,
  answersTo,
  askAboutMoney,
  keepCashOutStop,
  keepReserve,
  openAsks,
  stillHere,
  switches,
  takeMonth,
  takeStanding,
  type Ask,
} from "../repository.ts";
import { dollars } from "../views.ts";
import { MOST_PAYOUT_CENTS } from "./ai.browser.ts";
import { ASK_WHY_LONGEST, type AskSeat, type Place } from "./asks.browser.ts";
import { cashOutAsks, isCodeProblem, noCode, typedCode, wayAsks, yesTo } from "./asks.ts";
import type { CashOutAnswer, CashOutRow, CashOutView, PastCashOut } from "./cash-out.browser.ts";
import { lostPays } from "./lost-pay.ts";
import { pressOf, refusal } from "./record.ts";
import { only, typedIn } from "./safety.ts";
import type { Access, PressRun } from "./shell.ts";

// Ruken's own money: what is ready, a cash-out that two people agree to, where it goes and what is kept back. The hourly job sends it, and nothing here does.

const { secondYes, shell } = pickStaffWords("en"),
  { cashOut: w, payday, two } = pickMoneyDeskWords("en");
/** Why a press about a cash-out was refused. */
const saysOf = ({ problem, readyCents }: CashOutRefused) =>
  ({
    off: payday.wrong.coinflow,
    down: payday.wrong.coinflow,
    odd: w.odd,
    old: payday.lost.old,
    open: w.open,
    way: w.where.moved,
    less: w.now(dollars(Number(readyCents), "en")),
    over: two.moved,
    own: payday.mine,
  })[problem];
/** Says why a yes to a cash-out doesn't count now. */
export function cashOutOver(cause: unknown): never {
  throw cause instanceof CashOutRefused ? new GameError(saysOf(cause), 409) : cause;
}
/** Asks Coinflow once more, right before the yes and outside its transaction. Answers why the ask is over: less is ready by now, or the owner chose another place. Anything else only has to wait. */
export async function cashOutEnds({ id }: Ask, root: AppRoot): Promise<string | null> {
  const { readyCents } = await askForCashOut(root).catch(cashOutOver),
    stops = await askStops(id, BigInt(readyCents));
  return !stops ? null : stops.problem === "odd" || stops.problem === "down" ? cashOutOver(stops) : saysOf(stops);
}

/** The place an ask keeps until its yes. */
export function placeIn({ bank, usdc, network, last4 }: Ask["payload"]): NewPlace {
  const end = String(last4);
  return typeof bank === "string" ? { bank, last4: end } : { usdc: String(usdc), network: String(network), last4: end };
}
/** The same as a page shows it. The whole address of a wallet is only for who has to check it: whoever can say yes, and the owner who asked. Of a bank there is only its end. */
export function placeSeen(payload: Ask["payload"], seat: AskSeat): { way: Place; address: string | null } {
  const place = placeIn(payload),
    checks = seat === "second" || seat === "alone" || seat === "own";
  return "bank" in place
    ? { way: { kind: "bank", last4: place.last4 }, address: null }
    : { way: { kind: "usdc", last4: place.last4 }, address: checks ? place.usdc : null };
}

const LEFT_OUT: Partial<Record<string, PastCashOut["state"]>> = { "no-way": "way", stopped: "stopped" };
const stateOf = ({ payout, reason }: CashOut): PastCashOut["state"] =>
  payout === "ready"
    ? "next"
    : payout === "sending" || payout === "sent"
      ? "gone"
      : payout === "left_out"
        ? (LEFT_OUT[reason ?? ""] ?? "less")
        : payout;
const HOLDS = ["less", "way", "odd"] as const;
/** Why the one that goes out next won't go, as the books and Ruken's places are now, or null when it will. */
async function holdsNow({ askId, state }: CashOut): Promise<CashOutView["holds"]> {
  const stops = state === "approved" ? await askStops(askId, null) : null;
  return HOLDS.find(one => one === stops?.problem) ?? null;
}

/** Cash out: what is ready and what it is made of, the one that waits, and those before it. `payout` is one that was picked, to ask Coinflow about. */
export async function cashOutRoom(
  access: Access,
  payout: string | null = null,
  clock: Clock = systemClock,
): Promise<CashOutView> {
  const { staff, userId } = access,
    can = may(staff.job, staff.ticks, "money_move"),
    { books, reserve, ready } = await readyNow(),
    all = await cashOuts();
  const answers = await answersTo(all.map(({ askId }) => askId)),
    name = await namesOf([...all.map(({ byId }) => byId), ...answers.map(({ answeredById }) => answeredById ?? "")]),
    [ask] = await cashOutAsks(access);
  const said = ({ askId }: CashOut) => answers.find(({ id }) => id === askId),
    newest = all[0],
    last = newest && said(newest);
  return {
    now: clock.epochMs(),
    can,
    alone: can && (await aloneWith(["money_move"], { writer: userId, reporters: [] })),
    owner: may(staff.job, staff.ticks, "owner"),
    off: !(await switches()).payouts,
    sum: {
      kept: Number(books.earned - books.spent),
      lost: Number(books.lost),
      owing: Number(books.owing),
      drawn: Number(books.drawn),
      costs: Number(reserve.costsCents),
      back: Number(reserve.backCents),
      fees: Number(books.fees),
      less: Number(ready.lessCents),
      ready: Number(ready.readyCents),
      short: Number(ready.shortCents),
      owed: Number(books.makers),
      later: Number(books.later),
    },
    open: newest?.state === "asked" || newest?.state === "approved",
    holds: newest ? await holdsNow(newest) : null,
    odd: await oddPayouts(),
    places: (await rukenPlaces()).map(({ id, kind, last4 }) => ({ id, kind, last4 })),
    ask: ask ?? null,
    ways: await wayAsks(access),
    no: last?.answer === "no" ? { by: name(last.answeredById), why: newest!.why ?? "" } : null,
    lost: await lostPays(access, payout && /^[\w-]{1,64}$/.test(payout) ? payout : null, { of: "ruken" }),
    before: all.flatMap((one): PastCashOut[] => {
      const yes = said(one);
      return yes?.answer !== "yes"
        ? []
        : [
            {
              id: one.id,
              cents: one.cents,
              at: one.at.toISOString(),
              state: stateOf(one),
              reason: one.reason,
              why: one.reason === "stopped" ? one.why : null,
              way: one.way,
              fee: one.feeCents,
              by: name(one.byId),
              yes: name(yes.answeredById),
              alone: yes.doneAlone,
            },
          ];
    }),
  };
}
/** What the list of money rooms says of it, or null while nobody ever paid. */
export async function cashOutRow(access: Access): Promise<CashOutRow | null> {
  if (!(await anyPaid())) return null;
  const asks = [...(await cashOutAsks(access)), ...(await wayAsks(access))];
  return {
    ready: Number((await readyNow()).ready.readyCents),
    ask: asks.some(({ seat }) => seat === "second" || seat === "alone") ? "yours" : asks.length ? "asked" : null,
  };
}

/** The page as it is after a press that was refused, with why. */
const refusedNow = async (access: Access, says: string) =>
  Response.json({ says, view: await cashOutRoom(access) }, { status: 409 });
const kept = async (access: Access, done: boolean) =>
  Response.json({ view: await cashOutRoom(access), done } satisfies CashOutAnswer);

/**
 * Asks to cash out: `{ cents, way, code, alone }`, where `way` is one of the places there are. Coinflow is asked first, outside any transaction, and then the cash-out and its ask
 * are kept together or not at all. Someone alone says yes with the same press. Nothing is sent here.
 */
export const startCashOut: PressRun = async (access, fields, { locals: { root } }) => {
  const { cents, way, alone } = fields,
    { staff, userId } = access,
    code = typedCode(fields.code, root),
    wayId = typedIn(way, 64);
  if (
    !isAmount(cents) ||
    !wayId ||
    !code ||
    typeof alone !== "boolean" ||
    !only(fields, "cents", "way", "code", "alone")
  )
    return empty(400);
  const no = refusal(await takeMonth(userId));
  if (no) return no;
  if (!(await stillHere(staff))) return empty(404);
  // Coinflow isn't asked again for a press that was sent twice.
  if ((await openAsks([CASH_ASK])).length) return refusedNow(access, w.open);
  try {
    const heard = await askForCashOut(root);
    const made = await askAboutMoney(
      { staff, press: { ...pressOf(access), why: w.why } },
      { kind: CASH_ASK, subject: { kind: "cash_out", id: RUKEN }, why: w.why, room: "money", detail: { cents } },
      async (tx, _at, id) => {
        await buildCashOut(tx, id, userId, { cents, wayId }, heard);
        return { cents, first: [] };
      },
      { code, ...(alone && { alone: ask => yesTo(access, ask, CASH_ASK, root) }) },
    );
    return made.no === null
      ? kept(access, made.done)
      : made.no === "missing"
        ? empty(404)
        : isCodeProblem(made.no)
          ? noCode(made.no)
          : refusedNow(access, w.open);
  } catch (cause) {
    if (cause instanceof CashOutRefused) return refusedNow(access, saysOf(cause));
    if (cause instanceof GameError && cause.status === 409) return refusedNow(access, cause.message);
    throw cause;
  }
};

/** Stops the cash-out that waits: `{ stop, why }`, by one person and without numbers, because it only keeps Ruken's money where it is. One that is on its way can't be called back. */
export const stopTheCashOut: PressRun = async (access, fields, { params: { run: id = "" } }) => {
  const why = typedIn(fields.why, ASK_WHY_LONGEST);
  if (fields.stop !== true || !why || !only(fields, "stop", "why")) return empty(400);
  const no = refusal(await takeMonth(access.userId));
  if (no) return no;
  const one = (await cashOuts()).find(run => run.id === id);
  if (!one) return empty(404);
  try {
    return (await keepCashOutStop({ staff: access.staff, press: pressOf(access) }, { id, cents: one.cents, why }))
      ? kept(access, true)
      : empty(404);
  } catch (cause) {
    if (!(cause instanceof PaydayRefused)) throw cause;
    return refusedNow(access, shell.fresh);
  }
};

/**
 * Asks to send Ruken's money somewhere else, by the owner alone: `{ kind, code, alone }` for the bank that Coinflow has for Ruken, and with `address` for a wallet. The numbers are for the ask, and its yes takes none.
 * What was typed is in no error: one that isn't ours is told apart only by its name.
 */
export const changeWay: PressRun = async (access, fields, { locals: { root } }) => {
  access.needs("owner");
  const { kind, alone } = fields,
    { staff, userId } = access,
    code = typedCode(fields.code, root),
    address = typedIn(fields.address, 200);
  const how =
    kind === "bank" && only(fields, "kind", "code", "alone")
      ? ({ kind } as const)
      : kind === "usdc" && address && only(fields, "kind", "address", "code", "alone")
        ? ({ kind, address } as const)
        : null;
  if (!how || !code || typeof alone !== "boolean") return empty(400);
  const no = refusal(await takeStanding(userId));
  if (no) return no;
  if (!(await stillHere(staff))) return empty(404);
  if ((await openAsks([WAY_ASK], how.kind)).length) return refusedNow(access, secondYes.already);
  const place = await rukenPlace(root, how);
  if (typeof place === "string")
    return refusedNow(
      access,
      { off: payday.wrong.coinflow, down: payday.wrong.coinflow, none: w.where.noBank, address: w.where.wrong }[place],
    );
  const made = await askAboutMoney(
    { staff, press: { ...pressOf(access), why: w.where.why } },
    { kind: WAY_ASK, subject: { kind: "ruken_way", id: how.kind }, why: w.where.why, room: "money" },
    async () => ({ ...place, first: [] }),
    { code, ...(alone && { alone: ask => yesTo(access, ask, WAY_ASK, root) }) },
  ).catch((cause: unknown) => {
    throw cause instanceof GameError
      ? cause
      : new Error("Where Ruken's money goes wasn't saved: " + (cause instanceof Error ? cause.name : "unknown"));
  });
  return made.no === null
    ? kept(access, made.done)
    : made.no === "missing"
      ? empty(404)
      : isCodeProblem(made.no)
        ? noCode(made.no)
        : refusedNow(access, secondYes.already);
};

const isKept = (cents: unknown): cents is number =>
  Number.isInteger(cents) && Number(cents) >= 0 && Number(cents) <= MOST_PAYOUT_CENTS;
/** Changes what Ruken keeps back, by the owner alone: `{ costsCents, backCents }`. It can only make less of Ruken's own money ready, or as much as there is, so one person is enough. */
export const changeKept: PressRun = async (access, fields) => {
  access.needs("owner");
  const { costsCents, backCents } = fields;
  if (!isKept(costsCents) || !isKept(backCents) || !only(fields, "costsCents", "backCents")) return empty(400);
  const no = refusal(await takeStanding(access.userId));
  if (no) return no;
  return (await keepReserve({ staff: access.staff, press: pressOf(access) }, { costsCents, backCents }))
    ? kept(access, true)
    : empty(404);
};
