import { json, type RequestHandler } from "@sveltejs/kit";
import { membershipOf } from "../../../../features/membership/membership.ts";
import { bringing, fansOpen } from "../../../../features/money/money.ts";
import { match } from "../../../../params/bare.ts";

const noStore = { "cache-control": "private, no-store" };

export const POST: RequestHandler = async ({ request, url, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return new Response(null, { status: 401, headers: noStore });
  const body = await request.json().catch(() => null);
  // The address in the maker's link they came from. Who that is, and whether this one counts for them, is looked up here again.
  const { userId } = locals.viewer,
    from: unknown = body?.from;
  const maker = fansOpen(locals.root) && typeof from === "string" && match(from) ? await bringing(from, userId) : null;
  const result = await membershipOf(locals.root).joinBeta(userId, body, maker?.userId);
  if (!result) return new Response(null, { status: 400, headers: noStore });
  return json(result, { status: result.ok ? 200 : 503, headers: noStore });
};
