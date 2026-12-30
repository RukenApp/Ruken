/** What a player is emailed about unless they turn it off, in the order Settings lists it. They asked for each: into the playtest, or onto their wishlist. */
export const PLAYER_KINDS = ["playtest", "wishlist"] as const;
export type PlayerKind = (typeof PLAYER_KINDS)[number];

/** `email` is as Settings shows it. */
export interface PlayerChoices {
  on: Record<PlayerKind, boolean>;
  email: string;
}
