import { pickMakerWords } from "../../lib/words/maker/index.ts";
import type { DayStore, HeldReview, ReviewSnapshot } from "./ports.ts";
import { dayWords, type DecisionDayMoment } from "./seats.ts";

export function lapsed(
  review: Pick<HeldReview, "pullId" | "decidedAt">,
  game: Pick<ReviewSnapshot, "state" | "pendingPullId" | "pendingSince" | "changedAt">,
) {
  return (
    game.state !== "waiting" ||
    !game.pendingSince ||
    game.pendingPullId !== review.pullId ||
    (game.changedAt !== null && game.changedAt > review.decidedAt)
  );
}

export async function sendDay(store: DayStore, moment: DecisionDayMoment) {
  const day = new Date(moment.day);
  if (await store.alreadySent(day)) return null;
  let yes = 0,
    back = 0;
  for (const review of await store.due(day)) {
    const game = await store.lock(review.gameId);
    if (!game || lapsed(review, game)) {
      await store.recordOutcome(review.id, "lapsed");
      continue;
    }
    const snapshot = { state: game.state, pullId: review.pullId, seen: game.changedAt };
    if (review.decision === "accepted") {
      await store.apply(game.id, { ...snapshot, decision: "accepted" });
      yes++;
    } else if (review.decision === "sent_back") {
      await store.apply(game.id, { ...snapshot, decision: "sent_back", parts: review.parts.map(p => p.part) });
      back++;
    } else {
      throw new Error("Unexpected held take-down");
    }
    await store.recordOutcome(review.id, "applied");
  }
  await store.recordDay(day, moment.seats);
  return pickMakerWords("en").checks.sent(dayWords(moment.day), yes, back);
}
