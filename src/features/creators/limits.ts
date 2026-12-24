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

/** A draft with no file for this long gives its place among everybody's back. */
export const EMPTY_DRAFT_MS = 60 * 60_000;

// The database holds these four too. A clip may be half a second over a minute.
export const CLIP_BYTES = 95_000_000;
export const CLIP_LEAST_MS = 15_000;
export const CLIP_MOST_MS = 60_500;
export const SAYS_MOST = 100;
// And these two of what a place says. A title is cut to it. A longer name is no name of theirs.
export const STREAM_TITLE_MOST = 300;
export const CHANNEL_NAME_MOST = 100;

/** Posts that one call can say were watched. */
export const WATCHED_AT_ONCE = 10;
