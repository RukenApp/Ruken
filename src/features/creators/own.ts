import { systemClock, type Clock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import type { Viewer } from "../accounts/accounts.ts";
import { fileAddress } from "./addresses.ts";
import { gate, SINCE } from "./gates.ts";
import type {
  CreatorStudio,
  CreatorTile,
  Hidden,
  OwnClip,
  OwnClipPage,
  OwnState,
  PostCard,
  SeenPost,
} from "./ports.ts";
import { postForAddress, postsOfPerson } from "./posts.ts";
import { clipIdOf, type Person } from "./states.ts";
import { myChannels, streamsHidden } from "./store/channels.ts";
import { channelsOf, clipsLeft, countClips, countWaiting, ownFacts, type OwnFacts } from "./store/own.ts";

// The Creator studio: what somebody posted themselves, and what they hear of it (sections 2 and 3.2 of the Slice 10a spec). Unit B5.

type Root = Pick<AppRoot, "auth">;
type Asking = Pick<Viewer, "userId" | "ageBand">;
/** Whom they blocked or muted says nothing about what is their own. */
const asked = ({ userId, ageBand }: Asking): Person => ({
  userId,
  ageBand,
  apart: { apart: new Set(), muted: new Set(), restrictedBy: new Set() },
});

const STATES: Record<Exclude<SeenPost["state"], "live" | "ended">, OwnState> = {
  draft: "draft",
  making: "making",
  waiting: "waiting",
  failed: "failed",
  shown: "shown",
  sent_back: "sent-back",
  taken_down: "taken-down",
  checking: "checking",
};
/** All that a creator hears of why. That a report hides it, or any other reason that isn't theirs to know, is `else`. */
const heard = (why: Hidden) => (why === "game" ? "game" : why === "sizes" ? "ready" : "else");

/** Where its creator's browser gets a file. One that others don't see has a plain address, so each piece of it asks again who they are. */
const fileOf = (root: Root, seen: SeenPost, file: string, cookie: string | null, clock: Clock) =>
  seen.files === "signed"
    ? fileAddress(root, seen, file, cookie, clock)
    : seen.files
      ? `/media/fan/${seen.post}/${String(seen.round)}/${file}`
      : null;

function clipOf(
  root: Root,
  { seen, game, about }: PostCard,
  facts: OwnFacts,
  cookie: string | null,
  clock: Clock,
): OwnClip | null {
  if (seen.as !== "creator" || "place" in about || seen.state === "live" || seen.state === "ended") return null;
  const why = seen.state === "shown" ? seen.hidden : null,
    state = why ? "hidden" : STATES[seen.state];
  return {
    id: seen.post,
    state,
    game: { slug: game.slug, name: game.name },
    hidden: why && heard(why),
    // A locked one keeps its old reason in its row. Its creator hears that we are checking it, and nothing else.
    why: state === "sent-back" || state === "taken-down" ? facts.why : state === "failed" ? facts.failed : null,
    watched: state === "shown" ? facts.watched : 0,
    poster: facts.encoded ? fileOf(root, seen, "poster.jpg", cookie, clock) : null,
  };
}

/** Whether somebody can't post yet because they are under 18. */
const tooYoung = (root: Root, { ageBand }: Pick<Viewer, "ageBand">, clock: Clock, since: typeof SINCE) =>
  ageBand !== "adult" && !gate(root, "young", undefined, since, clock);

/** Whether the Creator studio is there for anybody. While it isn't, only whoever left something in it finds it. */
export const studioOpen = (root: Root) => gate(root, "/studio/creator");

/**
 * The Creator studio of one person. Null when it isn't there for them: both gates are shut and they have nothing in it. What belongs to a gate
 * that is shut is only in `left`, to delete or unlink.
 */
export async function creatorStudio(
  root: Root,
  viewer: Asking,
  cookie: string | null,
  clock: Clock = systemClock,
  since = SINCE,
): Promise<CreatorStudio | null> {
  const clips = gate(root, "uploads", undefined, since, clock),
    streams = gate(root, "streams", undefined, since, clock);
  const [own, leftClips, channels] = await Promise.all([
    clips ? clipsOf(root, viewer, cookie, clock) : null,
    clips ? [] : clipsLeft(viewer.userId),
    streams ? [] : channelsOf(viewer.userId),
  ]);
  if (!clips && !streams && !leftClips.length && !channels.length) return null;
  return {
    ...(gate(root, "pool", undefined, since, clock) && { earnings: true as const }),
    clips: own,
    tooYoung: tooYoung(root, viewer, clock, since),
    left: { clips: leftClips, channels },
  };
}
/** Their channels, to link and unlink there. Null while nobody can link one: what is left over from then is in `left`. */
export async function studioStreams(root: Root, { userId, ageBand }: Asking) {
  if (!gate(root, "/studio/creator/streams")) return null;
  const [channels, stopped] = await Promise.all([myChannels(userId), streamsHidden(userId)]);
  return { channels, stopped, adult: ageBand === "adult" };
}
async function clipsOf(root: Root, viewer: Asking, cookie: string | null, clock: Clock): Promise<OwnClip[]> {
  const cards = (await postsOfPerson(root, asked(viewer), viewer.userId, clock)).filter(
    ({ seen }) => seen.kind === "clip",
  );
  const facts = await ownFacts(
    viewer.userId,
    cards.map(({ seen }) => seen.post),
  );
  return cards.flatMap(card => {
    const of = facts.get(card.seen.post);
    return of ? (clipOf(root, card, of, cookie, clock) ?? []) : [];
  });
}

/** One clip of theirs, on its own page. Null for a stream, for somebody else's, and for one that isn't there. */
export async function ownClipPage(
  root: Root,
  viewer: Asking,
  postId: string,
  cookie: string | null,
  clock: Clock = systemClock,
): Promise<OwnClipPage | null> {
  const card = await postForAddress(root, asked(viewer), postId, clock);
  if (!card || card.seen.as !== "creator" || "place" in card.about) return null;
  const facts = (await ownFacts(viewer.userId, [postId])).get(postId),
    clip = facts && clipOf(root, card, facts, cookie, clock);
  if (!clip || !facts) return null;
  const { seen, about, marks } = card,
    checking = clip.state === "checking",
    shown = clip.state === "shown";
  // Big enough for a part of a screen, and small enough for a phone's data.
  const sizes = about.sizes.toSorted((a, b) => a - b),
    size = sizes.filter(one => one <= 720).at(-1) ?? sizes[0];
  return {
    ...clip,
    ...(clip.state === "sent-back" &&
      facts.encoded &&
      seen.round &&
      gate(root, "peopleLook", undefined, SINCE, clock) && { appealClip: clipIdOf(postId, seen.round) }),
    says: checking ? null : about.says,
    wide: !checking && about.wide,
    maker: checking ? null : facts.maker,
    ...(clip.state === "draft" && seen.round !== null && { uploaded: true as const }),
    // A game that doesn't show the clip has no page for its creator either, or none that this may tell of.
    opens: !checking && (seen.hidden === null || seen.hidden === "sizes"),
    sentAt: clip.state === "making" || clip.state === "waiting" ? (facts.sentAt?.toISOString() ?? null) : null,
    played: shown ? facts.played : 0,
    likes: shown ? marks.likes : 0,
    video: facts.encoded && size ? fileOf(root, seen, `${String(size)}.mp4`, cookie, clock) : null,
  };
}

/** What the Studio's home says of it. Null when it isn't there for them. Somebody who isn't signed in has nothing yet. */
export async function creatorTile(
  root: Root,
  viewer: Asking | null,
  clock: Clock = systemClock,
  since = SINCE,
): Promise<CreatorTile | null> {
  const clips = gate(root, "uploads", undefined, since, clock),
    streams = gate(root, "streams", undefined, since, clock);
  const open = clips && streams ? "both" : clips ? "clips" : streams ? "streams" : null;
  if (!viewer) return open && { open, tooYoung: false, clips: 0, waiting: 0, places: [] };
  const [count, waiting, channels] = await Promise.all([
    countClips(viewer.userId),
    clips ? countWaiting(viewer.userId) : 0,
    channelsOf(viewer.userId),
  ]);
  return open || count || channels.length
    ? {
        open,
        tooYoung: tooYoung(root, viewer, clock, since),
        clips: clips ? count : 0,
        waiting,
        places: streams ? channels.map(({ place }) => place) : [],
      }
    : null;
}
