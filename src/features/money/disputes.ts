import { systemClock, type Clock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { moneyOn, takingsOf } from "./adapters.ts";
import { within } from "./daily.ts";
import type { Takings } from "./ports.ts";
import { disputeWith, isGivenBack, keepFight } from "./store/disputes.ts";

// What Ruken answers a dispute. Neither answer moves money: only the provider's later word does. Call both outside any transaction.

/**
 * `done`: the provider has the answer. `too-late` and `unsure` are the provider's, and change nothing. `over`: it was answered another
 * way, it has ended, or its second yes was never kept, so nobody was asked. `moved`: the provider has our words, and meanwhile the dispute
 * was answered another way here, or ended, so they aren't written down. `missing`: there is no such dispute, or money is off.
 */
export type DisputeReply = "done" | "too-late" | "unsure" | "over" | "moved" | "missing";

type Root = Pick<AppRoot, "auth">;
/** An answer that never comes is no answer. */
const answer = (takings: Takings, id: string, how: Parameters<Takings["answer"]>[1]) => within(takings.answer(id, how)).catch(() => "unsure" as const);

/** Fights it with these words. The provider is asked first, and only its `done` is written down. The same press again is that press. */
export async function fightDispute(root: Root, id: string, words: string, clock: Clock = systemClock, takings = takingsOf(root)): Promise<DisputeReply> {
  const dispute = moneyOn(root) ? await disputeWith(id) : null;
  if (!dispute) return "missing";
  if (dispute.state !== "open") return dispute.state === "answered" && dispute.answer === "fight" ? "done" : "over";
  const said = await answer(takings, dispute.providerDisputeId, { fight: words });
  if (said !== "done" || await keepFight(id, new Date(clock.epochMs()))) return said;
  // The same press twice at one moment is one answer. After anything else a person has to know what the provider was told.
  if ((await disputeWith(id))?.answer === "fight") return "done";
  console.error(`The provider has our answer to dispute ${id}, and it had moved on here`);
  return "moved";
}

/** Tells the provider to give the money back, once `agreeToGiveBack()` is kept. If it stops before this, or isn't sure, the daily job asks again. */
export async function giveDisputeBack(root: Root, id: string, takings = takingsOf(root)): Promise<DisputeReply> {
  const dispute = moneyOn(root) ? await disputeWith(id) : null;
  if (!dispute) return "missing";
  return isGivenBack(dispute) ? answer(takings, dispute.providerDisputeId, { giveBack: true }) : "over";
}
