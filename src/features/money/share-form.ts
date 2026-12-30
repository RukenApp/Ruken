export const MOST_PEOPLE = 10;

/** How many people who don't share yet one maker can ask in a day. */
export const FRESH_A_DAY = 5;

/** A Ruken address as someone types it or copies it, as it is kept: `leo`, `@leo` or `ruken.io/@leo`. */
export const typedHandle = (typed: string) =>
  typed
    .trim()
    .toLowerCase()
    .replace(/^(?:https?:\/\/)?ruken\.io\//, "")
    .replace(/^@/, "")
    .replace(/\/$/, "");
