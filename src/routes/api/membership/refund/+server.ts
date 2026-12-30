import type { RequestHandler } from "./$types";
import { command } from "../../../../features/actions/actions.ts";
import { membershipOf } from "../../../../features/membership/membership.ts";

const noStore = { "cache-control": "private, no-store" };

export const POST: RequestHandler = async ({ request, url, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const { viewer, root } = locals;
  if (!viewer) return new Response(null, { status: 401, headers: noStore });
  // The same press sent again finishes or finds what the first one started, so its key is not kept and never reaches the provider.
  const answer = await command(
    request,
    fields => (Object.keys(fields).length ? null : fields),
    () => membershipOf(root).refund(viewer.userId),
  );
  answer.headers.set("cache-control", noStore["cache-control"]);
  return answer;
};
