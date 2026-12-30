// What a yes to a fix of the books checks and says.
import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
import { GameError } from "../../games/games.ts";
import {
  fixMonth,
  FixRefused,
  splitsOf,
  stillOdd,
  toMonth,
  type Fix,
  type FixProblem,
  type LedgerTx,
  type OddMoney,
} from "../../money/money.ts";
import { namesOf } from "../../record/record.ts";
import type { FixSeen } from "./fixes.browser.ts";

const { fix: w } = pickMoneyDeskWords("en");

export const refuseFix = (says: string) => new GameError(says, 409);

export const SAYS: Record<FixProblem, string> = {
  early: w.wrong.early,
  nothing: w.wrong.amount,
  month: w.wrong.month,
  gone: w.wrong.gone,
  owed: w.wrong.owed,
};

/** Says why a fix can't be made any more. */
export function fixOver(cause: unknown): never {
  throw cause instanceof FixRefused ? refuseFix(SAYS[cause.problem]) : cause;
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
  if (settles && !(await stillOdd(tx, about, settles as Omit<OddMoney, "id">))) throw refuseFix(w.wrong.odd);
}

/** Whose money a fix is: the maker's, and that of everyone who shares their studio in the month it is written in. */
export async function whoseFix({ makerUserId: maker }: Fix, now: Date, tx?: LedgerTx): Promise<string[]> {
  if (maker === undefined) return [];
  const shares = await splitsOf([maker], tx);
  return [...new Set([maker, ...shares(maker, await fixMonth(now, tx)).map(({ userId }) => userId)])];
}
