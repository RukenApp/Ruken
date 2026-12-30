/** What else a game may say, once its maker lists it: a best score or time, or something that happens. */
export type SignalKind = "stat" | "event";

/** What a game said since the page last sent it: each stat's lowest and highest value, and how many times each event happened. */
export interface Signals {
  stats: Map<string, readonly [low: number, high: number]>;
  events: Map<string, number>;
}

/** What a page sends when a game reports something. The game and the person are not in it: the session's row has them. */
export type Report = { session: string; token: string } & (
  { kind: "achievement"; code: string } | ({ kind: "signals" } & Signals)
);

/** An achievement somebody just earned. `percent` is "few" while fewer than 10 players have it, and null while the game is too new for numbers. */
export interface Earned {
  title: string;
  percent: number | "few" | null;
}
