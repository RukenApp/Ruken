import { systemClock, type Clock } from "../../../lib/clock.ts";
import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { empty } from "../../actions/actions.ts";
import {
  anyPaid,
  everyoneHeld,
  everyoneOwed,
  isListed,
  paydayMonth,
  payStateOf,
  rulesFor,
  type OwedPerson,
} from "../../money/money.ts";
import { namesOf } from "../../record/record.ts";
import { may, type Power } from "../jobs.ts";
import { atWork, keepWalletAsk, takeStanding } from "../repository.ts";
import { pressOf, refusal } from "./record.ts";
import { only } from "./safety.ts";
import type { Access, PressRun } from "./shell.ts";
import type { WalletAsked, WhoPaidRow, WhoRow, WhoTab, WhoView } from "./who-paid.browser.ts";

const { shell } = pickStaffWords("en"),
  { who: w } = pickMoneyDeskWords("en");
/** Where someone who is owed money is shown. One that Coinflow refused twice is on the list all the same, so they are ready. */
const tabOf = ({ gone, state }: OwedPerson): Exclude<WhoTab, "held"> =>
  gone ? "gone" : state === "small" ? "small" : isListed(state) ? "ready" : "cant";

/** The month whose payday there is now, or the one that has to be final first. */
const monthNow = async (clock: Clock) =>
  (({ final, next }) => ({ month: final?.month ?? next, final, next }))(await paydayMonth(clock));

/** Who can be paid: everyone who is owed money from final months, by whether the next payday pays them. */
export async function whoRoom({ staff, userId: me, pool }: Access, clock: Clock = systemClock): Promise<WhoView> {
  const { month, final, next } = await monthNow(clock),
    [people, held, team] = await Promise.all([everyoneOwed(month, clock), everyoneHeld(pool), atWork()]);
  const name = await namesOf([...people, ...held].map(({ userId }) => userId)),
    can = (power: Power) => may(staff.job, staff.ticks, power),
    asks = can("money_move"),
    others = team("money_move").some(one => one !== me);
  const rowOf = ({ userId, cents, state, unchecked, ask, still }: OwedPerson): WhoRow => {
    const not = ask && userId === me && others ? "own" : still;
    return { id: userId, name: name(userId), cents, why: state, unchecked, ask: asks && ask && !not, not };
  };
  const owed = people.filter(({ cents }) => cents > 0),
    of = (tab: WhoTab) => owed.filter(person => tabOf(person) === tab).map(rowOf),
    states = new Map(people.map(person => [person.userId, person.state]));
  return {
    month: final?.month ?? null,
    next,
    least: Number(rulesFor(month).leastCents),
    opens: can("look_up"),
    holds: can("money_hold"),
    tabs: {
      cant: of("cant"),
      small: of("small"),
      ready: of("ready"),
      gone: of("gone"),
      held: held.map(({ userId, cents, ...part }) => ({
        ...part,
        id: userId,
        name: name(userId),
        cents,
        why: states.get(userId) ?? "nothing",
        unchecked: false,
        ask: false,
        not: null,
      })),
    },
    owes: people.filter(({ cents }) => cents < 0).map(rowOf),
  };
}

/** What the list of money rooms says of it, or null while no month is final. */
export async function whoRow(clock: Clock = systemClock): Promise<WhoPaidRow | null> {
  if (!(await anyPaid())) return null;
  const { final } = await paydayMonth(clock);
  if (!final) return null;
  const cant = (await everyoneOwed(final.month, clock)).filter(person => person.cents > 0 && tabOf(person) === "cant");
  return { n: cant.length, cents: cant.reduce((all, { cents }) => all + cents, 0) };
}

/**
 * Asks someone whether the new wallet that this payday goes to is theirs, `{ ask }`, by one person. They aren't paid until they say so on their own page. It answers why they aren't paid now, which can be
 * something else than the wallet. Nobody asks about their own wallet while somebody else at work can.
 */
export const askToConfirm: PressRun = async (access, fields, { params: { id = "" } }) => {
  if (fields.ask !== true || !only(fields, "ask")) return empty(400);
  const no = refusal(await takeStanding(access.userId));
  if (no) return no;
  const { month } = await monthNow(systemClock),
    not = await keepWalletAsk({ staff: access.staff, press: pressOf(access) }, id, month);
  if (not === "missing") return empty(404);
  if (not)
    return Response.json(
      { says: not === "asked" ? w.already : not === "over" ? shell.fresh : w.not[not] },
      { status: 409 },
    );
  return Response.json({ why: await payStateOf(id, month) } satisfies WalletAsked);
};
