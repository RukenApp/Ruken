import type { RequestHandler } from "@sveltejs/kit";
import { isLocked } from "../../../features/childsafety/childsafety.ts";
import { clipsBehind, pictureAccess, isLadderKey, BANNER_KEY, PHOTO_KEY, PICTURE_KEY } from "../../../features/games/games.ts";
import { mayLockPosts } from "../../../features/looks/looks.ts";
import { mediaAccess } from "../../../features/profiles/profiles.ts";
import { may } from "../../../features/staff/staff.ts";
import { extraPicture } from "../../../features/store/store.ts";
import { matchesEtag, parseRange } from "../../../lib/files/byte-range.ts";
import { servedTypeFor } from "../../../lib/files/content-types.ts";

function missing() {
  return new Response(null, { status: 404, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}

export const GET: RequestHandler = async ({ locals, params, request }) => {
  const key = params.key ?? "";
  const { viewer, staff } = locals, { files, looks } = locals.root, mayLock = mayLockPosts(looks), isTheirs = PHOTO_KEY.test(key) || BANNER_KEY.test(key);
  const access = PICTURE_KEY.test(key) ? await pictureAccess(key, viewer) ?? await extraPicture(key, viewer)
    // Only a staff session whose job may decide what is held. `Viewer.isStaff` is a member's own, which opens nothing here.
    : isTheirs
      ? await mediaAccess(key, viewer?.userId ?? null, !!staff && may(staff.job, staff.ticks, "reports"))
    // A lock deletes a clip's sizes a moment after it. Once staff can lock one, its case says no in that moment too, which is one more read for each size.
    : isLadderKey(key) && !(mayLock && await isLocked(clipsBehind(key))) ? "public" : null;
  if (!access) return missing();
  const stored = await files.head(key);
  if (!stored) return missing();

  const { size, etag } = stored;
  const headers = new Headers({
    "accept-ranges": "bytes",
    // None of these ever changes, so a browser keeps it for a year. Once staff can lock a game's files too (`POST_LOCK_SINCE`), it asks again after an
    // hour, and for a day more shows its own copy while it asks. Someone who had one that is gone by then can so see it once more.
    "cache-control": access === "private" ? "private, no-store" : mayLock ? "public, max-age=3600, stale-while-revalidate=86400" : "public, max-age=31536000, immutable",
    "content-type": servedTypeFor(key).contentType,
    "x-content-type-options": "nosniff",
    etag,
  });
  if (access === "private") headers.set("vary", "Cookie");
  if (matchesEtag(request.headers.get("if-none-match"), etag)) return new Response(null, { status: 304, headers });

  const range = parseRange(request.headers.get("range"), size);
  if (range === "unsatisfiable") {
    headers.set("content-range", `bytes */${String(size)}`);
    return new Response(null, { status: 416, headers });
  }
  if (range === "none") {
    headers.set("content-length", String(size));
  } else {
    headers.set("content-length", String(range.length));
    headers.set("content-range", `bytes ${String(range.offset)}-${String(range.offset + range.length - 1)}/${String(size)}`);
  }
  const status = range === "none" ? 200 : 206;
  if (request.method === "HEAD") return new Response(null, { status, headers });
  const found = await files.get(key, range === "none" ? undefined : range);
  return found ? new Response(found.body, { status, headers }) : missing();
};

export const HEAD = GET;
