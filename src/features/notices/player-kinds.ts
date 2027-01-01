/** What a player is emailed about unless they turn it off, in the order Settings lists it. They asked for each: into the playtest, onto their wishlist, or to follow the maker. */
export const PLAYER_KINDS = ["playtest", "wishlist", "follow"] as const;
export type PlayerKind = (typeof PLAYER_KINDS)[number];

/** `email` is as Settings shows it. `on` leaves out a kind that isn't open yet. */
export interface PlayerChoices {
  on: Partial<Record<PlayerKind, boolean>>;
  email: string;
}
