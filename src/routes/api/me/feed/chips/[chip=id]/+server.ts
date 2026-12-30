import type { RequestHandler } from "./$types";
import { match } from "../../../../../../params/id.ts";
import { empty, actionRepository, keyed } from "../../../../../../features/actions/actions.ts";
import { signedIn } from "../../../../../../lib/server/from-here.ts";

export const DELETE: RequestHandler = signedIn(async ({ request, params }, viewer) => {
  if (!match(params.chip)) return empty(404);
  return keyed(request, id => actionRepository().save(viewer, id, { kind: "delete-chip", chipId: params.chip }));
});
