import { prisma } from "../../../lib/server/db.ts";
import { decided, type Decider } from "../../actions/actions.ts";
import { appendRecord, chicagoDay, wasFine } from "../../record/record.ts";
import type { AiView } from "../finding.ts";
import type { PostKind } from "../views.ts";
import { MOST_POSTS, postsNow } from "./ai.ts";
import { waitingFlags } from "./reads.ts";

// What our AI saw when a post went up (AI moderation spec, section 11). It lists: the post stays up until a person says otherwise.

/** What it said, as staff read it. One it would have hidden is one it is sure about. */
const flagView = ({ wouldHide, reason: saw }: { wouldHide: boolean; reason: string }): AiView =>
  wouldHide ? { state: "sure", verdict: "no", saw } : { state: "unsure", verdict: "unsure", saw };

/** What a look saw in each of these posts that it hid by itself, by kind and id. One hidden after a report has what our AI found then. */
export async function sawHidden(posts: { kind: PostKind; postId: string }[]): Promise<Map<string, AiView>> {
  const cards = await prisma().aiFlag.findMany({ where: { hid: true, decidedAt: null, thingId: { in: posts.map(({ postId }) => postId) } }, select: { kind: true, thingId: true, wouldHide: true, reason: true } });
  return new Map(cards.map(({ kind, thingId, ...card }) => [kind + " " + thingId, flagView(card)]));
}

/**
 * The cards that wait, the most serious first, and whether there are more than fit. The few about people never fall off behind the
 * posts, as each is about a lot of posts at once. One whose post or person is gone by now is left out.
 */
export async function flagged() {
  const all = await waitingFlags(), people = all.filter(({ kind }) => kind === "person").slice(0, MOST_POSTS);
  const first = all.filter(({ kind }) => kind !== "person").slice(0, MOST_POSTS - people.length), about = first.map(({ kind, thingId, ...flag }) => ({ ...flag, kind: kind as PostKind, id: thingId }));
  const posts = await postsNow(about);
  const names = await prisma().user.findMany({ where: { id: { in: people.map(({ thingId }) => thingId) } }, select: { id: true, name: true } });
  const floods = [];
  for (const { id, thingId: userId, at } of people) {
    const { from, to } = chicagoDay(at), name = names.find(person => person.id === userId)?.name;
    if (name !== undefined) floods.push({ id, userId, name, at, n: await prisma().aiLook.count({ where: { personId: userId, at: { gte: from, lt: to } } }) });
  }
  return { more: all.length > people.length + first.length, floods, posts: about.flatMap(({ kind, id, at, ...flag }) => {
    const post = posts.get(kind + " " + id);
    if (!post || post.hiddenAt) return [];
    const { whose, name, game, title, words, to, changedAt } = post;
    return [{ id, kind, at, ai: flagView(flag), whose, name, game, title, words, to, changedAt }];
  }) };
}

/** Closes the card about someone who posted that much, once a person has looked. It changes nothing for them. */
export const keepSeen = (id: string, by: Decider, at: Date) => prisma().$transaction(async (tx): Promise<"done" | "own" | "gone"> => {
  await tx.$queryRaw`SELECT id FROM "AiFlag" WHERE id = ${id} FOR UPDATE`;
  const card = await tx.aiFlag.findUnique({ where: { id }, select: { kind: true, thingId: true, decidedAt: true } });
  if (card?.kind !== "person" || card.decidedAt) return "gone";
  const press = await decided(tx, by, { writer: card.thingId, reporters: [] });
  if (!press) return "own";
  await tx.aiFlag.update({ where: { id }, data: { decision: "seen", decidedAt: at, decidedById: press.actorId } });
  await appendRecord(tx, { actor: "person", ...press, at, action: "held.seen", room: "held", subjectKind: "account", subjectId: card.thingId });
  return "done";
});

/** What our AI said when these words went up, for whoever reads the reports on them. Null when it said nothing we can use. */
export async function saidAtFirst(kind: PostKind, thingId: string, changedAt: Date): Promise<AiView | null> {
  const flag = await prisma().aiFlag.findFirst({ where: { kind, thingId, at: { gte: changedAt } }, orderBy: { at: "desc" }, select: { wouldHide: true, reason: true } });
  if (flag) return flagView(flag);
  const look = await prisma().aiLook.findFirst({ where: { kind, thingId, state: "done", doneAt: { gte: changedAt } }, select: { aiCallId: true } });
  return look?.aiCallId && await wasFine(look.aiCallId, changedAt) ? { state: "fairly", verdict: "fine", saw: "" } : null;
}
