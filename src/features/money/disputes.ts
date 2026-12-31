import { systemClock, type Clock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { moneyOn, takingsOf } from "./adapters.ts";
import { within } from "./daily.ts";
import type { ProviderDispute, Takings } from "./ports.ts";
import {
  claimFight,
  disputesSince,
  disputeWith,
  endFight,
  isGivenBack,
  keepFight,
  notInBooks,
  oddDisputes,
  unknownFight,
} from "./store/disputes.ts";
import { notSettled } from "./store/fixes.ts";
import { oddPosts, type OddMoney } from "./store/odd.ts";
import { alarm } from "../../lib/server/alarm.ts";

// What Ruken answers a dispute. Neither answer moves money: only the provider's later word does. Call both outside any transaction.

/**
 * `done`: the provider has the answer. `too-late` and `unsure` are the provider's, and change nothing. `moved`: the provider has our words, and
 * meanwhile the dispute ended. With any other nothing was sent. `over`: it was answered already, it has ended, or its second yes was never kept.
 * `sending`: another answer went out less than a minute ago. `unknown`: the provider doesn't say whether it has the one from before.
 * `asked`: giving it back waits for a second yes. `missing`: there is no such dispute, or money is off.
 */
export type DisputeReply =
  "done" | "too-late" | "unsure" | "over" | "moved" | "missing" | "sending" | "unknown" | "asked";

type Root = Pick<AppRoot, "auth">;
/** An answer that never comes is no answer. */
const answer = (takings: Takings, id: string, how: Parameters<Takings["answer"]>[1]) =>
  within(takings.answer(id, how)).catch(() => "unsure" as const);

/**
 * Fights it with these words. The dispute is claimed first, and `also` is kept with the claim, so all that was ever sent is written down and of two
 * people only one sends. The claim ends with the provider's answer. When that never comes, or the run dies, `settleFight()` ends it.
 */
export async function fightDispute(
  root: Root,
  id: string,
  words: string,
  clock: Clock = systemClock,
  takings = takingsOf(root),
  also?: Parameters<typeof claimFight>[2],
): Promise<DisputeReply> {
  const dispute = moneyOn(root) ? await disputeWith(id) : null;
  if (!dispute) return "missing";
  if (dispute.state !== "open") return "over";
  const claim =
    (await settleFight(root, id, clock, takings)) ?? (await claimFight(id, new Date(clock.epochMs()), also));
  if (typeof claim === "string") return claim;
  const said = await answer(takings, dispute.providerDisputeId, { fight: words });
  if (said !== "done") {
    await endFight(claim.id, said === "unsure" ? "unsure" : "too_late");
    return said;
  }
  if (await keepFight(claim.id)) return "done";
  alarm(`The provider has our answer to dispute ${id}, and it had moved on here`);
  return "moved";
}

/** How long an answer to fight holds its dispute when nobody knows whether it got there. Longer than `within()` waits, so the call is over by then. */
const HOLDS_MS = 60_000;
/**
 * Asks the provider what became of an answer to fight that nobody is sure of. Null when there is none, or when it never got there: then another can be
 * sent, or the money given back. When the provider has it, the dispute is answered with those words, by whoever sent them.
 */
export async function settleFight(
  root: Root,
  id: string,
  clock: Clock = systemClock,
  takings = takingsOf(root),
): Promise<"over" | "sending" | "unknown" | null> {
  const fight = await unknownFight(id),
    now = new Date(clock.epochMs());
  if (!fight) return null;
  if (now.getTime() - fight.at.getTime() < HOLDS_MS) return "sending";
  const { listed } = await listedNow(root, now, takings, 5_000),
    theirs = listed.find(one => one.id === fight.dispute.providerDisputeId);
  if (!theirs) return "unknown";
  if (theirs.state === "open") {
    await endFight(fight.id, "never");
    return null;
  }
  // One that the bank decided is the daily job's to write.
  if (theirs.state === "answered") await keepFight(fight.id);
  return "over";
}

/** The disputes the provider has now. A page waits for this, so it isn't long. `sure` is false when it didn't answer, or lists one that can't be read: then there may be more. */
async function listedNow(
  root: Root,
  now: Date,
  takings: Takings,
  ms: number,
): Promise<{ listed: ProviderDispute[]; sure: boolean }> {
  if (!moneyOn(root)) return { listed: [], sure: true };
  const all = await within(takings.disputes(await disputesSince(now)), ms).catch(() => null);
  if (!Array.isArray(all)) return { listed: [], sure: false };
  const listed = all.flatMap(row => ("unread" in row ? [] : [row]));
  return { listed, sure: listed.length === all.length };
}
/** The disputes that wait for their payment's fee. Only the provider's list has them, because they get a row with their payment. `sure` as in `listedNow()`. */
export async function disputesWaiting(
  root: Root,
  now: Date,
  takings = takingsOf(root),
  ms = 5_000,
): Promise<{ rows: ProviderDispute[]; sure: boolean }> {
  const { listed, sure } = await listedNow(root, now, takings, ms);
  return { rows: await notInBooks(listed), sure };
}
/** What doesn't fit the books now and nobody settled as it is: what the daily job names. A fix can be about one of these and about nothing else. `sure` as in `listedNow()`. */
export async function oddMoney(
  root: Root,
  now: Date,
  takings = takingsOf(root),
  ms = 5_000,
): Promise<{ rows: OddMoney[]; sure: boolean }> {
  if (!moneyOn(root)) return { rows: [], sure: true };
  const { listed, sure } = await listedNow(root, now, takings, ms);
  return { rows: [...(await notSettled(await oddPosts())), ...(await oddDisputes(listed))], sure };
}

/** Tells the provider to give the money back, once `agreeToGiveBack()` is kept. If it stops before this, or isn't sure, the daily job asks again. */
export async function giveDisputeBack(root: Root, id: string, takings = takingsOf(root)): Promise<DisputeReply> {
  const dispute = moneyOn(root) ? await disputeWith(id) : null;
  if (!dispute) return "missing";
  return isGivenBack(dispute) ? answer(takings, dispute.providerDisputeId, { giveBack: true }) : "over";
}
