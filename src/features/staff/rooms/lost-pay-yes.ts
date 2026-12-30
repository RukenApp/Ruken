// What a yes to what Coinflow wrote checks, does and says.
import type { AppRoot } from "../../../lib/server/root.ts";
import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { GameError } from "../../games/games.ts";
import {
  askAbout,
  coinflowSaid,
  WrittenRefused,
  type Stands,
  type WrittenAnswer,
  type WrittenProblem,
} from "../../money/money.ts";
import { type Ask, type AskTx } from "../repository.ts";
import { type CoinflowSays } from "./asks.browser.ts";

const { shell } = pickStaffWords("en"),
  {
    payday: { lost: w },
  } = pickMoneyDeskWords("en");

/** What Coinflow can have answered, as a press names it and as the books do. */
export const SAID: Record<CoinflowSays, WrittenAnswer["said"]> = {
  arrived: "arrived",
  not_sent: "never-sent",
  came_back: "came-back",
};

export const saidIs = (said: unknown) => (Object.keys(SAID) as CoinflowSays[]).filter(one => SAID[one] === said);

export const isSays = (typed: unknown): typed is CoinflowSays =>
  typeof typed === "string" && Object.hasOwn(SAID, typed);

export const WHY: Record<WrittenProblem, string> = {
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

export const isSame = (one: Stands, other: Stands) =>
  one.state === other.state && one.turn === other.turn && one.search === other.search;

/** What an ask keeps: the answer, and how the payout stood when it was asked. */
function kept({ about, payload }: Ask): { answer: WrittenAnswer; stands: Stands } {
  const { said, number, stands } = payload as Omit<WrittenAnswer, "payoutId"> & { stands: Stands };
  return { answer: { payoutId: about, said, number }, stands };
}

/** What an ask says Coinflow answered, for whoever reads it. */
export function saidOf({ payload }: Ask): { said: CoinflowSays; number: string | null } {
  return {
    said: saidIs(payload.said)[0] ?? "arrived",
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
