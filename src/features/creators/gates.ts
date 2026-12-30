import { systemClock } from "../../lib/clock.ts";
import type { PostKind } from "./ports.ts";

// The seven doors of creators, and every address behind them. Each is shut on ruken.io until its own change sets a day here, together with the
// words, the dates and the yes from the owner that section 2 of the spec names. A preview has them all open, because nobody real is there.

/**
 * `peopleLook`: staff look at unsure clips and sent-back appeals.
 * `uploads`: fan clips, everywhere. `young`: posting by somebody under 18. `streams`: linking a channel, and every stream shown.
 * `playerHere`: Twitch's player inside our page. `brings`: keeping which post brought a new player. `pool`: the creator pool and creator pay.
 */
export type Gate = "uploads" | "young" | "streams" | "playerHere" | "brings" | "pool" | "peopleLook";

/** The UTC day each opens on, as "2027-06-01". Null is shut. */
export const FAN_CLIPS_SINCE: string | null = null;
export const YOUNG_CLIPS_SINCE: string | null = null;
export const STREAMS_SINCE: string | null = null;
export const TWITCH_PLAYER_SINCE: string | null = null;
export const BRINGS_SINCE: string | null = null;
export const CREATOR_POOL_SINCE: string | null = null;

/** A person's look at an unsure clip, and another look at one sent back. */
export const PEOPLE_LOOK_SINCE: string | null = null;

export const SINCE: Readonly<Record<Gate, string | null>> = {
  peopleLook: PEOPLE_LOOK_SINCE,
  uploads: FAN_CLIPS_SINCE,
  young: YOUNG_CLIPS_SINCE,
  streams: STREAMS_SINCE,
  playerHere: TWITCH_PLAYER_SINCE,
  brings: BRINGS_SINCE,
  pool: CREATOR_POOL_SINCE,
};

type Doors = readonly Gate[];
const posts: Doors = ["uploads", "streams"],
  clips: Doors = ["uploads"],
  streams: Doors = ["streams"],
  pool: Doors = ["pool"];
/**
 * Every address of creators, as its folder is called, and the doors it is behind. One of them open is enough. With none in its list an
 * address is never there in production. A unit adds its own, and `tests/architecture.test.ts` refuses a route that isn't here.
 */
export const ROUTES = {
  "/studio/creator": posts,
  "/c/[post=id]": posts,
  "/api/feed/posts": posts,
  "/api/games/[slug]/fan-clips": posts,
  "/api/creators/watched": posts,
  "/api/creators/posts/[post=id]/mark": posts,
  "/api/creators/posts/[post=id]/report": posts,
  "/api/make/[game]/fan-clips": posts,
  "/staff/reports/clip/[post=id]": posts,
  "/api/staff/creators/posts/[post=id]": posts,

  "/studio/creator/post": clips,
  "/studio/creator/clip/[post=id]": clips,
  "/api/creators/posts": clips,
  "/api/creators/posts/[post=id]": clips,
  "/api/creators/posts/[post=id]/file": clips,
  "/media/fan/[post=id]/[round]/[file]": clips,
  "/jobs/look-clip": clips,
  "/api/v1/fan-clips": clips,
  "/api/v1/fan-clips/[post=id]": clips,
  "/api/v1/fan-clips/[post=id]/file": clips,

  "/studio/creator/streams": streams,
  "/studio/creator/streams/back/[place=place]": streams,
  "/api/creators/streams": streams,
  "/api/creators/streams/[place=place]": streams,
  "/api/creators/on-air": streams,
  "/api/creators/stream/[post=id]": streams,
  "/api/v1/streams": streams,
  "/api/v1/streams/[place=place]": streams,

  "/studio/creator/earned": pool,
  "/studio/creator/earned/[month=month]": pool,
  "/studio/creator/earned/[month=month]/file": pool,
  "/studio/money/creators": pool,
  "/studio/money/creators/[ask=id]": pool,
  "/api/money/creators": pool,
  "/api/money/creators/[ask=id]": pool,
  "/api/money/creators/questions": pool,
  "/api/v1/money/creators": pool,

  // The fake's own pages.
  "/studio/creator/streams/fake/[page]": [],
} satisfies Record<string, Doors>;
export type Address = keyof typeof ROUTES;

/**
 * What asks no gate, by address and what answers there: cleaning up, taking back what is one's own, and what staff still owe an answer. A gate
 * that is shut again must never keep somebody from their own clip or channel, or leave a report open or a stop in force. Each asks for the row,
 * so while nothing was ever stored it answers as an address that isn't there. The Creator studio is there for whoever has a row, and shows no
 * more than Delete and Unlink then.
 */
export const NO_GATE = {
  "/jobs/creators": ["POST"],
  "/jobs/purge-accounts": ["POST"],
  "/studio/creator": ["load"],
  "/api/creators/posts/[post=id]": ["DELETE"],
  "/api/creators/streams/[place=place]": ["DELETE"],
  "/staff/reports/clip/[post=id]": ["load"],
  "/api/staff/creators/posts/[post=id]": ["PUT"],
} as const satisfies Record<string, readonly string[]>;

/** The gate of each kind of post. */
export const DOOR_OF: Record<PostKind, Gate> = { clip: "uploads", stream: "streams" };

/**
 * Whether this door is open, or one that this address is behind: from the start of its day on. What answers an address asks it before it
 * reads anything, and what links to one asks it too, so nothing points at a page that isn't there. An address for both kinds asks again
 * with the kind of the post once it has read that, as each kind has a door of its own.
 */
export function gate(
  root: { auth: { production: boolean } },
  door: Gate | Address,
  kind?: PostKind,
  since = SINCE,
  clock = systemClock,
): boolean {
  // Anything but a clear no is production.
  if (root.auth.production === false) return true;
  const today = new Date(clock.epochMs()).toISOString().slice(0, 10);
  const doors: Doors = door in ROUTES ? ROUTES[door as Address] : [door as Gate];
  return doors.some(one => {
    const day = since[one];
    return (!kind || one === DOOR_OF[kind]) && day !== null && day <= today;
  });
}
