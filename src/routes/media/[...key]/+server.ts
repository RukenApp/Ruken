import type { RequestHandler } from "@sveltejs/kit";
import { isLocked } from "../../../features/childsafety/childsafety.ts";
import { clipsBehind, pictureAccess, isLadderKey, BANNER_KEY, PHOTO_KEY, PICTURE_KEY } from "../../../features/games/games.ts";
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
  const { viewer, staff } = locals, isTheirs = PHOTO_KEY.test(key) || BANNER_KEY.test(key);
  const access = PICTURE_KEY.test(key) ? await pictureAccess(key, viewer) ?? await extraPicture(key, viewer)
    // Only a staff session whose job may decide what is held. `Viewer.isStaff` is a member's own, which opens nothing here.
    : isTheirs
      ? await mediaAccess(key, viewer?.userId ?? null, !!staff && may(staff.job, staff.ticks, "reports"))
    // A locked clip's sizes are only deleted once the clip has moved, so until then its case says no.
    : isLadderKey(key) && !await isLocked(clipsBehind(key)) ? "public" : null;
  if (!access) return missing();
  const { files } = locals.root;
  const stored = await files.head(key);
  if (!stored) return missing();

  const { size, etag } = stored;
  const headers = new Headers({
    "accept-ranges": "bytes",
    // None of these ever changes, but each can be hidden or locked after it was up, a clip's sizes too. So a browser asks for it again after an hour.
    // For a day more it shows its own copy at once and asks behind it. One that is gone by then can so be seen once more by who had it.
    "cache-control": access === "private" ? "private, no-store" : "public, max-age=3600, stale-while-revalidate=86400",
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
