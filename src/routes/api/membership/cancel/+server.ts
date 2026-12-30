import type { RequestHandler } from "./$types";
import { command } from "../../../../features/actions/actions.ts";
import { membershipOf } from "../../../../features/membership/membership.ts";
import { privately, signedInPrivately } from "../../../../lib/server/from-here.ts";

export const POST: RequestHandler = signedInPrivately(async ({ request, locals }, viewer) => {
  const { root } = locals;
  // The same press sent again finds what the first one left, so its key is not kept.
  const answer = await command(
    request,
    fields => (Object.keys(fields).length ? null : fields),
    () => membershipOf(root).press(viewer.userId, "cancel"),
  );
  answer.headers.set("cache-control", privately["cache-control"]);
  return answer;
});
