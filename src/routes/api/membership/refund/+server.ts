import type { RequestHandler } from "./$types";
import { command } from "../../../../features/actions/actions.ts";
import { membershipOf } from "../../../../features/membership/membership.ts";
import { privately, signedInPrivately } from "../../../../lib/server/from-here.ts";

export const POST: RequestHandler = signedInPrivately(async ({ request, locals }, viewer) => {
  const { root } = locals;
  // The same press sent again finishes or finds what the first one started, so its key is not kept and never reaches the provider.
  const answer = await command(
    request,
    fields => (Object.keys(fields).length ? null : fields),
    () => membershipOf(root).refund(viewer.userId),
  );
  answer.headers.set("cache-control", privately["cache-control"]);
  return answer;
});
