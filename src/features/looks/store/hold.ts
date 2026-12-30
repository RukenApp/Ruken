// Taking a post out of sight, and keeping its writer's account while harm to a child is looked at.
import type { FileStore } from "../../../lib/files/store.ts";
import { prisma } from "../../../lib/server/db.ts";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { holdPage, TAKEN } from "../../childsafety/childsafety.ts";
import { clipIdOf } from "../../creators/creators.ts";
import { lookFolderOf } from "../../games/games.ts";
import { hideMessage } from "../../gethelp/gethelp.ts";
import { clearLabel, recheckLink } from "../../profiles/profiles.ts";
import { appendRecord, tell } from "../../record/record.ts";
import { hideReview } from "../../reviews/reviews.ts";
import { hideTalk, type Reason as PostReason } from "../../talks/talks.ts";
import type { LabelKind, Reason } from "../ports.ts";
import { fanOf, fileOf, isReview, labelOf, ownerOf, pictureOf, type Post, postOf, talkOf } from "./posts.ts";
import {
  type About,
  after,
  endOf,
  harmOf,
  type Held,
  isFile,
  isLabel,
  isPicture,
  isPost,
  type Looked,
  type PostKind,
  type Scores,
  type Tx,
  type Worded,
} from "./rows.ts";

/** How long whoever found possible harm to a child has to hand it on, before the hourly job may. */
const HAND_ON_MS = 2 * 60_000;

/** Takes the writer's account before their post. One on its way out is left alone, as in `holdTold`: its purge takes the post first. */
export const holdWriter = (tx: Tx, id: string) =>
  tx.$queryRaw<{ id: string }[]>`SELECT id FROM "User" WHERE id = ${id} AND status = 'active' FOR KEY SHARE`;
/**
 * Puts possible harm to a child on the row of its post, whatever became of the post or its row since it was read. It counts as a
 * change of the row, so whoever has it by now throws away what they are at, and the post waits for another look when it says
 * something else.
 */
export const holdHarm = (
  tx: Pick<Tx, "$executeRaw">,
  { kind, thingId, personId }: About,
  held: Held,
  now: Date,
) => tx.$executeRaw`
  INSERT INTO "AiLook" ("kind", "thingId", "personId", "state", "dueAt", "at", "leaseUntil", "scores")
  VALUES (${kind}::text, ${thingId}::text, ${personId}::text, 'waiting', ${now}::timestamptz, ${now}::timestamptz, ${after(now, HAND_ON_MS)}::timestamptz,
    jsonb_build_object('harm', ${JSON.stringify([held])}::jsonb))
  ON CONFLICT ("kind", "thingId") DO UPDATE SET "state" = 'waiting', "round" = "AiLook"."round" + 1, "tries" = 0, "dueAt" = EXCLUDED."dueAt",
    "at" = EXCLUDED."at", "leaseUntil" = EXCLUDED."leaseUntil", "doneAt" = NULL, "said" = NULL, "aiCallId" = NULL,
    "scores" = jsonb_build_object('harm', coalesce("AiLook"."scores" -> 'harm', '[]'::jsonb) || (EXCLUDED."scores" -> 'harm'))`;

/** Where the copies of locked words are. No address serves it. */
export const COPIES = "locked/words/";
/**
 * One place for each version of a post, so trying again never makes a second copy. A person's lock has a place of its own: they can
 * lock what the Owner said is fine, and that needs a case again.
 */
export const copyOf = ({ kind, thingId }: { kind: string; thingId: string }, { changedAt, words, caseId }: Held) =>
  `${COPIES}${kind}/${thingId}/${caseId ?? Date.parse(changedAt)}${endOf(words)}`;
/**
 * Takes away the copies that no case points to and no row still has to hand on, of words and of files that were taken away. A case is
 * written before its harm comes off the row, so after that none can still come: that is why the row is read first and the cases after
 * it. The run that hands harm on finds the copy of a file by its name, whenever it was made.
 */
export async function dropCopies(files: FileStore, keys: string[]) {
  for (const key of keys) {
    const [, , kind = "", id = "", round] = key.split(/[/.]/);
    const about = { kind, thingId: kind === "fan_clip" ? clipIdOf(id, Number(round)) : id };
    const row = await prisma().aiLook.findUnique({ where: { kind_thingId: about }, select: { scores: true } });
    if (
      harmOf(row?.scores as unknown as Scores | null).some(held => key.startsWith(TAKEN) || copyOf(about, held) === key)
    )
      continue;
    if (!(await prisma().childSafetyCase.count({ where: { lockedKey: key } }))) await files.delete(key);
  }
}

export const holdFan = (tx: Tx, id: string) =>
  tx.$queryRaw`SELECT id FROM "CreatorPost" WHERE id = ${id.split(".")[0]} FOR NO KEY UPDATE`;
/** Deletion can leave only the stills by the time a failed handoff is retried. */
export async function remainingStills(files: FileStore, key: string) {
  const keys = (await files.list(lookFolderOf(key))).filter(name => name.endsWith(".jpg")).sort();
  const pictures: Uint8Array[] = [];
  for (const name of keys) {
    const file = await files.get(name);
    if (file) pictures.push(new Uint8Array(await new Response(file.body).arrayBuffer()));
  }
  return pictures;
}

