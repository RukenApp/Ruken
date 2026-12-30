import type { RequestHandler } from "@sveltejs/kit";
import { eventsMark, forgetEvents } from "../../../../features/kit/kit.ts";
import { fromHerePrivately, privately } from "../../../../lib/server/from-here.ts";

/** Deletes what games told us happened while this person played, for a no to "Shows what people like". An account that is held or
 * leaving asks too: the choice is still theirs. The page says whose events it means, so one that was opened for somebody else deletes
 * nothing, and how many milliseconds ago the no was. It needs no Idempotency-Key, because a second time finds nothing. */
export const DELETE: RequestHandler = fromHerePrivately(async ({ request, locals }) => {
  const person = locals.choiceOf;
  const said: { whose?: unknown; ago?: unknown } | null = await request.json().catch(() => null);
  if (!person || said?.whose !== eventsMark(person)) return new Response(null, { status: 401, headers: privately });
  await forgetEvents(person, undefined, Number.isInteger(said.ago) ? (said.ago as number) : 0);
  return new Response(null, { status: 204, headers: privately });
});
