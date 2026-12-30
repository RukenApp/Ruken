import { systemClock } from "../../lib/clock.ts";
import type { Viewer } from "../accounts/accounts.ts";
import { visibleAges } from "../games/games.ts";
import type { Apart } from "../people/people.ts";
import { DOOR_OF, gate, SINCE } from "./gates.ts";
import { LIVE_FOR_MS } from "./limits.ts";
import type { Hidden, Place, PostKind, PostState, SeenPost } from "./ports.ts";

// The states of a post and who may see it: section 3.2 of the Slice 10a spec. Nothing here reads anything. `store/` hands it the facts.

/** Where a post can go from each state. The database holds the same list, and a test compares the two. */
export const MOVES: Record<PostKind, Partial<Record<PostState, readonly PostState[]>>> = {
  clip: {
    draft: ["making", "deleted"],
    making: ["waiting", "failed", "deleted"],
    waiting: ["shown", "sent_back", "failed", "locked", "deleted"],
    failed: ["making", "locked", "deleted"],
    sent_back: ["making", "shown", "locked", "deleted"],
    shown: ["taken_down", "locked", "deleted"],
    taken_down: ["shown", "locked", "deleted"],
    locked: ["shown", "sent_back", "taken_down", "deleted"],
  },
  stream: {
    live: ["ended", "taken_down", "locked"],
    ended: ["taken_down", "locked"],
    taken_down: ["ended", "locked"],
    locked: ["ended", "taken_down"],
  },
};
export const mayMove = (kind: PostKind, from: PostState, to: PostState) => !!MOVES[kind][from]?.includes(to);

/**
 * Where a locked post goes once the Owner says that it isn't harm: back to what it was, which `why` and `shownAt` say. `rest` is what its
 * look said without the harm, and counts only for a clip that had no answer yet. The database refuses any other way.
 */
export function afterLock(
  post: { kind: PostKind; why: string | null; shownAt: Date | null; gone: boolean },
  rest: "shown" | "sent_back",
): "shown" | "sent_back" | "taken_down" | "deleted" | "ended" {
  const clip = post.kind === "clip";
  if (clip && post.gone) return "deleted";
  if (post.shownAt) return post.why ? "taken_down" : clip ? "shown" : "ended";
  return post.why ? "sent_back" : rest;
}

/** One clip of a post, for what is about that clip alone: its look, its case, and the ask about one that was sent back. */
export const clipIdOf = (post: string, round: number) => `${post}.${round}`;

// Lists that can grow. The database checks only that each word is a short one.
/** What our AI says is wrong with a clip. `unsure` is a doubt of any kind. */
export const LOOK_WHY = [
  "sexual",
  "violence",
  "hateful",
  "scam",
  "private_info",
  "not_for_kids",
  "other",
  "other_game",
  "unsure",
] as const;
/** What a person can pick. */
export const PERSON_WHY = ["music", "other_game", "copied", "not_for_kids", "blurry", "shows_you"] as const;
export type Why = (typeof LOOK_WHY | typeof PERSON_WHY)[number];
/** `child`: it could harm a child. */
export const POST_REPORTS = ["other_game", "not_for_kids", "hateful", "scam", "copied", "other", "child"] as const;
export type PostReport = (typeof POST_REPORTS)[number];
/** What a report came to. `gone`: its creator deleted the post, so nobody answered. */
export const CLOSED_AS = ["left_up", "taken_down", "locked", "gone"] as const;
export type ClosedAs = (typeof CLOSED_AS)[number];
/** `ours`: it was no fault of the file. */
export const CLIP_FAILED = ["too_short", "too_long", "too_slow", "unreadable", "ours"] as const;
export type ClipFailed = (typeof CLIP_FAILED)[number];
/** What a creator is told. Not that a clip is hidden, or shows again: a row for the maker's switch alone would give the other reasons away. */
export const NOTICE_KINDS = ["shown", "sent_back", "failed", "taken_down", "streams_stopped", "streams_on"] as const;
export type NoticeKind = (typeof NOTICE_KINDS)[number];
/** Where somebody can link a channel. `src/params/place.ts` has the same two for an address. */
export const PLACES = ["twitch", "kick"] as const satisfies readonly Place[];
/** What came of asking a place about a channel. `unsure`: it is live, and the place doesn't say whether it is for grown-ups. */
export const CHANNEL_ANSWERS = ["live", "not_live", "grown_ups", "unsure", "gone", "down"] as const;
export type ChannelAnswer = (typeof CHANNEL_ANSWERS)[number];

/** A report with no answer yet that says a post could harm a child. */
export interface OpenHarm {
  /** What a person last said to any such report by the same person. Null when nobody has yet. */
  last: Exclude<ClosedAs, "gone"> | null;
  /** Such a report on that same post had an answer before. This one waits for a person and hides nothing. */
  again: boolean;
}
/** Whether one of these hides what they are about. For streams that is all of a creator's, so the call from the play page asks it too. */
export const harmHides = (open: readonly OpenHarm[]) => open.some(({ last, again }) => last !== "left_up" && !again);

