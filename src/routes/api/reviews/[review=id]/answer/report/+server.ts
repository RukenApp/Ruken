import type { RequestHandler } from "./$types";
import { command, empty, keyed, noStore } from "../../../../../../features/actions/actions.ts";
import { readPostReport, reviewRepository } from "../../../../../../features/reviews/reviews.ts";
import { match } from "../../../../../../params/id.ts";

export const PUT: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  if (!match(params.review)) return empty(404);
  return command(request, readPostReport, (id, input) =>
    reviewRepository().save(viewer, id, {
      kind: "report-review",
      reviewId: params.review,
      post: "answer",
      report: input,
    }),
  );
};

export const DELETE: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  if (!match(params.review)) return empty(404);
  return keyed(request, id =>
    reviewRepository().save(viewer, id, {
      kind: "report-review",
      reviewId: params.review,
      post: "answer",
      report: null,
    }),
  );
};
