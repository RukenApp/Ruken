// What creators post, as every other feature and the feed's own pieces may know it, and the port to Twitch and Kick. Types only.

export type PostKind = "clip" | "stream";
export type FanSetting = { kind: "both" | "clips" | "streams"; on: boolean; count: number | null };
export type GameFans = {
  slug: string;
  kind: FanSetting["kind"];
  mine: boolean;
  on: boolean;
  live?: { post: string; name: string; place: Place; watching: number | null }[];
  clips: { post: string; name: string; poster: string }[];
};
export type PostState =
  | "draft"
  | "making"
  | "waiting"
  | "failed"
  | "sent_back"
  | "shown"
  | "live"
  | "ended"
  | "taken_down"
  | "locked"
  | "deleted";

/**
 * Why nobody but its creator, and staff with a report of it, sees a post that is up. It is worked out each time and never stored. `game`: its
 * game doesn't show it now. That is all a creator hears when the game is off, its maker takes no posts, it is for older players, or one of
 * the two blocked the other, so nobody can tell from it who did what.
 */
export type Hidden = "harm" | "stopped" | "switch" | "creator" | "young" | "game" | "sizes";

declare const asked: unique symbol;
interface Seen {
  readonly [asked]: true;
  readonly post: string;
  readonly kind: PostKind;
  readonly as: "anyone" | "creator" | "staff";
  /** `checking` is all that a creator hears of a locked one. */
  readonly state: Exclude<PostState, "locked" | "deleted"> | "checking";
  /** Null for anyone else, for whom a hidden post isn't there, and for a locked one. */
  readonly hidden: Hidden | null;
  /** They muted its creator or the game's maker. The feed and every list leave it out. Its own address answers, as a muted person's page does. */
  readonly muted: boolean;
  /** Its creator is under 18: their nickname and no picture. */
  readonly nicknameOnly: boolean;
}
/**
 * What `canSee()` answered, and nothing else makes one: this person may see this post now. Whatever hands out a file, or takes a mark, a
 * report or a count, wants one of these and not a post's id, so none of them can forget to ask. `round` is the number of the clip that is
 * here, and is in its files' address. `signed`: others see it too, so an address can be good for five minutes. `asked`: each piece of a file
 * asks again. Null: there is no file for them.
 */
export type SeenPost = Seen &
  (
    | { readonly files: "signed"; readonly round: number }
    | { readonly files: "asked"; readonly round: number }
    | { readonly files: null; readonly round: null }
  );
/** The only one whose files get an address that anybody signs. */
export type SignedPost = Extract<SeenPost, { files: "signed" }>;

/** A post with what its card shows. */
export interface PostCard {
  seen: SeenPost;
  game: { id: string; slug: string; name: string };
  /** `handle` is null when their page isn't there for others. `following`: whoever asks follows them. */
  creator: { id: string; name: string; handle: string | null; photoKey: string | null; following: boolean };
  /** The post's own, never its game's, and which of them are of whoever asks. */
  marks: { likes: number; saves: number; reposts: number; liked: boolean; saved: boolean; reposted: boolean };
  /** When people could first see it. */
  at: Date | null;
  about:
    | { says: string | null; durationMs: number | null; sizes: number[]; wide: boolean }
    // Its channel's name, and when it began there. Both are null once its creator unlinks that. `endedAt` is null while it is live, and `title`
    // and `watching` are there only then.
    | {
        place: Place;
        channel: string | null;
        startedAt: Date | null;
        endedAt: Date | null;
        title: string | null;
        watching: number | null;
      };
}
/** A post in the feed. `after` is the clip it follows, and is in its key, so no other item can have the same one. */
export interface PlacedPost {
  key: string;
  after: string;
  post: PostCard;
}

export type Place = "twitch" | "kick";
export type ClipGame = { slug: string; name: string; maker: string; off: boolean; poster: string | null };
/**
 * What Ruken asks Twitch or Kick. None of these calls rejects, and each has an answer within `PLACE_WAIT_MS`: what goes wrong is `down`, which
 * changes nothing. `streamsOf()` sees to that for every place. Only where streams are off does each of them throw, at once.
 */
export interface Streams {
  readonly name: "off" | "fake" | Place;
  signIn(state: string, challenge: string): URL;
  /** `said-no`: the person pressed no there. `stale`: the code is used, late or not ours, so they start again. */
  who(code: string, verifier: string): Promise<{ id: string; name: string } | "said-no" | "stale" | "down">;
  /** One answer for each id asked. `gone`: the place no longer has this channel. `down`: no answer, also when only this id was left out. */
  live(ids: readonly string[]): Promise<ReadonlyMap<string, Live | "not-live" | "gone" | "down">>;
  /** The channel's own page, and the player for a frame on `host`. No frame: the place's player isn't used. */
  pages(name: string, host: string): { channel: URL; frame: URL | null };
}
/** `title`: null when there is none, or only spaces. */
export type Live = {
  name: string;
  startedAt: Date;
  title: string | null;
  watching: number | null;
  grownUps: "yes" | "no" | "unknown";
};

/** Where one of their clips stands, as its creator reads it: `data-post`. `asked-again` comes with the ask itself, and nothing answers it yet. */
export type OwnState =
  | "draft"
  | "making"
  | "failed"
  | "waiting"
  | "shown"
  | "sent-back"
  | "asked-again"
  | "taken-down"
  | "hidden"
  | "checking";
/** A clip in its creator's own list. */
export interface OwnClip {
  id: string;
  state: OwnState;
  game: { slug: string; name: string };
  /** Why it was sent back or taken down, or what was wrong with one that failed. */
  why: string | null;
  /** `game`: its game doesn't show it now. `ready`: its sizes are being made again. `else`: no more than that nobody else sees it. */
  hidden: "game" | "ready" | "else" | null;
  /** How often others watched it, while it is up. */
  watched: number;
  /** Null when there is no picture of it, or none for them. */
  poster: string | null;
}
/** The same on its own page. */
export interface OwnClipPage extends OwnClip {
  appealClip?: string;
  /** Only for a draft whose upload finished. */
  uploaded?: true;
  says: string | null;
  wide: boolean;
  /** The game's page is there for them. */
  opens: boolean;
  /** The game's. Null for one that is being checked. */
  maker: { name: string; handle: string | null } | null;
  /** When it was sent, while nobody has answered. */
  sentAt: string | null;
  /** How often others tapped Play on it, and never who. */
  played: number;
  likes: number;
  video: string | null;
}
/** What is left of theirs behind a gate that is shut: enough to delete a clip or unlink a channel. `day` is Chicago's, as "2027-06-01". */
export interface LeftClip {
  id: string;
  game: string;
  day: string;
}
export interface LeftChannel {
  place: Place;
  name: string;
}
export interface CreatorStudio {
  earnings?: true;
  /** Null while clips aren't open. */
  clips: OwnClip[] | null;
  tooYoung: boolean;
  left: { clips: LeftClip[]; channels: LeftChannel[] };
}
export interface CreatorTile {
  /** Null while neither is open, for somebody who left something there. */
  open: "both" | "clips" | "streams" | null;
  tooYoung: boolean;
  clips: number;
  waiting: number;
  places: Place[];
}
