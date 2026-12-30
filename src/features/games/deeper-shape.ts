// What the deeper half of Numbers says, for the server that adds it up and the page that draws it.

/** A number, or that it is too small to say. */
export type Said = number | string;
export interface Group {
  key: string;
  share: Said;
}

export interface Deeper {
  /** From this Chicago day on, when that is after the days asked for began. */
  since: string | null;
  /** How often each step happened, and `ofWatched` and `ofPlayed` in percent. */
  feed: { shown: Said; watched: Said; played: Said; stayed: Said; ofWatched: number | null; ofPlayed: number | null };
  clips: { shape: "upright" | "wide"; n: number; poster: string; shown: Said; tapped: number | null; best: boolean }[];
  sources: Group[];
  devices: Group[];
  places: Group[];
}
