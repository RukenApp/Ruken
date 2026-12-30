// What a yes to a cash-out, or to a new place for its money, checks and says.
import type { AppRoot } from "../../../lib/server/root.ts";
import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
import { GameError } from "../../games/games.ts";
import { askForCashOut, askStops, CashOutRefused, type NewPlace } from "../../money/money.ts";
import { type Ask } from "../repository.ts";
import { dollars } from "../views.ts";
import { type AskSeat, type Place } from "./asks.browser.ts";

const { cashOut: w, payday, two } = pickMoneyDeskWords("en");

/** Why a press about a cash-out was refused. */
export const whyNoCashOut = ({ problem, readyCents }: CashOutRefused) =>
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
  throw cause instanceof CashOutRefused ? new GameError(whyNoCashOut(cause), 409) : cause;
}

/** Asks Coinflow once more, right before the yes and outside its transaction. Answers why the ask is over: less is ready by now, or the owner chose another place. Anything else only has to wait. */
export async function cashOutEnds({ id }: Ask, root: AppRoot): Promise<string | null> {
  const { readyCents } = await askForCashOut(root).catch(cashOutOver),
    stops = await askStops(id, BigInt(readyCents));
  return !stops ? null : stops.problem === "odd" || stops.problem === "down" ? cashOutOver(stops) : whyNoCashOut(stops);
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
