// What an answer does to its post, and giving up on one that never comes.
import { captureException } from "@sentry/sveltekit";
import { prisma } from "../../../lib/server/db.ts";
import type { Looker } from "../../../lib/server/looker.ts";
import type { AppRoot } from "../../../lib/server/root.ts";
import { tellCreator } from "../../creators/creators.ts";
import { takeDownPicture } from "../../profiles/profiles.ts";
import { looksOn } from "../../record/record.ts";
import type { Reason as PostReason } from "../../talks/talks.ts";
import { mayNeedHelp } from "../levels.ts";
import type { Reason, Word } from "../ports.ts";
import { letStay } from "./claim.ts";
import { handOn } from "./hand-on.ts";
import { hidePost, holdFan, holdHidden, holdPost, holdWriter, takeOff } from "./hold.ts";
import { close } from "./outage.ts";
import {
  type About,
  type Answered,
  heldOf,
  isFile,
  isLabel,
  isOld,
  isPicture,
  type Kept,
  type Row,
  still,
  type Tx,
} from "./rows.ts";

/** Undoes all that its transaction did. The row still waits then, and is read again. */
class Undone extends Error {}
/** The reason a post is hidden for. The others are a picture's. */
const forPost = (reason: Reason): PostReason =>
  reason === "sexual" || reason === "violence" || reason === "other_game" ? "other" : reason;
/**
 * Asks staff about a held post that isn't fine, unless one of them let it stay as it is. With `mayHide` one that is clearly bad is hidden
 * until they say. One they let stay before it was saved again only gets the card, as it can be the same words. A private message that
 * stays up gets no card at all: nobody on staff reads one that is neither hidden nor reported. Nor does what is in a game, as they see
 * our AI's word beside it (`saidOfFiles`).
 */
export async function askStaff(
  tx: Tx,
  about: About,
  changedAt: Date,
  word: Word,
  { said, aiCallId }: Pick<Kept, "said" | "aiCallId">,
  now: Date,
  mayHide = false,
) {
  const { kind, thingId } = about,
    stayed = "reason" in word ? await letStay(tx, about, changedAt) : null;
  if (!("reason" in word) || stayed === "now" || kind === "fan_clip" || isFile(kind)) return;
  const card = { aiCallId, reason: word.reason, wouldHide: word.say === "bad", said, at: now },
    by = mayHide && card.wouldHide && !stayed ? aiCallId : null;
  if (kind === "message" && !by) return;
  await tx.aiFlag.createMany({ skipDuplicates: true, data: { ...about, ...card } });
  if (!by) return;
  const reason = forPost(word.reason);
  const took = isLabel(kind)
    ? await takeOff(tx, kind, thingId, by, now)
    : (
          isPicture(kind)
            ? await takeDownPicture(tx, thingId, { state: "held", aiCallId: by })
            : await hidePost(tx, kind, thingId, changedAt, reason, now)
        )
      ? { kept: null }
      : null;
  if (!took) return;
  // One that was open already is about this now.
  await tx.aiFlag.updateMany({ where: { kind, thingId, decidedAt: null }, data: { ...card, hid: true, ...took } });
  await holdHidden(tx, about, isPicture(kind) ? word.reason : reason, by, now);
}
/**
 * Asks staff about a person who may want to hurt themselves (section 20). It changes nothing about the post. The card is of a kind of its
 * own, so what else is asked about the post stands beside it, and an edit or a deletion leaves it open. The same thing that says the same
 * again asks nobody twice.
 */
async function askCare(db: Tx, { kind, thingId, personId }: About, { print, kept }: Answered, now: Date) {
  const card = { kind: "care", thingId: `${kind}/${thingId}`, said: print };
  if (!(await db.aiFlag.count({ where: card })))
    await db.aiFlag.createMany({
      skipDuplicates: true,
      data: { ...card, personId, aiCallId: kept.aiCallId, reason: "self_harm", wouldHide: false, at: now },
    });
}
/**
 * Does what an answer asks for. Possible harm to a child goes to the Owner. What isn't fine gets a card for staff and stays up. What is
 * clearly bad is hidden until they look, while the switch for that is on and its writer isn't leaving. It does so once every lock is
 * held, and only when the post is as it was read: new words, a deletion or a person who let it stay always win. The first switch stops
 * new questions, new cards and that hide, and never what goes to the Owner. A private message needs its own switch as well. A writer who may need help gets a card whatever the rest of the
 * answer is, and also when the Owner alone may read the post.
 */
