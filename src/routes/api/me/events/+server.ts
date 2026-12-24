import type { RequestHandler } from "@sveltejs/kit";
import { eventsMark, forgetEvents } from "../../../../features/kit/kit.ts";

const noStore = { "cache-control": "private, no-store" };

/** Deletes what games told us happened while this person played, for a no to "Shows what people like". An account that is held or
 * leaving asks too: the choice is still theirs. The page says whose events it means, so one that was opened for somebody else deletes
 * nothing, and how many milliseconds ago the no was. It needs no Idempotency-Key, because a second time finds nothing. */
export const DELETE: RequestHandler = async ({ request, url, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const person = locals.viewer ?? locals.held ?? locals.pendingDeletion;
  const said: { whose?: unknown; ago?: unknown } | null = await request.json().catch(() => null);
  if (!person || said?.whose !== eventsMark(person.userId)) return new Response(null, { status: 401, headers: noStore });
  await forgetEvents(person.userId, undefined, Number.isInteger(said.ago) ? said.ago as number : 0);
  return new Response(null, { status: 204, headers: noStore });
};
