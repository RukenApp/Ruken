import { systemClock, type Clock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { payoutsOf, taxFormsOf } from "./adapters.ts";
import { within } from "./daily.ts";
import type { Down } from "./ports.ts";
import { notChecked, PaydayRefused } from "./store/payday.ts";
import { askAgain } from "./ways.ts";

// What payday asks the provider. Call it outside any transaction.

/** What was heard right before a list: what the provider holds ready, when it said so, and how many people there was no time to ask about. */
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
