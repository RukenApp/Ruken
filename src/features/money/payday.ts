import { systemClock, type Clock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { payoutsOf, taxFormsOf } from "./adapters.ts";
import { within } from "./daily.ts";
import type { Down } from "./ports.ts";
import { endHour, listsToEnd, MOST_REFUSED, notChecked, PaydayRefused, payoutsDue, RUN_MS, setAside, settlePayout } from "./store/payday.ts";
import { askAgain } from "./ways.ts";

// What payday asks the provider: before a list, and once an hour to send what two people agreed to. Call neither inside a transaction.

/** What was heard right before a list: what the provider holds ready, when it said so, and how many people nothing new is known about: there was no time to ask, no answer came, or it couldn't be kept. */
export interface Heard { readyCents: number; heardAt: Date; notAsked: number }

/**
 * Asks what only the provider can say before a list is made: how the ID checks and tax forms stand that weren't good or are old, and what
 * it holds ready. The answer is for `buildPayday()`, right after it. While money is off nobody is asked and there is no list.
 */
export async function askForPayday(root: Pick<AppRoot, "auth">, clock: Clock = systemClock, payouts = payoutsOf(root), taxForms = taxFormsOf(root)): Promise<Heard> {
  if (payouts.name === "off") throw new PaydayRefused("off");
  const notAsked = await askAgain(await notChecked(clock), clock, payouts, taxForms);
  const held = await within(payouts.held()).catch((): Down => ({ down: true }));
  if ("down" in held) throw new PaydayRefused("down");
  return { readyCents: held.readyCents, heardAt: new Date(clock.epochMs()), notAsked };
}

/** What one hour sends at most. */
const MOST = 100;
/** After this many in a row with no clear answer the provider isn't there, and asking on would only leave more people waiting. */
const MOST_UNCLEAR = 3;

/**
 * Sends what is due, one payout at a time: the money is set aside, then the provider is asked with the payout's own id as the key, then
 * its answer is written down. Whatever stops in between leaves that payout `sending`, and nothing here ever takes one of those up again. A
 * call gets 20 seconds. This only stops waiting: a real adapter must cancel its own call by then.
 *
 * `failed` says what a person should look at: `errors` of ours, `short` when the provider holds too little, `silent` when it gave no
 * clear answer three times in a row, `refused` when it refused five in a row or everyone it was asked about for one reason, `odd` when an answer can't be right, as a key it had before that we never
 * used or another payout's number, and `time` when the hour's run was over first. Each of those but `errors` ends the hour at once. What was refused is only
 * weighed once the hour is over, and so is whether a list has ended: `endHour()`. Only `/jobs/payouts` calls this. It is the one place that sends money.
 */
export async function sendNext(root: Pick<AppRoot, "auth">, clock: Clock = systemClock, payouts = payoutsOf(root), callMs?: number) {
  if (payouts.name === "off") return { idle: true as const };
  const until = clock.epochMs() + RUN_MS, did = { sent: 0, refused: 0, unsure: 0, leftOut: 0, errors: 0, left: 0 }, failed: string[] = [];
  const asked: string[] = [];
  let inRow = 0, unclear = 0, ours = 0;
  const endLists = async () => {
    for (const run of await listsToEnd(asked)) {
      try {
        // Before anything was sent, all of them are from a run that stopped half way and told nobody.
        ours += (await endHour(run, clock)).filter(id => !asked.length || asked.includes(id)).length;
      } catch (error) {
        did.errors++;
        console.error(`What the hour did to list ${run} wasn't kept: ${error instanceof Error ? error.name : "unknown"}`);
      }
    }
  };
  await endLists();
  for (const id of await payoutsDue(clock)) {
    // Only those the provider is asked about count, so people who have to wait never take the place of those behind them.
    if (asked.length === MOST) break;
    if (clock.epochMs() >= until) {
      failed.push("time");
      break;
    }
    try {
      const next = await setAside(id, clock);
      if (next === "waits") continue;
      if (next === "left_out") {
        did.leftOut++;
        continue;
      }
      asked.push(id);
      // An answer that couldn't be written down is no clear answer either.
      unclear++;
      const said = await within(payouts.send({ key: id, ...next }), callMs).catch(() => ({ unsure: true }) as const);
      // The answer is heard only once, so what goes wrong while it is written down gets a second try.
      const became = await settlePayout(id, said, clock).catch(() => settlePayout(id, said, clock));
      if (became !== "kept") unclear = 0;
      if (became === "sent") {
        did.sent++;
        inRow = 0;
      } else if (became === "failed") did.refused++;
      else did.unsure++;
      if ("short" in said) failed.push("short");
      else if (became === "failed" && ++inRow === MOST_REFUSED) failed.push("refused");
      else if (became === "kept" && !("unsure" in said)) failed.push("odd");
    } catch (error) {
      did.errors++;
      console.error(`Payout ${id} stopped: ${error instanceof Error ? error.name : "unknown"}`);
    }
    if (unclear === MOST_UNCLEAR) failed.push("silent");
    // Too little for this one is too little for the next, and a provider that isn't there won't be in a second.
    if (failed.length) break;
  }
  if (asked.length) await endLists();
  if (ours) console.error(`Refusals that are likelier our mistake than their banks: ${ours}`);
  if (ours && !failed.includes("refused")) failed.push("refused");
  if (did.unsure) console.error(`Payouts with no answer to go by this hour: ${did.unsure}`);
  did.left = (await payoutsDue(clock)).length;
  if (did.errors) failed.push("errors");
  return { did, failed };
}
