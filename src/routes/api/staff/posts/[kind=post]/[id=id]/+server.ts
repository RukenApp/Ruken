import type { RequestHandler } from "./$types";
import { command, empty, noStore } from "../../../../../../features/actions/actions.ts";
import { staffRolesOf } from "../../../../../../features/accounts/accounts.ts";
import { mayReadReports } from "../../../../../../features/checks/checks.ts";
import { moderateReview, readDecision, reviewRepository } from "../../../../../../features/reviews/reviews.ts";
import { moderatePost, talkRepository } from "../../../../../../features/talks/talks.ts";

export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer || !mayReadReports(await staffRolesOf(viewer.userId))) return empty(404);
  const { kind, id } = params;
  return command(request, readDecision, (key, decision) => {
    if (kind === "review" || kind === "answer") return moderateReview(reviewRepository(), viewer, key, kind, id, decision);
    return moderatePost(talkRepository(), viewer, key, kind === "talk" ? { talkId: id } : { replyId: id },
      decision.action === "leave-up" ? { ...decision, action: "leave" } : decision);
  });
};
