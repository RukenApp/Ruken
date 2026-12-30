import type { RequestHandler } from "./$types";
import { command, empty, noStore } from "../../../../../features/actions/actions.ts";
import { readVote, reviewRepository } from "../../../../../features/reviews/reviews.ts";
import { match } from "../../../../../params/id.ts";
import { signedIn } from "../../../../../lib/server/from-here.ts";

export const PUT: RequestHandler = signedIn(async ({ request, params }, viewer) => {
  if (!match(params.review)) return empty(404);
  // Receipts keep only counts and flags. The fingerprint binds a replay to the same vote.
  let result: Response | undefined;
  const response = await command(request, readVote, async (id, { vote }) => {
    const answer = await reviewRepository().save(viewer, id, { kind: "helpful", reviewId: params.review, vote });
    if (typeof answer !== "number" && "result" in answer)
      result = Response.json({ ...answer.result, voted: vote }, { headers: noStore });
    return answer;
  });
  return result ?? response;
});
