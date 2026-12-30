// Handing on a post that may harm a child.
import type { FileStore } from "../../../lib/files/store.ts";
import { prisma } from "../../../lib/server/db.ts";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import type { Look } from "../../../lib/server/looker.ts";
import {
  copiesOf,
  holdPage,
  keepWords,
  lockFanClip,
  lockGameFile,
  lockTaken,
  lockWords,
  settleCases,
} from "../../childsafety/childsafety.ts";
import { lockPicture } from "../../profiles/profiles.ts";
import type { FileKind, PictureKind } from "../ports.ts";
import { copyOf, dropCopies, hideAsHarm, holdHeld, holdPost, holdWriter, remainingStills } from "./hold.ts";
import { type About, endOf, type Held, isFile, isLabel, isPicture, ruled } from "./rows.ts";

/** What the look's row says once these words have their case, or need none. It is done when no other harm is held and nothing else of the post waits. */
function rowAfter(rest: Held[], { over, fine }: { over: boolean; fine: boolean }, kept: Held["kept"], now: Date) {
  if (rest.length) return { leaseUntil: null, scores: { harm: rest } };
  return {
    leaseUntil: null,
    scores: Prisma.DbNull,
    ...((over || fine) && kept),
    ...(over && { state: "done" as const, doneAt: now }),
  };
}

/**
 * Hands possible harm to a child to the Owner. Nothing stops that: not an edit, a deletion or the end of the account since, nor how
 * long ago it was found, nor what staff said of the post, nor the switch. A post that still says the words, saved again or not, is
 * hidden first, so a store that is slow or down never leaves it up. Then the copy is made, and then the case, locked at the time of
 * that hide. The case always gets the copy, unless a case has these words of this post already. What else the post says by now stays
 * up and waits for a look of its own. When a person locked these words too, the case is the one that their line names. A picture has no
 * words, nor has what is in a game: its case takes the file itself (`lockSeen`), or what was `sent` of it.
 */
export async function handOn(
  { kind, thingId, personId }: About,
  held: Held,
  files: FileStore,
  now: Date,
  sent: Look["pictures"] = [],
): Promise<void> {
  if (kind === "fan_clip" || isPicture(kind) || isFile(kind))
    return lockSeen({ kind, thingId, personId }, held, files, now, sent);
  const about = { kind, thingId },
    subject = { kind, id: thingId },
    lockedKey = copyOf(about, held);
  /** Hides the post, and once there is a copy opens the case. Answers whether it did, or null when another run handed the words on meanwhile. */
  const step = (copied: boolean) =>
    prisma().$transaction(async tx => {
      await holdWriter(tx, personId);
      await holdPage(tx, personId);
      const post = await holdPost(tx, kind, thingId),
        says = post?.wrote === held.wrote;
      const all = await holdHeld(tx, about),
        mine = all.filter(({ words }) => words === held.words),
        rest = all.filter(({ words }) => words !== held.words);
      if (!mine.length) return null;
      const cases = await copiesOf(subject, endOf(held.words), tx),
        fine = says && ruled(cases) === "fine",
        hides = !!post && says && !fine && kind !== "handle" && (isLabel(kind) ? !post.lockedAt : !post.hiddenAt);
      const hidAt = hides ? now.toISOString() : mine.find(one => one.hidAt)?.hidAt,
        pressed = mine.find(one => one.caseId);
      if (hides) await hideAsHarm(tx, kind, thingId, post, now);
      if (!copied) {
        if (hides)
          await tx.aiLook.update({
            where: { kind_thingId: about },
            data: { scores: { harm: [...mine.map(one => ({ ...one, hidAt })), ...rest] } },
          });
        return false;
      }
      // A post that this hid always gets its case. A case whose post had changed doesn't hold it, so the same words need one that does.
      const known = fine || cases.some(({ wasUp, notHarmAt }) => !says || (wasUp && !notHarmAt)),
        opens = (!!hidAt || !known) && !cases.some(one => one.lockedKey === lockedKey);
      if (opens)
        await lockWords(
          tx,
          {
            ...subject,
            lockedKey,
            sentAt: new Date(held.changedAt),
            writerId: personId,
            aiCallId: held.kept?.aiCallId ?? null,
            wasUp: says || !!hidAt,
            place: held.place,
            by: pressed?.by ?? held.by,
            caseId: pressed?.caseId,
          },
          hidAt ? new Date(hidAt) : now,
        );
      // When the Owner said meanwhile that the words are fine, the row still waits, with its answer: staff may need a card for the rest of it.
      const over = !post || (says && (opens || !fine));
      await tx.aiLook.update({
        where: { kind_thingId: about },
        data: rowAfter(rest, { over, fine }, held.kept, now),
      });
      return opens;
    });
  if ((await step(false)) === null) return;
  // A store can be slow, so nothing is held meanwhile. Until the case points to the copy, it is only a copy.
  await keepWords(files, lockedKey, held.wrote);
  if (!(await step(true))) await dropCopies(files, [lockedKey]);
}

/** How often a file is tried whose maker takes it out and puts it back meanwhile. After that it waits for the hourly job. */
const LOCK_TRIES = 3;
/**
 * The same for a picture, or a clip or a picture in a game, through the lock that a person has for one. With one that was replaced, removed
 * or thrown away since, that does nothing. Then the Owner gets a case all the same, with the file when it is still there, else what was
 * `sent` of it, and else only who and when (`lockTaken`). So nobody makes it go unheard by taking it away in time. One that has a case
 * needs no other. Only then does the harm come off the row, so a lock that fails is tried again every hour. A clip can be big, so its file
 * moves last: nobody is served it from the lock on, and its sizes go first.
 */
async function lockSeen(
  { kind, thingId, personId: ownerId }: About & { kind: PictureKind | FileKind | "fan_clip" },
  { wrote: key, place, kept, was }: Held,
  files: FileStore,
  now: Date,
  sent: Look["pictures"],
) {
  const by = { aiCallId: kept?.aiCallId ?? null },
    clock = { epochMs: () => now.getTime() },
    room = "child_safety";
  const lock = async () =>
    kind === "fan_clip"
      ? lockFanClip(thingId, ownerId, by, now)
      : isFile(kind)
        ? lockGameFile(key, by, room, clock)
        : { result: await lockPicture({ ownerId, kind, key }, by, room, files, clock) };
  const taken = {
    kind,
    key,
    subjectId: thingId,
    uploaderId: ownerId,
    sentAt: was?.sentAt ? new Date(was.sentAt) : null,
    wasUp: was?.isUp ?? true,
    post: kind === "fan_clip" || isFile(kind) ? place : undefined,
  };
  let locked = await lock();
  for (let tries = 1; locked.result !== "done"; tries++) {
    const pictures =
      kind === "fan_clip" && !sent.length ? await remainingStills(files, key) : sent.map(({ bytes }) => bytes);
    if ((await lockTaken(taken, by, pictures, files, clock)) !== "back") break;
    if (tries === LOCK_TRIES) throw new Error("A file that could harm a child comes and goes, and isn't locked yet");
    locked = await lock();
  }
  await prisma().aiLook.updateMany({
    where: { kind, thingId },
    data: { scores: Prisma.DbNull, ...kept, state: "done", doneAt: now, leaseUntil: null },
  });
  if ("caseId" in locked) await settleCases(files, locked.caseId);
}
