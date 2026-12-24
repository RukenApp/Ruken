import { prisma } from "../../../lib/server/db.ts";
import { decided, type Decider } from "../../actions/actions.ts";
import { holdPage } from "../../childsafety/childsafety.ts";
import { isLabel, labelOf, waitsForCase } from "../../looks/looks.ts";
import { clearLabel, recheckLink, REFUSAL_REASONS, setLabel } from "../../profiles/profiles.ts";
import { appendRecord, chicagoDay, closeFlag, tell, wasFine } from "../../record/record.ts";
import { REPORT_REASONS, type AiView } from "../finding.ts";
import type { LabelKind, PostKind } from "../views.ts";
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
 * others, as each is about a lot of posts at once. One whose post or person is gone by now is left out.
 */
export async function flagged() {
  const all = await waitingFlags(), people = all.filter(({ kind }) => kind === "person").slice(0, MOST_POSTS);
  const first = all.filter(({ kind }) => kind !== "person").slice(0, MOST_POSTS - people.length);
  const about = first.flatMap(({ kind, thingId, ...flag }) => isLabel(kind) ? [] : [{ ...flag, kind: kind as PostKind, id: thingId }]), labels = [];
  for (const { id, kind, thingId, personId, at, ...flag } of first) {
    const label = isLabel(kind) && await labelOf(prisma(), kind, thingId);
    if (label) labels.push({ id, kind: kind as LabelKind, thingId, personId, words: label.wrote, hidden: !!label.hiddenAt, changedAt: label.changedAt, at, ai: flagView(flag) });
  }
  const posts = await postsNow(about);
  const names = await prisma().user.findMany({ where: { id: { in: people.map(({ thingId }) => thingId) } }, select: { id: true, name: true } });
  const floods = [];
  for (const { id, thingId: userId, at } of people) {
    const { from, to } = chicagoDay(at), name = names.find(person => person.id === userId)?.name;
    if (name !== undefined) floods.push({ id, userId, name, at, n: await prisma().aiLook.count({ where: { personId: userId, at: { gte: from, lt: to } } }) });
  }
  return { more: all.length > people.length + first.length, floods, labels, posts: about.flatMap(({ kind, id, at, ...flag }) => {
    const post = posts.get(kind + " " + id);
    if (!post || post.hiddenAt) return [];
    const { whose, name, game, title, words, to, changedAt } = post;
    return [{ id, kind, at, ai: flagView(flag), whose, name, game, title, words, to, changedAt }];
  }) };
}

/** Why a name or a line comes down, as for a post, and why a link does, as for one that a check held. */
export const DOWN_REASONS = [...REPORT_REASONS, ...REFUSAL_REASONS] as const;
export type LabelCall = { do: "leave-up" | "put-back" | "keep-hidden" } | { do: "take-down"; reason: (typeof DOWN_REASONS)[number] };
const CALLS = {
  "leave-up": { decision: "left_up", action: "report.post.leave_up" }, "take-down": { decision: "taken_down", action: "report.post.take_down" },
  "put-back": { decision: "put_back", action: "held.put_back" }, "keep-hidden": { decision: "kept_hidden", action: "held.keep_hidden" },
} as const;
/** The reason a link stays out, from what a person picked or our AI saw. */
const whyOut = (code: string) => REFUSAL_REASONS.find(one => one === (code === "not_for_kids" ? "sexual" : code)) ?? "other";
/**
 * A person's decision on a name, a line or a link that our AI asked about, up or hidden. A name or a line that stays down leaves its
 * words and the reason on the card, for a second look, until its writer picks a new one. A link has both of its own, with its check. They
 * are told, unless it only stays up. `gone` is one that changed since, or that the Owner has. Null when this is no such card.
 */
