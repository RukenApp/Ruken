/** What else a game may say, once its maker lists it: a best score or time, or something that happens. */
export type SignalKind = "stat" | "event";

/** What a page sends when a game reports something. The game and the person are not in it: the session's row has them. */
export type Report = { session: string; token: string; code: string } &
  ({ kind: "achievement" } | { kind: "event" } | { kind: "stat"; value: number });

/** An achievement somebody just earned. `percent` is null while the game is too new for numbers. */
export interface Earned { title: string; percent: number | null }
