// What a yes to a month that goes final checks and says.
import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
import { booksOf, finalFrom, payoutsWith, wentOf, type Month } from "../../money/money.ts";
import { namesOf } from "../../record/record.ts";
import { dayOf, monthOf } from "../views.ts";
import { type FinalStop, type MonthBooks, type MonthSeen } from "./close.browser.ts";

const { close: w, two } = pickMoneyDeskWords("en");

/** Why a month can't go final, in words. While it is `asked` for nobody can check it again, so what to do first is another thing. `waits`: nothing its check found can be fixed here. */
export function finalSays(
  month: Month,
  stop: FinalStop,
  { asked, waits }: { asked?: boolean; waits?: boolean } = {},
): string {
  const named = monthOf(month + "-15", "en");
  return {
    open: w.days(named),
    earlier: w.first,
    early: w.early(named, dayOf(finalFrom(month), "en")),
    unchecked: asked ? w.oldAsk : w.old,
    differs: waits ? w.waitsFirst : w.differs,
    moved: asked ? w.sinceAsk : w.since,
    changed: two.moved,
    sums: w.failed,
  }[stop];
}

export async function booksIn(month: Month): Promise<MonthBooks> {
  const went = wentOf([(await booksOf([month])).parts.get(month) ?? {}]);
  return { in: went.in, owed: went.makers - went.onward + went.brought, keeps: went.ruken, fees: went.fees };
}

const idsIn = (some: unknown) => [some].flat().filter(id => typeof id === "string");

/** What a check took as known: from its own answer, from the ask that kept that, or from what is written down of it, which names no payout. */
export async function seenIn(kept: object): Promise<MonthSeen> {
  const said = kept as Record<string, unknown>,
    cents = (name: keyof MonthSeen) => Number(said[name] ?? 0);
  const gone = idsIn(said.gone),
    rows = await payoutsWith([...gone, ...idsIn(said.back)]),
    name = await namesOf(rows.flatMap(({ userId }) => userId ?? []));
  return {
    oursCents: cents("oursCents"),
    theirsCents: cents("theirsCents"),
    waitingCents: cents("waitingCents"),
    waitingBackCents: cents("waitingBackCents"),
    goneCents: cents("goneCents"),
    backCents: cents("backCents"),
    payouts:
      said.gone === undefined
        ? null
        : rows.map(({ id, userId, cents }) => ({
            id,
            cents,
            own: !userId,
            name: userId && name(userId),
            did: gone.includes(id) ? "gone" : "back",
          })),
  };
}
