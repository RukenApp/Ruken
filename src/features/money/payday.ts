import { systemClock, type Clock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { payoutsOf, taxFormsOf } from "./adapters.ts";
import { within } from "./daily.ts";
import type { Down } from "./ports.ts";
import { notChecked, PaydayRefused } from "./store/payday.ts";
import { askAgain } from "./ways.ts";

// What payday asks the provider. Call it outside any transaction.

/**
 * Asks what only the provider can say before a list is made: how the ID checks and tax forms stand that weren't good, and what it holds
 * ready. The answer is for `buildPayday()`, right after it. While money is off nobody is asked and there is no list.
 */
export async function askForPayday(root: Pick<AppRoot, "auth">, clock: Clock = systemClock, payouts = payoutsOf(root), taxForms = taxFormsOf(root)): Promise<{ readyCents: number }> {
  if (payouts.name === "off") throw new PaydayRefused("off");
  await askAgain(await notChecked(), clock, payouts, taxForms);
  const held = await within(payouts.held()).catch((): Down => ({ down: true }));
  if ("down" in held) throw new PaydayRefused("down");
  return { readyCents: held.readyCents };
}
