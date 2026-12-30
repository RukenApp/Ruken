import { systemClock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import type { Mark, Player } from "../actions/actions.ts";
import { apartOf } from "../people/people.ts";
import { fileAddress } from "./addresses.ts";
import { gate } from "./gates.ts";
import { cardsOf } from "./store/cards.ts";
import { marksBy, setMark } from "./store/marks.ts";
import type { SeenPost } from "./ports.ts";

/** Likes, saves or reposts a post, or takes that back. Pressing twice changes nothing. Unit B7. */
export async function markPost(userId: string, seen: SeenPost, kind: Mark, on: boolean, clock = systemClock) {
  if (seen.hidden || !["shown", "live", "ended"].includes(seen.state)) return null;
  return setMark(userId, seen.post, kind, on, new Date(clock.epochMs()));
}

/** A mark outlasts a temporary hold. Check the post again on each visit to the collection. */
export async function markedPosts(
  reader: Pick<AppRoot, "auth"> & { cookie(): string | null },
  viewer: Player,
  kind: Mark,
) {
  if (!gate(reader, "/c/[post=id]")) return [];
  const marks = await marksBy(viewer.userId, kind);
  if (!marks.length) return [];
  const cards = await cardsOf(
    reader,
    { userId: viewer.userId, ageBand: viewer.ageBand, apart: await apartOf(viewer.userId) },
    { posts: marks.map(m => m.postId) },
  );
  const byId = new Map(cards.map(card => [card.seen.post, card]));
  return marks.flatMap(({ postId, at }) => {
    const card = byId.get(postId);
    if (!card || card.seen.muted || card.seen.hidden || !["shown", "live", "ended"].includes(card.seen.state))
      return [];
    const poster =
      card.seen.kind === "clip" && card.seen.files === "signed"
        ? fileAddress(reader, card.seen, "poster.jpg", reader.cookie())
        : null;
    return [
      { at, post: postId, creator: card.creator.name, slug: card.game.slug, name: card.game.name, friends: 0, poster },
    ];
  });
}
