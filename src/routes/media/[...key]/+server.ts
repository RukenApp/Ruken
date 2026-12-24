import type { RequestHandler } from "@sveltejs/kit";
import { isLocked } from "../../../features/childsafety/childsafety.ts";
import { clipsBehind, pictureAccess, isLadderKey, BANNER_KEY, PHOTO_KEY, PICTURE_KEY } from "../../../features/games/games.ts";
import { mediaAccess } from "../../../features/profiles/profiles.ts";
import { may } from "../../../features/staff/staff.ts";
import { extraPicture } from "../../../features/store/store.ts";
import { missing, sendFile } from "../../../lib/files/send.ts";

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
  return sendFile(locals.root.files, key, request, access === "private"
    ? { "cache-control": "private, no-store", vary: "Cookie" }
    // None of these ever changes, but each can be hidden or locked after it was up, a clip's sizes too. So a browser asks for it again after an hour.
    // For a day more it shows its own copy at once and asks behind it. One that is gone by then can so be seen once more by who had it.
    : { "cache-control": "public, max-age=3600, stale-while-revalidate=86400" });
};

export const HEAD = GET;
