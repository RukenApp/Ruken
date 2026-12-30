import type { RequestHandler } from "@sveltejs/kit";
import { cookiePolicy } from "../../../../../../features/accounts/accounts.ts";
import {
  ADDRESS_MS,
  clipFileKey,
  fanHoldOf,
  gate,
  isGoodAddress,
  seenPosts,
  type Asker,
} from "../../../../../../features/creators/creators.ts";
import { apartOf } from "../../../../../../features/people/people.ts";
import { may } from "../../../../../../features/staff/staff.ts";
import { systemClock } from "../../../../../../lib/clock.ts";
import { missing, sendFile } from "../../../../../../lib/files/send.ts";

const noStore = { "cache-control": "no-store", "x-content-type-options": "nosniff", "x-robots-tag": "noindex" };
/** For this reader's browser alone, and no longer than this. */
const keptFor = (ms: number) => ({
  "cache-control": `private, max-age=${String(Math.max(0, Math.floor(ms / 1000)))}, must-revalidate`,
  vary: "Cookie",
});

export const GET: RequestHandler = async ({ locals, params, request, url, cookies }) => {
  if (!gate(locals.root, "/media/fan/[post=id]/[round]/[file]"))
    return new Response(null, { status: 404, headers: noStore });
  const { post = "", round = "", file = "" } = params,
    { root, viewer, staff } = locals,
    key = clipFileKey(post, round, file);
  if (!key) return missing();
  // Decide access at the hook, even when the address expires between there and here. Only cache time can run out.
  let until = locals.fanAddressUntil;
  if (until === undefined)
    until = isGoodAddress(root, url, cookies.get(cookiePolicy(root.auth.baseURL).sessionCookieName) || null)
      ? Number(url.searchParams.get("until"))
      : null;
  if (until !== null) {
    // A previously signed address must wait out a lock or rebuild, without asking for a session or database.
    if (await root.files.head(fanHoldOf(key))) return missing();
    return sendFile(root.files, key, request, keptFor(until - systemClock.epochMs()));
  }

  const as = async (asker: Asker) => (await seenPosts(root, asker, [post])).get(post);
  // What staff opens because of a report is kept nowhere, so that comes first.
  const reported = staff && may(staff.job, staff.ticks, "reports") ? await as("reports") : undefined;
  const seen =
    reported ??
    (await as(viewer && { userId: viewer.userId, ageBand: viewer.ageBand, apart: await apartOf(viewer.userId) }));
  if (!seen?.files || String(seen.round) !== round || (await root.files.head(fanHoldOf(key)))) return missing();
  return sendFile(
    root.files,
    key,
    request,
    seen.files === "signed" ? keptFor(ADDRESS_MS) : { "cache-control": "private, no-store", vary: "Cookie" },
  );
};

export const HEAD = GET;
