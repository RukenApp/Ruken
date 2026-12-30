// What a no to a payday undoes, and why one can't go on.
import { systemClock } from "../../../lib/clock.ts";
import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
import { GameError } from "../../games/games.ts";
import { PaydayRefused, stopPayday } from "../../money/money.ts";
import { blot } from "../../record/record.ts";
import { type Ask, type AskTx } from "../repository.ts";

const { payday: w, two } = pickMoneyDeskWords("en");

/** Why a press about a payday was refused. */
export const whyNoPayday = ({ problem }: PaydayRefused) =>
  ({
    off: w.wrong.coinflow,
    down: w.wrong.coinflow,
    "no-month": w.wrong.month,
    already: w.wrong.open,
    nobody: w.nobody,
    old: w.wrong.old,
    short: w.short,
    over: two.moved,
    own: w.mine,
    changed: w.wrong.changed,
  })[problem];

/** Says why a yes to a payday doesn't count any more. */
export function paydayOver(cause: unknown): never {
  throw cause instanceof PaydayRefused ? new GameError(whyNoPayday(cause), 409) : cause;
}

/** A no to the ask, or taking it back, ends its list too. */
export async function dropPayday(tx: AskTx, { id }: Ask, by: string, why: string | null): Promise<void> {
  await stopPayday(tx, { askId: id }, blot(why ?? w.tookBack, new Date(systemClock.epochMs())), by).catch(
    (cause: unknown) => {
      // Its list ended already, so only the ask was left.
      if (!(cause instanceof PaydayRefused)) throw cause;
    },
  );
}
