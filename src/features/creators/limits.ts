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
  /** Uploads of one post that start. One that is never sent counts for nothing else. */
  uploadsADay: 5,
  /** Stream posts of one channel, as each change of game makes one. */
  streamsADay: 20,
} as const;

/**
 * Uploads into one post that can ever start, which `FanClip.uploads` counts. That has no days, so the ones of a day are in `RateLimit`, by post
 * and by Chicago's day. Whoever gives an upload its number asks both, in that same transaction (unit A3).
 */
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

/** A stream is live while it was seen on the air within this long. */
export const LIVE_FOR_MS = 5 * 60_000;

/** Posts that one call can say were watched. */
export const WATCHED_AT_ONCE = 10;
