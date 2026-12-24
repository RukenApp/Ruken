import { systemClock, type Clock } from "../../../lib/clock.ts";
import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { empty } from "../../actions/actions.ts";
import { anyPaid, everyoneHeld, everyoneOwed, isListed, paydayMonth, rulesFor, type OwedPerson } from "../../money/money.ts";
import { namesOf } from "../../record/record.ts";
import { may, type Power } from "../jobs.ts";
import { keepWalletAsk, takeStanding } from "../repository.ts";
import { pressOf, refusal } from "./record.ts";
import { only } from "./safety.ts";
import type { Access, PressRun } from "./shell.ts";
import type { WhoPaidRow, WhoRow, WhoTab, WhoView } from "./who-paid.browser.ts";

const { shell } = pickStaffWords("en"), { who: w } = pickMoneyDeskWords("en");
/** Where someone who is owed money is shown. One that Coinflow refused twice is on the list all the same, so they are ready. */
const tabOf = ({ gone, state }: OwedPerson): Exclude<WhoTab, "held"> => gone ? "gone" : state === "small" ? "small" : isListed(state) ? "ready" : "cant";

/** Who can be paid: everyone who is owed money from final months, by whether the next payday pays them. */
export async function whoRoom({ staff }: Access, clock: Clock = systemClock): Promise<WhoView> {
  const { final, next } = await paydayMonth(clock), month = final?.month ?? next, [people, held] = await Promise.all([everyoneOwed(month, clock), everyoneHeld()]);
  const name = await namesOf([...people, ...held].map(({ userId }) => userId)), can = (power: Power) => may(staff.job, staff.ticks, power), asks = can("money_move");
  const rowOf = ({ userId, cents, state, unchecked, ask }: OwedPerson): WhoRow => ({ id: userId, name: name(userId), cents, why: state, unchecked, ask: asks && ask });
  const owed = people.filter(({ cents }) => cents > 0), of = (tab: WhoTab) => owed.filter(person => tabOf(person) === tab).map(rowOf), states = new Map(people.map(person => [person.userId, person.state]));
  return {
    month: final?.month ?? null, next, least: Number(rulesFor(month).leastCents), opens: can("look_up"), holds: can("money_hold"),
    tabs: { cant: of("cant"), small: of("small"), ready: of("ready"), gone: of("gone"), held: held.map(({ userId, cents }) => ({ id: userId, name: name(userId), cents, why: states.get(userId) ?? "nothing", unchecked: false, ask: false })) },
    owes: people.filter(({ cents }) => cents < 0).map(rowOf),
  };
}

/** What the list of money rooms says of it, or null while no month is final. */
export async function whoRow(clock: Clock = systemClock): Promise<WhoPaidRow | null> {
  if (!await anyPaid()) return null;
  const { final } = await paydayMonth(clock);
  if (!final) return null;
  const cant = (await everyoneOwed(final.month, clock)).filter(person => person.cents > 0 && tabOf(person) === "cant");
  return { n: cant.length, cents: cant.reduce((all, { cents }) => all + cents, 0) };
}

/** Asks someone whether their new wallet is theirs, `{ ask }`, by one person. They aren't paid until they say so on their own page. */
export const askToConfirm: PressRun = async (access, fields, { params: { id = "" } }) => {
  if (fields.ask !== true || !only(fields, "ask")) return empty(400);
  const no = refusal(await takeStanding(access.userId));
  if (no) return no;
  const not = await keepWalletAsk({ staff: access.staff, press: pressOf(access) }, id);
  return not === "missing" ? empty(404) : not ? Response.json({ says: not === "asked" ? w.already : shell.fresh }, { status: 409 }) : Response.json({ asked: true });
};
