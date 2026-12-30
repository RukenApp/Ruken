import type { RequestHandler } from "./$types";
import { actionRepository, keyed } from "../../../../../features/actions/actions.ts";
import { signedIn } from "../../../../../lib/server/from-here.ts";

export const POST: RequestHandler = signedIn(async ({ request }, viewer) => {
  return keyed(request, id => actionRepository().save(viewer, id, { kind: "fresh" }));
});