type Age = ReturnType<typeof visibleAges>[number];
/** What the rows say of a post, and of all that stands round it. */
export interface PostRows {
  id: string;
  kind: PostKind;
  state: PostState;
  /** Its creator deleted it while it was locked. */
  gone: boolean;
  /** The number of the clip that is here. Null for a stream, and for a clip with no file yet. */
  round: number | null;
  /** When a stream was last seen on the air. Null for a clip. */
  seenAt: Date | null;
  /** The sizes of a clip are made. A lock takes them away, and they are made again when it was a wrong call. */
  encoded: boolean;
  /** For a clip the ones about it. For a stream the ones about any stream of its creator. */
  harm: readonly OpenHarm[];
  /** Staff have a report, an open flag or a pending appeal for this upload. */
  reported: boolean;
  /** The switch that turns every stream off with one press. The one for clips stops new ones only, so it is never this. */
  switchedOff: boolean;
  /** `here`: their account isn't on hold, closing or gone. `stopped`: a stream of theirs was wrong, and nobody let them on again. */
  creator: { id: string; ageBand: Viewer["ageBand"]; here: boolean; stopped: boolean };
  /** `out`: people can play it. `takesPosts`: its maker's switch. `apart`: its maker and the creator blocked each other, whoever did. */
  game: { makerId: string; ageRating: Age; out: boolean; takesPosts: boolean; apart: boolean };
}

declare const made: unique symbol;
/** All that decides who sees a post. Only `factsOf()` makes one. */
export interface PostFacts extends PostRows {
  readonly [made]: true;
  /** The gate of its kind. While that is shut there is no such post, for anybody. */
  open: boolean;
  /** The gate for posting by somebody under 18. */
  young: boolean;
  now: Date;
}
/** What the rows say, with the gates and the time, which no row knows. So a post can't be asked about without them. */
export const factsOf = (root: Parameters<typeof gate>[0], rows: PostRows, clock = systemClock, since = SINCE) =>
  ({
    ...rows,
    open: gate(root, DOOR_OF[rows.kind], rows.kind, since, clock),
    young: gate(root, "young", undefined, since, clock),
    now: new Date(clock.epochMs()),
  }) as PostFacts;

/**
 * The three that never leave the server. `maker_off`: its maker takes no posts. `apart`: its maker and the creator blocked each other. `age`:
 * the game is for older players than its creator.
 */
type AboutGame = "maker_off" | "apart" | "age";
const aboutGame = (why: Hidden | AboutGame | null): why is AboutGame =>
  why === "maker_off" || why === "apart" || why === "age";
/** What hides a post from others, the gravest first, or null. It goes by itself when the reason does. */
export function hiddenBy({ kind, creator, game, ...post }: PostFacts): Hidden | AboutGame | null {
  const stream = kind === "stream",
    under18 = creator.ageBand !== "adult";
  const reasons: [Hidden | AboutGame, boolean][] = [
    ["harm", harmHides(post.harm)],
    ["stopped", stream && creator.stopped],
    ["switch", stream && post.switchedOff],
    ["creator", !creator.here],
    // Nobody can look at a stream first, so that gate is for clips alone.
    ["young", under18 && (stream || !post.young)],
    ["game", !game.out],
    ["maker_off", !game.takesPosts],
    ["apart", game.apart],
    ["age", !visibleAges(creator).includes(game.ageRating)],
    ["sizes", !stream && !post.encoded],
  ];
  return reasons.find(([, so]) => so)?.[0] ?? null;
}

/** A member. `apart` is `apartOf()` of them. */
export type Person = Pick<Viewer, "userId" | "ageBand"> & { apart: Apart };
/** Who asks: a member, somebody who isn't signed in, or a staff session with `reports`, which sees reports and the uploads waiting for staff. */
export type Asker = Person | "reports" | null;

/** Whether they may see this post, and as whom. Every page, answer and file asks this one function, for clips and streams alike. */
export function canSee(asker: Asker, post: PostFacts): SeenPost | null {
  const { creator, game, kind, state } = post;
  if (!post.open || state === "deleted" || post.gone) return null;
  const why = hiddenBy(post),
    up = state === "shown" || state === "live" || state === "ended";
  // Nobody has to end a stream for it to be over: it is once it wasn't seen on the air for a while.
  const over = state === "live" && !(post.seenAt && post.now.getTime() - post.seenAt.getTime() <= LIVE_FOR_MS);
  const see = (as: SeenPost["as"], files: SeenPost["files"], muted = false) =>
    ({
      post: post.id,
      kind,
      as,
      state: state === "locked" ? "checking" : over ? "ended" : state,
      // Its creator hears that we are checking a locked one, and nothing of why.
      hidden: state === "locked" ? null : aboutGame(why) ? "game" : why,
      ...(files && post.round ? { files, round: post.round } : { files: null, round: null }),
      muted,
      nicknameOnly: creator.ageBand !== "adult",
    }) as SeenPost;

  if (asker === "reports") return post.reported && state !== "locked" ? see("staff", "asked") : null;
  if (asker?.userId === creator.id) return see("creator", state === "locked" ? null : up && !why ? "signed" : "asked");
  if (!up || why || !visibleAges(asker).includes(game.ageRating)) return null;
  const people = [creator.id, game.makerId];
  if (asker && people.some(id => asker.apart.apart.has(id))) return null;
  return see("anyone", "signed", !!asker && people.some(id => asker.apart.muted.has(id)));
}