export async function finish(
  row: Row,
  { files, looker, peopleLook }: Pick<AppRoot, "files" | "looker"> & { peopleLook?: boolean },
  answer: Answered,
  now: Date,
): Promise<void> {
  const { kind, thingId, personId } = row,
    { changedAt, wrote, plain, word, kept } = answer,
    needsHelp = mayNeedHelp(kind, kept.scores);
  if (word.say === "owner") {
    // Nothing about this card may keep possible harm to a child from the Owner.
    try {
      if (needsHelp && (await looksOn(looker)).care) await askCare(prisma(), row, answer, now);
    } catch {
      captureException(new Error("Someone who may need help has no card yet"));
    }
    return handOn(row, heldOf(answer), files, now, answer.sent);
  }
  if (kind === "fan_clip" && isOld(row, now)) return failFan(row, now);
  try {
    await prisma().$transaction(async tx => {
      if (kind === "fan_clip") {
        const post = await holdPost(tx, kind, thingId);
        const { count } = await tx.aiLook.updateMany({
          where: still(row),
          data: { ...kept, state: "done", doneAt: now, leaseUntil: null },
        });
        if (!count || !(await looksOn(looker, tx)).looks) throw new Undone();
        if (
          !post ||
          post.user.id !== personId ||
          post.changedAt.getTime() !== changedAt.getTime() ||
          post.wrote !== wrote
        )
          return;
        if (!post.fan) throw new Undone();
        const [postId, round] = thingId.split(".") as [string, string];
        const where = { id: postId, state: "waiting" as const, clip: { round: Number(round) } };
        if (word.say === "fine") {
          await tx.creatorPost.update({ where, data: { state: "shown", shownAt: now } });
          await tellCreator(tx, personId, { kind: "shown", postId, gameId: post.fan.gameId }, now);
        } else if (word.say === "unsure" && peopleLook) {
          await tx.aiFlag.create({
            data: { kind, thingId, personId, at: now, aiCallId: kept.aiCallId, reason: "unsure", wouldHide: false },
          });
        } else {
          const why = word.say === "bad" ? word.reason : "unsure";
          await tx.creatorPost.update({ where, data: { state: "sent_back", why } });
          await tellCreator(tx, personId, { kind: "sent_back", postId, gameId: post.fan.gameId, why }, now);
        }
        return;
      }
      const stays = (await holdWriter(tx, personId)).length > 0,
        post = await holdPost(tx, kind, thingId);
      const { count } = await tx.aiLook.updateMany({
        where: still(row),
        data: { ...kept, state: "done", doneAt: now, leaseUntil: null },
      });
      const { looks, messages, hide, care } = await looksOn(looker, tx);
      if (!count || !(kind === "message" ? messages : looks)) throw new Undone();
      const same = post?.changedAt.getTime() === changedAt.getTime() && post.wrote === wrote;
      if (same && care && needsHelp) await askCare(tx, row, answer, now);
      if (same && !post.hiddenAt)
        await askStaff(tx, { kind, thingId, personId }, changedAt, word, { ...kept, said: plain }, now, hide && stays);
    });
  } catch (problem) {
    if (!(problem instanceof Undone)) throw problem;
  }
}

/** A late answer may still report harm. A normal answer can no longer take this round out of failed. */
export async function failFan(row: Pick<Row, "thingId" | "round"> & Partial<Pick<Row, "tries">>, now: Date) {
  const { thingId, round } = row,
    [id, upload] = thingId.split(".") as [string, string];
  await prisma().$transaction(async tx => {
    await holdFan(tx, thingId);
    const { count } = await tx.aiLook.updateMany({
      where: {
        kind: "fan_clip",
        thingId,
        round,
        state: "waiting",
        ...(row.tries !== undefined && { tries: row.tries }),
      },
      data: { state: "gave_up", doneAt: now, leaseUntil: null },
    });
    if (!count) return;
    const post = await tx.creatorPost.findFirst({
      where: { id, state: "waiting", clip: { round: Number(upload) } },
      select: { creatorUserId: true, gameId: true },
    });
    if (!post) return;
    await tx.fanClip.update({ where: { postId: id }, data: { failed: "ours" } });
    await tx.creatorPost.update({ where: { id }, data: { state: "failed" } });
    await tellCreator(tx, post.creatorUserId, { kind: "failed", postId: id, gameId: post.gameId, why: "ours" }, now);
  });
}

/**
 * Ends a look that came to nothing: it was tried for a day, our call was wrong, or a picture can't be cleaned or is one more than a day's.
 * Words only close, and so does what is in a game, which a person sees anyway. The free checker can't see harm to a child in a picture, so one that is still up goes to staff and never stays unseen.
 */
export async function giveUp(row: Row, looker: Looker, now: Date): Promise<unknown> {
  const { kind, thingId, personId } = row;
  if (kind === "fan_clip") return failFan(row, now);
  if (!isPicture(kind)) return close(row, "gave_up", now);
  try {
    await prisma().$transaction(async tx => {
      await holdWriter(tx, personId);
      const post = await holdPost(tx, kind, thingId),
        { count } = await tx.aiLook.updateMany({
          where: still(row),
          data: { state: "gave_up", doneAt: now, leaseUntil: null },
        });
      if (!count || !(await looksOn(looker, tx)).looks) throw new Undone();
      if (post && !post.hiddenAt && (await letStay(tx, row, post.changedAt)) !== "now")
        await tx.aiFlag.createMany({
          skipDuplicates: true,
          data: { kind, thingId, personId, reason: "not_looked", wouldHide: false, at: now },
        });
    });
  } catch (problem) {
    if (!(problem instanceof Undone)) throw problem;
  }
}
