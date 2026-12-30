// What a case of harm to a child keeps of a post, and giving its words back.
import { type Clock, systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import type { AppRoot } from "../../../lib/server/root.ts";
import { decided, type Decider, type Whose } from "../../actions/actions.ts";
import {
  closeWords,
  copiesOf,
  holdPage,
  lockedPost,
  newId,
  reportCase,
  reportedToo,
  wordsLocked,
} from "../../childsafety/childsafety.ts";
import { undoHiddenMessage, whoseMessage } from "../../gethelp/gethelp.ts";
import { recheckLink, setLabel } from "../../profiles/profiles.ts";
import { appendRecord, blot, endLock, tell, wasShown } from "../../record/record.ts";
import { undoHidden, whoseReviews } from "../../reviews/reviews.ts";
import { undoHiddenPost, whosePosts } from "../../talks/talks.ts";
import { type Said, wordWithoutChild } from "../levels.ts";
import type { Back } from "../ports.ts";
import { lookAt } from "../questions.ts";
import { askStaff } from "./finish.ts";
import { hideAsHarm, holdHarm, holdHeld, holdPost, holdWriter } from "./hold.ts";
import { isReview, ownerOf, type Post, postOf, talkOf, wordsOf } from "./posts.ts";
import { type About, allOf, endOf, type Held, isLabel, isPost, printWith, type Tx, type Worded } from "./rows.ts";

type Locked = NonNullable<Awaited<ReturnType<typeof lockedPost>>>;
/** What the copy of a case ends with. Another case with the same ending is about the same words. */
const sameWords = ({ lockedKey }: Locked) => "-" + lockedKey.split("-").at(-1);
/** Whether a post says by now just what this case has a copy of. */
const saysIt = (post: Post, { lockedKey }: Locked, looks: AppRoot["looks"]) =>
  lockedKey.endsWith(endOf(printWith(looks)(post.wrote)));
/**
 * What "not harm" does to a post now. It comes back only from the very hide that locked it, and never when staff took it down too or
 * another case about it was reported. One that is up stays as it is: it says something else than what was locked, or the same again.
 */
async function backOf(
  caseId: string,
  about: Locked,
  post: Post | null,
  looks: AppRoot["looks"],
  db: Tx,
): Promise<Back> {
  if (!post) return "kept";
  if (!post.hiddenAt) return saysIt(post, about, looks) ? "stays" : "edited";
  const own = !post.hiddenById && post.hiddenAt.getTime() === about.lockedAt.getTime();
  return own && !(await reportedToo(caseId, about, sameWords(about), db)) ? "up" : "down";
}
/** The post that a case about words is about, and what "not harm" would do to it. Null for a case about a picture. */
export async function wordsCase(
  caseId: string,
  { looks }: Pick<AppRoot, "looks">,
): Promise<{ kind: Worded; back: Back } | null> {
  const db = prisma(),
    about = await lockedPost(caseId, db);
  if (!about) return null;
  const kind = about.kind as Worded;
  return { kind, back: await backOf(caseId, about, await postOf(db, kind, about.id), looks, db) };
}
/** Holds the post of a case, once its writer's account is, and answers it as it is then. */
async function holdCase(tx: Tx, caseId: string) {
  const about = await lockedPost(caseId, tx);
  if (!about) return null;
  const kind = about.kind as Worded;
  await holdWriter(tx, about.writerId);
  return { ...about, kind, post: await holdPost(tx, kind, about.id) };
}

/**
 * Keeps the Owner's answer that a post isn't harm. It shows again as it was, with no page needed, unless staff took it down too, and
 * its writer is told. Nothing in it changes. What else our AI said of it then gets the card it would have had, and with no answer left
 * it waits for a look again. `gone` says whether they were shown that the post is deleted: when that has changed, so does nothing here.
 * `unseen`: they never opened the words of this case, so they can't know. The other answers are those of `returnMedia`.
 */
export const returnWords = (
  caseId: string,
  gone: boolean,
  by: Decider,
  { looks }: Pick<AppRoot, "looks">,
  clock: Clock = systemClock,
) =>
  prisma().$transaction(async (tx): Promise<Back | "changed" | "gone" | "off" | "unseen"> => {
    const about = await holdCase(tx, caseId),
      now = new Date(clock.epochMs());
    if (!about) return "gone";
    const { kind, id, post, writerId, aiCallId } = about,
      back = await backOf(caseId, about, post, looks, tx);
    if (!(await by.still(tx))) return "off";
    if (gone !== !post) return "changed";
    if (!(await wasShown(tx, caseId, by.actorId))) return "unseen";
    if (!(await closeWords(tx, caseId, by, now, back === "up"))) return "gone";
    // Staff may decide on a name, a line or a link again once its own lock is over, unless its words were reported in another case.
    if (
      post?.lockedAt?.getTime() === about.lockedAt.getTime() &&
      !(await reportedToo(caseId, about, sameWords(about), tx))
    )
      await endLock(tx, { kind, thingId: id });
    if (!post || back !== "up") return back;
    if (kind === "name" || kind === "line") await setLabel(tx, id, kind, post.wrote);
    else if (kind === "link") await recheckLink(tx, { id, ownerId: writerId }, { state: "shown", at: now });
    else if (kind === "message") await undoHiddenMessage(tx, id);
    else if (isReview(kind)) await undoHidden(tx, kind, id);
    else if (kind !== "handle") await undoHiddenPost(tx, talkOf(kind, id));
    await tell(tx, { userId: writerId, kind: "post_back", at: now });
    // A link can get another title while it is hidden, and nothing has looked at that one.
    const look =
      aiCallId === null || !saysIt(post, about, looks)
        ? null
        : await tx.aiLook.findFirst({
            where: { kind, thingId: id, aiCallId, state: "done" },
            select: { scores: true },
          });
    // Whether its writer needs help can have been asked too. The card goes by the words alone, so what staff say of it holds with that off.
    if (look?.scores)
      await askStaff(
        tx,
        { kind, thingId: id, personId: writerId },
        post.changedAt,
        wordWithoutChild(kind, blot(post.wrote, now), look.scores as unknown as Said),
        { said: printWith(looks)(allOf(lookAt(wordsOf(kind, post, clock), now))), aiCallId },
        now,
      );
    else
      await tx.aiLook.updateMany({
        where: { kind, thingId: id, state: { not: "waiting" } },
        data: {
          state: "waiting",
          round: { increment: 1 },
          tries: 0,
          dueAt: now,
          at: now,
          leaseUntil: null,
          doneAt: null,
          said: null,
          scores: Prisma.DbNull,
          aiCallId: null,
        },
      });
    return back;
  });

/**
 * Keeps the number of a report the Owner made. It hides the post when that says the reported words by now, and after a wrong call
 * whatever it says, unless the case never held it. A name or a line only ever goes by its words, as a new one ends the hide. A link goes
 * as a post does, since its title can change with the harm still in its address. When no case holds the post with those words they are
 * held for one, which `handOn` makes: a case keeps the one copy it was made with. `more` is what is to be handed on.
 */
export const keepReport = (
  caseId: string,
  number: string,
  by: Decider,
  { looks }: Pick<AppRoot, "looks">,
  clock: Clock,
) =>
  prisma().$transaction(
    async (tx): Promise<{ result: "done" | "gone" | "off"; more?: { about: About; held: Held } }> => {
      const about = await holdCase(tx, caseId),
        now = new Date(clock.epochMs());
      if (!about) return { result: "gone" };
      if (!(await by.still(tx))) return { result: "off" };
      const found = await reportCase(tx, caseId, number, by, now),
        { kind, id, writerId, post } = about;
      if (!found) return { result: "gone" };
      if (!post || (!(found.late && found.wasUp && (isPost(kind) || kind === "link")) && !saysIt(post, about, looks)))
        return { result: "done" };
      await hideAsHarm(tx, kind, id, post, now);
      const words = printWith(looks)(post.wrote);
      if (!post.wrote || (await copiesOf(about, endOf(words), tx)).some(({ wasUp }) => wasUp))
        return { result: "done" };
      const more = {
        about: { kind, thingId: id, personId: writerId },
        held: {
          words,
          wrote: post.wrote,
          changedAt: post.changedAt.toISOString(),
          place: post.place,
          kept: null,
          by: by.actorId,
        },
      };
      await holdHarm(tx, more.about, more.held, now);
      return { result: "done", more };
    },
  );

/** A post, a private message, a name, a line or a link that somebody on staff read. `version` is when its words last changed. */
export type SeenPost = { kind: Exclude<Worded, "handle">; thingId: string; version: string };
/** Everyone a post is about, or undefined when it is gone. */
async function whoseOf(tx: Tx, kind: Worded, id: string): Promise<Whose | undefined> {
  if (kind === "message") return whoseMessage(id, tx);
  if (!isLabel(kind))
    return (isReview(kind) ? await whoseReviews([{ kind, id }], tx) : await whosePosts([{ kind, id }], tx)).get(
      kind + " " + id,
    );
  const writer = await ownerOf(tx, kind, id);
  return writer === undefined ? undefined : { writer, reporters: [] };
}

/**
 * Keeps a person's lock of a post that could harm a child. In one commit it is hidden, if it wasn't, its words wait on its row for the
 * Owner, and the record has the press, with the case that `handOn` makes of `more`. It never waits for our AI, or for the switch. Its
 * reports and its card stay as they are, for whoever decides on it once the Owner says that it isn't harm.
 *
 * `own` is a post that somebody else decides on, or someone taken off staff meanwhile. `changed` is one that says something else than
 * what they read, and `gone` one that was deleted or that the Owner has already. A lock that has no case yet is only handed on again.
 * Whoever made the case that is open about these words hears `done` again: their first answer may have been lost, and they still have to
 * tell the Owner.
 */
export const keepLock = (
  { kind, thingId, version }: SeenPost,
  by: Decider,
  room: "held" | "reports",
  { looks }: Pick<AppRoot, "looks">,
  clock: Clock,
) =>
  prisma().$transaction(
    async (tx): Promise<{ result: "done" | "gone" | "changed" | "own"; more?: { about: About; held: Held } }> => {
      const writer = (await whoseOf(tx, kind, thingId))?.writer;
      if (writer === undefined) return { result: "gone" };
      await holdWriter(tx, writer);
      await holdPage(tx, writer);
      const post = await holdPost(tx, kind, thingId),
        whose = await whoseOf(tx, kind, thingId),
        now = new Date(clock.epochMs());
      if (!post || !whose) return { result: "gone" };
      // Staff see a private message once somebody reports it or our AI flags it, so nobody can lock another by its id.
      if (
        kind === "message" &&
        !whose.reporters.length &&
        !(await tx.aiFlag.count({
          where: {
            OR: [
              { kind, thingId },
              { kind: "care", thingId: "message/" + thingId },
            ],
          },
        }))
      )
        return { result: "gone" };
      const press = await decided(tx, by, whose);
      if (!press) return { result: "own" };
      if (post.changedAt.toISOString() !== version) return { result: "changed" };
      if (!post.wrote.trim()) return { result: "gone" };
      const about = { kind, thingId, personId: writer },
        words = printWith(looks)(post.wrote);
      const waits = (await holdHeld(tx, about)).find(one => one.caseId && one.words === words);
      if (waits) return { result: "done", more: { about, held: waits } };
      if (isLabel(kind) ? post.lockedAt : await wordsLocked({ kind, id: thingId }, tx))
        return {
          result: (await copiesOf({ kind, id: thingId }, endOf(words), tx)).some(
            ({ lockedById, reportedAt, notHarmAt }) => lockedById === press.actorId && !reportedAt && !notHarmAt,
          )
            ? "done"
            : "gone",
        };
      await hideAsHarm(tx, kind, thingId, post, now);
      const caseId = newId();
      const held = {
        words,
        wrote: post.wrote,
        changedAt: version,
        place: post.place,
        kept: null,
        hidAt: now.toISOString(),
        by: press.actorId,
        caseId,
      };
      await holdHarm(tx, about, held, now);
      await appendRecord(tx, {
        actor: "person",
        ...press,
        at: now,
        action: "child_safety.lock",
        room,
        subjectKind: kind,
        subjectId: thingId,
        detail: { case: caseId },
      });
      return { result: "done", more: { about, held } };
    },
  );
