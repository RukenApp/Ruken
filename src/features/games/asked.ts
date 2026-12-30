import type { fonts } from "./game-theme.ts";
import type { Part } from "./questions.ts";

/** What someone who can edit asked an Owner. `by` is null once they left the team, and `back` is what an Owner wrote when they sent it back. */
export interface OwnerAsk {
  by: string | null;
  at: Date;
  back: { by: string | null; words: string } | null;
}
/** A studio's game as its team works on it: whether who looks can only edit, whether an Owner has to look at it first, what an Owner is asked, and who changed each part that waits. */
export interface AskedOwner {
  edits: boolean;
  /** For an Owner: someone else's work is in it, so it goes for a check only from the page that shows what is new. */ waits: boolean;
  ask: OwnerAsk | null;
  who: Partial<Record<Part, string>>;
}

interface Colours {
  colours: string[];
  font: keyof typeof fonts;
}
/** The clips, pictures, news and look an Owner says yes to. `was` and `now` are what players see until then, where they see something. */
export interface MediaToOk {
  clips: {
    shape: string;
    poster: string | null;
    video: string | null;
    was: { poster: string | null; video: string | null } | null;
  }[];
  pictures: { src: string; alt: string; was: { src: string; alt: string } | null }[];
  posts: {
    id: string;
    title: string;
    body: string;
    picture: string | null;
    was: { title: string; body: string; picture: string | null } | null;
    /** Followers hear of it once it is out. */ tells: boolean;
  }[];
  banner: { now: string | null; next: string } | null;
  look: { now: Colours; next: Colours } | null;
}

/**
 * Who changes a game for its maker: someone on its studio's team. `edits` is for someone who can edit, whose changes wait for an Owner.
 * `helper` is the name of the key that acts for them, and `own` says that the game is their own, where only a key has a hand.
 */
export interface Hand {
  personId: string;
  edits: boolean;
  helper?: string;
  own?: true;
}
/** What did it when new files on GitHub were sent by themselves. */
export const GITHUB = "GitHub";
