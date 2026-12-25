// The numbers of section 3.5 of the Slice 10a spec. What counts for each is worked out in the transaction that adds the row. A day is Chicago's.

export const LIMITS = {
  /** Clips of one person that are being made or looked at. */
  atOnce: 2,
  /** New clips of one person, one in the place of another among them. The hour holds across midnight. */
  anHour: 3,
  aDay: 5,
  /** Posts that one person can have. */
  kept: 100,
  /** New clips of everybody, and those of people who never had one shown. */
  everybodyADay: 100,
  newPeopleADay: 50,
  /** Stream posts of one person at one place, as each change of game makes one. Unlinking takes the channel off its posts, so it isn't counted by that. */
  streamsADay: 20,
} as const;

/**
 * Uploads into one post that can start in a day, and ever. `FanClip.uploads` counts them all and has no days, so those of a day are in
 * `RateLimit`, by post and by Chicago's day. `startUpload()` asks both, in the transaction that gives an upload its number.
 */
export const UPLOADS_A_DAY = 5;
export const UPLOADS_MOST = 20;

/** A draft with no file for this long gives its place among everybody's back. */
export const EMPTY_DRAFT_MS = 60 * 60_000;
/** A draft goes this long after it was made, and so does the file of a new clip that was never sent, after it came. It says where it was filmed. */
export const UNSENT_MS = 24 * 60 * 60_000;
/** A creator's inbox goes back this far, and holds this many at most. */
export const NOTICE_KEPT_MS = 90 * 24 * 60 * 60_000;
export const NOTICES_MOST = 100;

// The database holds these four too. A clip may be half a second over a minute.
export const CLIP_BYTES = 95_000_000;
export const CLIP_LEAST_MS = 15_000;
export const CLIP_MOST_MS = 60_500;
export const SAYS_MOST = 100;
/** How long the address of a clip's file is good for, and the longest that a browser keeps one. So that long after a clip is hidden nobody can play it. */
export const ADDRESS_MS = 5 * 60_000;
// And these two of what a place says. A title is cut to it. A longer name is no name of theirs.
export const STREAM_TITLE_MOST = 300;
export const CHANNEL_NAME_MOST = 100;

const DAY_MS = 24 * 60 * 60_000;
/** An unlinked channel is kept for this long, hidden, so nobody can stream something harmful, unlink and be gone. */
export const CHANNEL_KEPT_MS = 7 * DAY_MS;
/** A channel that its place hasn't had for this long is unlinked. */
export const CHANNEL_GONE_MS = 30 * DAY_MS;
/** This long after an account was closed the sweep ends its open stops, so the channels they kept can go. A locked stream still keeps its own. */
export const STOP_KEPT_MS = 365 * DAY_MS;
/** What stands in `endedById` of a stop then, as no person ended it. */
export const STOP_ENDED_BY = "system";
/** How long Twitch or Kick gets for one answer. */
export const PLACE_WAIT_MS = 5_000;

/** A stream is live while it was seen on the air within this long. */
export const LIVE_FOR_MS = 5 * 60_000;

/** Followed shows posts of the people somebody follows, this far back and this many at most. */
export const FOLLOWED_BACK_MS = 30 * DAY_MS;
export const FOLLOWED_MOST = 20;

/** Posts that one call can say were watched. */
export const WATCHED_AT_ONCE = 10;
