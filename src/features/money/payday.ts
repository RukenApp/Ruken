import { systemClock, type Clock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { payoutsOf, taxFormsOf } from "./adapters.ts";
import { RUKEN } from "./cash-out.ts";
import { within } from "./daily.ts";
import type { Down, Payouts } from "./ports.ts";
import { CashOutRefused, notArrived, oddPayouts, type HeldReady } from "./store/cash-out.ts";
import { keepLook, payoutsOut, standsAt, unexplained, WrittenRefused, type Stands } from "./store/looks.ts";
import {
  endHour,
  listsRefused,
  listsToEnd,
  MOST_REFUSED,
  notChecked,
  PaydayRefused,
  payoutsDue,
  refusedTwice,
  RUN_MS,
  setAside,
  settlePayout,
  silentBefore,
  tryAgain,
  type ToSend,
} from "./store/payday.ts";
import { refusedBefore } from "./store/paydays.ts";
import { askAgain } from "./ways.ts";

// What payday and Ruken's cash-out ask the provider: before a list, and once an hour to send what two people agreed to and to see what became of it. Call none of it inside a transaction.

/** What was heard right before a list: what the provider holds ready, when it said so, and how many people nothing new is known about: there was no time to ask, no answer came, or it couldn't be kept. */
export interface Heard {
  readyCents: number;
  heardAt: Date;
  notAsked: number;
}

/**
 * Asks what only the provider can say before a list is made: how the ID checks and tax forms stand that weren't good or are old, and what
 * it holds ready. The answer is for `buildPayday()`, right after it. While money is off nobody is asked and there is no list.
 */
export async function askForPayday(
  root: Pick<AppRoot, "auth">,
  clock: Clock = systemClock,
  payouts = payoutsOf(root),
  taxForms = taxFormsOf(root),
): Promise<Heard> {
  if (payouts.name === "off") throw new PaydayRefused("off");
  const notAsked = await askAgain(await notChecked(clock), clock, payouts, taxForms);
  const held = await within(payouts.held()).catch((): Down => ({ down: true }));
  if ("down" in held) throw new PaydayRefused("down");
  return { readyCents: held.readyCents, heardAt: new Date(clock.epochMs()), notAsked };
}

/**
 * Asks what only the provider can say before a cash-out is asked for, and again before its yes: what became of each one of `notArrived()`, because one it has after all is out of what's ready
 * then, and what it holds ready. What it will still bill Ruken for isn't Ruken's to take. Each payout with an odd answer is asked about too, however long ago that was, so an old one can explain itself. One that
 * doesn't, and that nobody entered a written answer for, is for `cashOutStops()`, once it is sure that the rest is right.
 */
export async function askForCashOut(
  root: Pick<AppRoot, "auth">,
  clock: Clock = systemClock,
  payouts = payoutsOf(root),
  callMs?: number,
): Promise<HeldReady> {
  if (payouts.name === "off") throw new CashOutRefused("off");
  for (const id of new Set([...(await notArrived("ruken", clock)), ...(await oddPayouts()).map(({ id }) => id)])) {
    await askAbout(root, id, clock, payouts, callMs).catch((error: unknown) => {
      if (!(error instanceof WrittenRefused)) throw error;
      if (error.problem !== "state") throw new CashOutRefused("down");
    });
  }
  const held = await heldReady(payouts, clock, callMs);
  if (!held) throw new CashOutRefused("down");
  return held;
}
/** What the provider holds for Ruken to send, or null when it doesn't say. */
async function heldReady(payouts: Payouts, clock: Clock, callMs?: number): Promise<HeldReady | null> {
  const held = await within(payouts.held(), callMs).catch((): Down => ({ down: true }));
  return "down" in held ? null : { readyCents: held.readyCents - held.owedCents, heardAt: new Date(clock.epochMs()) };
}
/**
 * The same right before one is sent, once each payout with an odd answer was asked about, and each cash-out before it that never arrived. One that still doesn't
 * explain itself, or that nobody answers about, holds up the cash-out and nothing else. It is null too when the time is over before all of them were asked about.
 */
async function heardFirst(
  root: Pick<AppRoot, "auth">,
  payouts: Payouts,
  clock: Clock,
  until: number,
  callMs?: number,
): Promise<HeldReady | null> {
  for (const id of new Set([...(await oddPayouts()).map(({ id }) => id), ...(await notArrived("ruken", clock))])) {
    if (clock.epochMs() >= until) return null;
    await askAbout(root, id, clock, payouts, callMs).catch((error: unknown) => {
      if (!(error instanceof WrittenRefused)) throw error;
    });
  }
  return heldReady(payouts, clock, callMs);
}

/**
 * Asks once more about each payout whose silence holds up this one. True once all of them have an answer, so this one can be tried again, false at the first that has none, and null when it waits for something else.
 */
async function askSilent(
  root: Pick<AppRoot, "auth">,
  id: string,
  payouts: Payouts,
  clock: Clock,
  callMs?: number,
): Promise<boolean | null> {
  const silent = await silentBefore(id);
  for (const one of silent) {
    const problem = await askAbout(root, one, clock, payouts, callMs).then(
      () => null,
      (error: unknown) => {
        if (!(error instanceof WrittenRefused)) throw error;
        return error.problem;
      },
    );
    if (problem === "down") return false;
  }
  return silent.length ? true : null;
}

/** What one hour sends at most. */
const MOST = 100;
/** The last two minutes of an hour are for the looks, so there are some also when a hundred are due. */
const SEND_MS = RUN_MS - 2 * 60_000;
/** After this many in a row with no clear answer the provider isn't there, and asking on would only leave more people waiting. */
const MOST_UNCLEAR = 3;

/** What only says that Ruken's cash-out has to wait has its own words, and nobody waits for that. An answer to a send is no such thing: too little for one is too little for the next, and one that can't be right can mean that the provider mixes up keys. */
const OWN = "cash-out-";
/** Whether nothing went wrong but with one payout or another, or that a cash-out waits. */
const onlyErrors = (failed: readonly string[]) => failed.every(why => why === "errors" || why.startsWith(OWN));
const nameOf = (error: unknown) => (error instanceof Error ? error.name : "unknown");

/** The one call that sends money. What is sent was written down before it, and its answer is written down after it. */
async function send(payouts: Payouts, id: string, what: ToSend, clock: Clock, callMs?: number) {
  const said = await within(payouts.send({ key: id, ...what }), callMs).catch(() => ({ unsure: true }) as const);
  // The answer is heard only once, so what goes wrong while it is written down gets a second try.
  return { said, became: await settlePayout(id, said, clock).catch(() => settlePayout(id, said, clock)) };
}

/**
 * What the provider is asked to send for this one, once its money is set aside. What it waits for is asked about first: `later` when it still waits,
 * `silent` when nobody could say what the provider holds. `unheard` counts those in a row whose earlier payout still has no answer.
 */
async function readyToSend(
  root: Pick<AppRoot, "auth">,
  id: string,
  payouts: Payouts,
  clock: Clock,
  { until, callMs, unheard }: { until: number; callMs?: number; unheard: { inRow: number } },
) {
  let next = await setAside(id, clock);
  if (next === "waits" && unheard.inRow < MOST_UNCLEAR) {
    const answered = await askSilent(root, id, payouts, clock, callMs);
    if (answered !== null) unheard.inRow = answered ? 0 : unheard.inRow + 1;
    if (answered) next = await setAside(id, clock);
  }
  if (next === "asks") {
    const heard = await heardFirst(root, payouts, clock, until, callMs);
    if (!heard) return "silent";
    next = await setAside(id, clock, heard);
  }
  return next === "waits" || next === "asks" ? "later" : next;
}

/**
 * Sends what is due, one payout at a time: the money is set aside, then the provider is asked with the payout's own id as the key, then
 * its answer is written down. Whatever stops in between leaves that payout `sending`, which is for `lookUpPayouts()`. A call gets 20 seconds.
 * This only stops waiting: a real adapter must cancel its own call by then.
 *
 * Someone who only waits because nobody answered about an earlier payout of theirs doesn't lose a day by that: it is asked about once more here, and with an answer their pay goes on as usual.
 * After three in a row with no answer the others who wait like that aren't asked about this hour, so that they don't take the time of those behind them.
 *
 * `failed` says what a person should look at: `errors` of ours, `short` when the provider holds too little, `silent` when it gave no
 * clear answer three times in a row, `refused` when it refused five in a row or everyone it was asked about for one reason, `odd` when an answer can't be right, as a key it had before that we never
 * used or another payout's number, `cash-out-silent` when nobody could say in time what it holds before a cash-out, and `time` when its part of the hour was over first. Each of those but `errors` ends this at once. What was refused is only
 * weighed once the hour is over, and so is whether a list has ended: `endHour()`. Only `payHour()` calls it.
 */
export async function sendNext(
  root: Pick<AppRoot, "auth">,
  clock: Clock = systemClock,
  payouts = payoutsOf(root),
  callMs?: number,
) {
  if (payouts.name === "off") return { idle: true as const };
  const until = clock.epochMs() + SEND_MS,
    did = { sent: 0, refused: 0, unsure: 0, leftOut: 0, errors: 0, left: 0 },
    failed: string[] = [];
  const asked: string[] = [];
  let inRow = 0,
    unclear = 0,
    ours = 0;
  const unheard = { inRow: 0 };
  const weighed = async (runs: readonly string[]) => {
    const mistakes: string[] = [];
    for (const run of runs) {
      try {
        mistakes.push(...(await endHour(run, clock)));
      } catch (error) {
        did.errors++;
        console.error(`What the hour did to list ${run} wasn't kept: ${nameOf(error)}`);
      }
    }
    return mistakes;
  };
  // Their own hour has said already which of these were likelier our mistake.
  await weighed(await listsRefused());
  // All of these are from a run that stopped half way and told nobody.
  ours += (await weighed(await listsToEnd([]))).length;
  for (const id of await payoutsDue(clock)) {
    // Only those the provider is asked about count, so people who have to wait never take the place of those behind them.
    if (asked.length === MOST) break;
    if (clock.epochMs() >= until) {
      failed.push("time");
      break;
    }
    try {
      const next = await readyToSend(root, id, payouts, clock, { until, callMs, unheard });
      if (next === "silent") {
        failed.push(OWN + "silent");
        break;
      }
      if (next === "later") continue;
      if (next === "left_out") {
        did.leftOut++;
        continue;
      }
      asked.push(id);
      // A cash-out counts for none of what is told by several in a row.
      const own = next.person === RUKEN;
      // An answer that couldn't be written down is no clear answer either.
      if (!own) unclear++;
      const { said, became } = await send(payouts, id, next, clock, callMs);
      if (became !== "kept") unclear = 0;
      if (became === "sent") {
        did.sent++;
        inRow = 0;
      } else if (became === "failed") did.refused++;
      else did.unsure++;
      if ("short" in said) failed.push("short");
      else if (became === "failed" && !own && ++inRow === MOST_REFUSED) failed.push("refused");
      else if (became === "kept" && !("unsure" in said)) failed.push("odd");
    } catch (error) {
      did.errors++;
      console.error(`Payout ${id} stopped: ${nameOf(error)}`);
    }
    if (unclear === MOST_UNCLEAR) failed.push("silent");
    // Too little for this one is too little for the next, and a provider that isn't there won't be in a second.
    if (failed.length) break;
  }
  if (asked.length) ours += (await weighed(await listsToEnd(asked))).filter(id => asked.includes(id)).length;
  if (ours) console.error(`Refusals that are likelier our mistake than their banks: ${ours}`);
  if (ours && !failed.includes("refused")) failed.push("refused");
  if (did.unsure) console.error(`Payouts with no answer to go by this hour: ${did.unsure}`);
  did.left = (await payoutsDue(clock)).length;
  if (did.errors) failed.push("errors");
  return { did, failed };
}

/**
 * Asks what became of each payout that is `sending` or `sent`, and writes it down. One the provider doesn't find may be sent again, with
 * the same key and so at most once, unless `mayTry` is false. `failed` holds `silent` after three looks in a row with no answer and `time`, which end it, and
 * `odd`, `short` and `errors` as in `sendNext()`, and `silent` too after three second tries in a row with no clear answer. After any of these but `errors` nothing is sent
 * again this hour, and the looks go on: what goes wrong with one payout holds up no other. A search that answers about another payout for a cash-out is `cash-out-odd`, and stops nobody's second try.
 */
export async function lookUpPayouts(
  root: Pick<AppRoot, "auth">,
  clock: Clock = systemClock,
  payouts = payoutsOf(root),
  {
    callMs,
    until = clock.epochMs() + RUN_MS,
    mayTry = true,
  }: { callMs?: number; until?: number; mayTry?: boolean } = {},
) {
  if (payouts.name === "off") return { idle: true as const };
  const did = { moved: 0, same: 0, none: 0, down: 0, odd: 0, tried: 0, errors: 0, left: 0 },
    failed = new Set<string>();
  const out = await payoutsOut(clock);
  let silent = 0,
    unclear = 0;
  for (const [at, { id, own }] of out.entries()) {
    if (clock.epochMs() >= until) {
      did.left = out.length - at;
      failed.add("time");
      break;
    }
    try {
      const looked = await keepLook(
        id,
        await within(payouts.find(id), callMs).catch((): Down => ({ down: true })),
        clock,
      );
      did[looked]++;
      silent = looked === "down" ? silent + 1 : 0;
      if (looked === "odd") failed.add(own ? OWN + "odd" : "odd");
      if (silent === MOST_UNCLEAR) {
        did.left = out.length - at - 1;
        failed.add("silent");
        break;
      }
      const again = looked === "none" && mayTry && onlyErrors([...failed]) && (await tryAgain(id, clock));
      if (!again) continue;
      did.tried++;
      if (!own) unclear++;
      const { said, became } = await send(payouts, id, again, clock, callMs);
      if (!("unsure" in said)) unclear = 0;
      // That a second try is refused, or that its key was there before, says nothing is wrong. Too little for one is too little for the next.
      if ("short" in said) failed.add("short");
      if ("sent" in said && became === "kept") failed.add("odd");
    } catch (error) {
      did.errors++;
      failed.add("errors");
      console.error(`Payout ${id} wasn't looked up: ${nameOf(error)}`);
    }
    if (unclear === MOST_UNCLEAR) failed.add("silent");
  }
  if (did.left) console.error(`Payouts nobody asked about this hour: ${did.left}`);
  return { did, failed: [...failed] };
}

/**
 * One hour of payday, in eight minutes: new payouts first, so one nobody can explain never holds up the rest, and then what became of
 * the others, for which two of them are kept. When sending stopped for anything a person should look at, nothing is sent a second time either, also when that was the answer to a cash-out. One that only waits stops nothing.
 * `unexplained` is how many wait for the provider's written answer, and `refusedTwice` how many people were refused on two lists with no bank or wallet to blame. Neither
 * is a failure of the hour, and a person has to look at both. Only `/jobs/payouts` calls this.
 */
export async function payHour(
  root: Pick<AppRoot, "auth">,
  clock: Clock = systemClock,
  payouts = payoutsOf(root),
  callMs?: number,
) {
  if (payouts.name === "off") return { idle: true as const };
  const until = clock.epochMs() + RUN_MS;
  const sent = await sendNext(root, clock, payouts, callMs).catch((error: unknown) => {
    console.error(`The hour's payouts stopped: ${nameOf(error)}`);
    return { did: null, failed: ["errors"] };
  });
  const stopped = sent.failed ?? [];
  const looks = await lookUpPayouts(root, clock, payouts, { callMs, until, mayTry: !!sent.did && onlyErrors(stopped) });
  const { length: waiting } = await unexplained(clock);
  if (waiting) console.error(`Payouts nobody can explain: ${waiting}`);
  const { size: twice } = await refusedTwice();
  if (twice) console.error(`People whose pay was refused on two lists: ${twice}`);
  return {
    did: { sends: sent.did ?? null, looks: looks.did ?? null, unexplained: waiting, refusedTwice: twice },
    failed: [...stopped, ...(looks.failed ?? []).map(why => "look-" + why)],
  };
}

/**
 * Asks what became of one payout, for `Ask Coinflow again`, and right before each of the two presses that enter its written answer. What
 * the search says is written down, and moves the payout as any look does. So whoever pressed sees where it stands now, and only when that explains
 * nothing goes on to `writtenProblem()` or `coinflowSaid()`. An answer about another payout is one of those: what the provider writes about that is entered like
 * any other. It throws `WrittenRefused` when nobody answers. It never sends anything.
 */
export async function askAbout(
  root: Pick<AppRoot, "auth">,
  id: string,
  clock: Clock = systemClock,
  payouts = payoutsOf(root),
  callMs?: number,
): Promise<Stands> {
  if (payouts.name === "off") throw new WrittenRefused("off");
  if (!(await standsAt(id))) throw new WrittenRefused("state");
  const looked = await keepLook(id, await within(payouts.find(id), callMs).catch((): Down => ({ down: true })), clock);
  if (looked === "down") throw new WrittenRefused("down");
  return (await standsAt(id))!;
}

/** Someone the provider was asked about this long ago isn't asked about again, so a press that ran out of time goes on where it stopped. */
const ASKED_MS = 10 * 60_000,
  REFUSED_MS = 45_000;
/**
 * Asks what became of everyone whose pay was refused or came back on a list of this payday that then stopped, and of each payout of another payday that never arrived, as `notArrived()` has it. It comes before each list, right before `askForPayday()`: one the provider has after all is then
 * `sent`, and isn't paid twice. Nobody is left out of it, so it throws `PaydayRefused`: `down` when one of this payday gets no answer, and `old` when there wasn't time for all. An answer about another payout stops nobody else's
 * pay, and neither does no answer about one of another payday or one with a written answer: whoever that is about is on no list until the provider says something about their own, or two people enter what it wrote. They are asked about last and each time, from whatever month it is, and only as long as there is time.
 */
export async function askAboutRefused(
  root: Pick<AppRoot, "auth">,
  clock: Clock = systemClock,
  payouts = payoutsOf(root),
  callMs?: number,
): Promise<void> {
  if (payouts.name === "off") throw new PaydayRefused("off");
  const now = clock.epochMs();
  for (const { id, askedAt, alone, unsettled } of await refusedBefore(clock)) {
    if (askedAt && now - askedAt.getTime() < ASKED_MS) continue;
    if (clock.epochMs() - now >= REFUSED_MS) {
      if (unsettled) break;
      throw new PaydayRefused("old");
    }
    await askAbout(root, id, clock, payouts, callMs).catch((error: unknown) => {
      if (!(error instanceof WrittenRefused)) throw error;
      // One that moved meanwhile has its answer.
      if (error.problem !== "state" && !alone && !unsettled) throw new PaydayRefused("down");
    });
  }
}
