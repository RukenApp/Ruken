import type { RequestHandler } from "@sveltejs/kit";
import { ownsAs } from "../../../features/accounts/accounts.ts";
import { isLocked } from "../../../features/childsafety/childsafety.ts";
import {
  clipsBehind,
  pictureAccess,
  isLadderKey,
  BANNER_KEY,
  PHOTO_KEY,
  PICTURE_KEY,
} from "../../../features/games/games.ts";
import { mayLockPosts } from "../../../features/looks/looks.ts";
import { mediaAccess } from "../../../features/profiles/profiles.ts";
import { may } from "../../../features/staff/staff.ts";
import { extraPicture } from "../../../features/store/store.ts";
import { isOff } from "../../../lib/files/off.ts";
import { missing, sendFile } from "../../../lib/files/send.ts";

export const GET: RequestHandler = async ({ locals, params, request }) => {
  const key = params.key ?? "";
  const { viewer, staff } = locals,
    { files, looks } = locals.root,
    mayLock = mayLockPosts(looks),
    mayDecide = !!staff && may(staff.job, staff.ticks, "reports"),
    seesGames = mayDecide || (!!staff && may(staff.job, staff.ticks, "to_check")),
    isTheirs = PHOTO_KEY.test(key) || BANNER_KEY.test(key);
  const access = PICTURE_KEY.test(key)
    ? ((await pictureAccess(key, viewer, seesGames)) ?? (await extraPicture(key, viewer, seesGames)))
    : // Only a staff session whose job may decide what is held. `Viewer.isStaff` is a member's own, which opens nothing here.
      isTheirs
      ? await mediaAccess(key, viewer && ownsAs(viewer), mayDecide)
      : // A lock deletes a clip's sizes a moment after it. Once staff can lock one, its case says no in that moment too, which is one more read for each size.
        isLadderKey(key) && !(mayLock && (await isLocked(clipsBehind(key))))
        ? "public"
        : null;
  if (!access) return missing();
  const hidden = { "cache-control": "private, no-store", vary: "Cookie" };
  // A game that staff took down shows no clip either, but to whoever decides about it. Both are asked at once, so a clip starts as fast as before.
  const [off, answer] = await Promise.all([
    isLadderKey(key) && isOff(files, key.split("/")[1]!),
    sendFile(
      files,
      key,
      request,
      access === "private"
        ? hidden
        : {
            "cache-control": mayLock
              ? "public, max-age=3600, stale-while-revalidate=86400"
              : "public, max-age=31536000, immutable",
          },
    ),
  ]);
  if (!off) return answer;
  if (mayDecide) {
    for (const [name, value] of Object.entries(hidden)) answer.headers.set(name, value);
    return answer;
  }
  await answer.body?.cancel();
  return missing();
};

export const HEAD = GET;