const TABLE: Record<PostKind | "message", Prisma.Sql> = {
  review: Prisma.sql`"PlayerReview"`,
  answer: Prisma.sql`"PlayerReview"`,
  talk: Prisma.sql`"Talk"`,
  reply: Prisma.sql`"TalkReply"`,
  message: Prisma.sql`"HelpMessage"`,
};
/** Holds a post, its talk before a reply as everywhere, or the page a label or a picture is on, and answers it as it is then. */
export async function holdPost(tx: Tx, kind: Looked, id: string) {
  // Only its lock changes anything about one, and that holds the game itself.
  if (kind === "fan_clip") {
    await holdFan(tx, id);
    return fanOf(tx, id);
  }
  if (isFile(kind)) return fileOf(tx, id);
  if (isPicture(kind)) {
    const owner = (await tx.mediaCheck.findUnique({ where: { id }, select: { ownerId: true } }))?.ownerId;
    if (owner) await holdPage(tx, owner);
    return pictureOf(tx, kind, id);
  }
  if (isLabel(kind)) {
    const owner = await ownerOf(tx, kind, id);
    if (owner) await holdPage(tx, owner);
    return labelOf(tx, kind, id);
  }
  if (kind === "reply")
    await tx.$queryRaw`SELECT id FROM "Talk" WHERE id = (SELECT "talkId" FROM "TalkReply" WHERE id = ${id}) FOR UPDATE`;
  await tx.$queryRaw(Prisma.sql`SELECT id FROM ${TABLE[kind]} WHERE id = ${id} FOR UPDATE`);
  return postOf(tx, kind, id);
}
/** Hides a held post that nobody has to have reported, unless it is hidden already. Answers who wrote it, or null when it hid nothing. */
export const hidePost = (
  tx: Tx,
  kind: PostKind | "message",
  id: string,
  changedAt: Date,
  reason: PostReason,
  at: Date,
) =>
  kind === "message"
    ? hideMessage(tx, id, reason === "scam" ? reason : "other", at)
    : isReview(kind)
      ? hideReview(tx, kind, id, changedAt, reason, at, true)
      : hideTalk(tx, talkOf(kind, id), changedAt, reason, at, true);
/**
 * Takes a held name, line or link off, and answers what its card is to keep: the words of the first two, as others stand in for them.
 * Null when it took nothing off. A hidden link gets a check that waits for a person.
 */
export async function takeOff(
  tx: Tx,
  kind: LabelKind,
  id: string,
  aiCallId: string | null,
  at: Date,
): Promise<{ kept: string | null } | null> {
  const label = await labelOf(tx, kind, id);
  if (kind === "handle" || !label?.wrote || label.hiddenAt) return null;
  if (kind === "link") await recheckLink(tx, { id, ownerId: label.user.id }, { state: "held", aiCallId, at });
  else await clearLabel(tx, id, kind);
  return { kept: kind === "link" ? null : label.wrote };
}
/**
 * Hides a post for possible harm to a child. Its writer reads what they do of any post our AI hides. A name, a line or a link gets a
 * card that is closed from the start, also when it was hidden before: until the Owner answers, or a new one is picked, nobody else
 * decides on it. That of a name or a line keeps the words. A page's address stays, as nothing can stand in for it.
 */
export async function hideAsHarm(
  tx: Tx,
  kind: Worded,
  id: string,
  { changedAt, wrote, hiddenAt, lockedAt, user }: Post,
  at: Date,
) {
  if (isLabel(kind)) {
    if (kind === "handle" || lockedAt) return;
    if (await takeOff(tx, kind, id, null, at)) await tell(tx, { userId: user.id, kind: "post_hidden", at });
    await tx.aiFlag.create({
      data: {
        kind,
        thingId: id,
        personId: user.id,
        reason: "other",
        wouldHide: false,
        kept: kind === "link" ? null : wrote,
        at,
        decision: "locked",
        decidedAt: at,
      },
    });
    return;
  }
  if (hiddenAt) return;
  const userId = await hidePost(tx, kind, id, changedAt, "other", at);
  if (userId) await tell(tx, { userId, kind: "post_hidden", at });
}
/**
 * What goes with a post our AI hid until staff look: its row in Held, its line, and what its writer reads. The reason comes once a
 * person has decided. The card of a label or a message is what waits in Held, and a picture's check.
 */
export async function holdHidden(
  tx: Tx,
  { kind, thingId, personId }: About,
  reason: Reason,
  aiCallId: string,
  at: Date,
) {
  if (isPost(kind)) await tx.heldPost.create({ data: { kind, postId: thingId, aiCallId, hiddenAt: at } });
  await appendRecord(tx, {
    actor: "system",
    at,
    action: "post.hide",
    room: "held",
    subjectKind: kind,
    subjectId: thingId,
    aiCallId,
    detail: { reason },
  });
  await tell(tx, { userId: personId, kind: "post_hidden", at });
}
/** What the row of a post still has to hand to the Owner. It is held until the transaction ends, and the post before it. */
export async function holdHeld(tx: Tx, { kind, thingId }: { kind: string; thingId: string }) {
  const [row] = await tx.$queryRaw<
    { scores: Scores | null }[]
  >`SELECT "scores" FROM "AiLook" WHERE "kind" = ${kind} AND "thingId" = ${thingId} FOR UPDATE`;
  return harmOf(row?.scores);
}