export const decideLabel = (id: string, by: Decider, call: LabelCall, at: Date) => prisma().$transaction(async (tx): Promise<"done" | "own" | "gone" | null> => {
  const found = await tx.aiFlag.findUnique({ where: { id }, select: { kind: true, thingId: true, personId: true } }), kind = found?.kind;
  if (!found || kind !== "name" && kind !== "line" && kind !== "link") return null;
  const { thingId, personId: userId } = found, about = { kind, thingId }, onHidden = call.do === "put-back" || call.do === "keep-hidden";
  // The page first, as in every change of what it says. A new name closes the card there.
  await holdPage(tx, userId);
  const label = await labelOf(tx, kind, thingId), card = await tx.aiFlag.findFirst({ where: { id, decidedAt: null }, select: { reason: true } });
  if (!label || !card || label.lockedAt || !!label.hiddenAt !== onHidden || await waitsForCase(about, tx)) return "gone";
  const press = await decided(tx, by, { writer: userId, reporters: [] });
  if (!press) return "own";
  const { decision, action } = CALLS[call.do], code = call.do === "take-down" ? call.reason : call.do === "keep-hidden" ? card.reason : null;
  const line = (reason?: string) => appendRecord(tx, { actor: "person", ...press, at, action, room: "held", subjectKind: kind, subjectId: thingId, ...reason && { detail: { reason } } });
  if (kind === "link") {
    const why = code === null ? undefined : whyOut(code), link = { id: thingId, ownerId: userId }, decidedById = press.actorId;
    if (why) await recheckLink(tx, link, { state: "refused", why, at, decidedById });
    else if (onHidden) await recheckLink(tx, link, { state: "shown", at, decidedById });
    await line(why);
    if (why) await tell(tx, { userId, at, kind: "link_refused", reason: why });
    else if (onHidden) await tell(tx, { userId, at, kind: "link_back" });
  } else {
    const reason = code === null ? undefined : REPORT_REASONS.find(one => one === code) ?? "other";
    if (call.do === "take-down") await clearLabel(tx, userId, kind);
    if (call.do === "put-back") await setLabel(tx, userId, kind, label.wrote);
    await tx.aiFlag.update({ where: { id }, data: { kept: reason ? label.wrote : null, ...reason && { reason } } });
    await line(reason);
    if (reason) await tell(tx, { userId, at, kind: "message_taken_down", reason });
    else if (onHidden) await tell(tx, { userId, at, kind: "post_back" });
  }
  // It is never about older words, as new ones have closed it.
  await closeFlag(tx, { ...about, changedAt: new Date(0) }, decision, press.actorId, at);
  return "done";
});

/** Closes the card about someone who posted that much, or about an address, once a person has looked. It changes nothing for them. */
export const keepSeen = (id: string, by: Decider, at: Date) => prisma().$transaction(async (tx): Promise<"done" | "own" | "gone"> => {
  await tx.$queryRaw`SELECT id FROM "AiFlag" WHERE id = ${id} FOR UPDATE`;
  const card = await tx.aiFlag.findUnique({ where: { id }, select: { kind: true, thingId: true, decidedAt: true } });
  if (!card || card.kind !== "person" && card.kind !== "handle" || card.decidedAt) return "gone";
  const press = await decided(tx, by, { writer: card.thingId, reporters: [] });
  if (!press) return "own";
  await tx.aiFlag.update({ where: { id }, data: { decision: "seen", decidedAt: at, decidedById: press.actorId } });
  await appendRecord(tx, { actor: "person", ...press, at, action: "held.seen", room: "held", subjectKind: card.kind === "handle" ? "handle" : "account", subjectId: card.thingId });
  return "done";
});

/** What our AI said when these words went up, for whoever reads the reports on them. Null when it said nothing we can use. */
export async function saidAtFirst(kind: PostKind, thingId: string, changedAt: Date): Promise<AiView | null> {
  const flag = await prisma().aiFlag.findFirst({ where: { kind, thingId, at: { gte: changedAt } }, orderBy: { at: "desc" }, select: { wouldHide: true, reason: true } });
  if (flag) return flagView(flag);
  const look = await prisma().aiLook.findFirst({ where: { kind, thingId, state: "done", doneAt: { gte: changedAt } }, select: { aiCallId: true } });
  return look?.aiCallId && await wasFine(look.aiCallId, changedAt) ? { state: "fairly", verdict: "fine", saw: "" } : null;
}
