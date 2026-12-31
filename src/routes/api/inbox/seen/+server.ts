import type { RequestHandler } from "./$types";
import { ownsAs } from "../../../../features/accounts/accounts.ts";
import { empty, inboxLimit, isoDate, markSeen } from "../../../../features/inbox/inbox.ts";
import { fromHerePrivately } from "../../../../lib/server/from-here.ts";

async function readMoment(request: Request) {
  const max = 256;
  if (
    request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json" ||
    Number(request.headers.get("content-length")) > max
  )
    return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const bytes = new Uint8Array(max);
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      if (size + value.length > max) {
        void reader.cancel().catch(() => {});
        return null;
      }
      bytes.set(value, size);
      size += value.length;
    }
    const body: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, size)));
    if (!body || typeof body !== "object" || !("asOf" in body) || !isoDate(body.asOf)) return null;
    const studio = "studio" in body && typeof body.studio === "string" ? body.studio : null;
    return Object.keys(body).length === (studio === null ? 1 : 2) ? { at: new Date(body.asOf), studio } : null;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export const POST: RequestHandler = fromHerePrivately(async ({ request, locals }) => {
  if (!locals.viewer) return empty(401);
  const limit = await inboxLimit(locals.viewer.userId, "seen");
  if (!limit.allowed) return empty(429, limit.retryAfterSeconds);
  const asOf = await readMoment(request);
  if (!asOf) return empty(400);
  // The Studio inbox that was read: a studio's of theirs, or `me`. They may work in another one by now, and only its Owners read one.
  const { studio } = asOf,
    viewer = studio === null ? locals.viewer : locals.person!,
    userId = studio === null || studio === "me" ? viewer.userId : ownsAs(viewer).find(id => id === studio);
  if (!userId) return empty(403);
  await markSeen({ ...viewer, userId }, asOf.at, undefined, studio !== null);
  return empty(204);
});
