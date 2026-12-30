// What a yes to giving a dispute back checks, does and says.
import type { AppRoot } from "../../../lib/server/root.ts";
import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
import { GameError } from "../../games/games.ts";
import {
  broughtBy,
  disputeCase,
  DisputeOver,
  giveDisputeBack,
  lossNow,
  splitsOf,
  type DisputeCase,
  type LedgerTx,
  type Loss,
} from "../../money/money.ts";
import { namesOf } from "../../record/record.ts";
import { type Losing } from "./disputes.browser.ts";

const { disputes: w } = pickMoneyDeskWords("en");

export async function placesOf({ month, lines, makerUserId, again }: Loss): Promise<Losing> {
  const from = (...accounts: string[]) =>
    Number(
      lines.reduce(
        (all, [account, cents]) =>
          accounts.some(one => (one.endsWith(":") ? account.startsWith(one) : account === one)) ? all + cents : all,
        0n,
      ),
    );
  const cents = from("studios:"),
    name = await namesOf(makerUserId ? [makerUserId] : []);
  return {
    month,
    maker: cents ? { name: makerUserId && name(makerUserId), cents } : null,
    pool: from("pool:"),
    later: from("membership:later"),
    tax: from("tax:owed"),
    ruken: from("platform:revenue:"),
    costs: from("platform:costs"),
    again,
  };
}

/** What losing it now would take, by the books' own sums. */
export async function losingNow(id: string, now: Date): Promise<Losing | null> {
  const loss = await lossNow(id, now);
  return loss && placesOf(loss);
}

/** Whose money a dispute is about: whoever paid, and everyone who shares the studio it was paid to, or the one that brought the member. */
export async function whoseIs(
  { id, buyerId, makerUserId, moneyInId }: DisputeCase,
  now: Date,
  tx?: LedgerTx,
): Promise<string[]> {
  const maker = makerUserId ?? (await broughtBy(moneyInId, tx)),
    sharers: string[] = [];
  if (maker) {
    const loss = await lossNow(id, now, tx),
      shares = await splitsOf([maker], tx);
    sharers.push(maker, ...(loss ? shares(maker, loss.month).map(({ userId }) => userId) : []));
  }
  return [...new Set([...(buyerId ? [buyerId] : []), ...sharers])];
}

/** The same for an ask to give one back, as it is now. */
export async function whoseDispute(id: string, now: Date, tx?: LedgerTx): Promise<string[]> {
  const found = await disputeCase(id, tx);
  return found ? whoseIs(found, now, tx) : [];
}

/** Tells Coinflow to give it back, once that is agreed. It says why when that isn't done. The daily job asks again when nobody knows. */
export async function tellToGiveBack(root: AppRoot, id: string): Promise<string | null> {
  const said = await giveDisputeBack(root, id);
  return said === "too-late" ? w.late : said === "unsure" ? w.unsure : said === "over" ? w.ended : null;
}

/** Says why it can't be given back any more. */
export function giveBackOver(cause: unknown): never {
  throw cause instanceof DisputeOver ? new GameError(cause.sending ? w.sending : w.over, 409) : cause;
}
