// What staff decide about a page's pictures.
import type { Clock } from "../../../lib/clock.ts";
import type { FileStore } from "../../../lib/files/store.ts";
import { prisma } from "../../../lib/server/db.ts";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { decided, type Decider } from "../../actions/actions.ts";
import {
  type AiLock,
  closeCase,
  isAi,
  lastLock,
  type LockRoom,
  MOVING,
  newId,
  openCase,
  reportCase,
  uploaderOf,
  wasTaken,
} from "../../childsafety/childsafety.ts";
import { appendRecord, closeFlag, tell } from "../../record/record.ts";
import { WAITING } from "../checks.ts";
import type { RefusalReason } from "../ports.ts";
import { endLooks, picturesUp, retire, swapPicture, type Unused, waiting } from "./pictures.ts";
import { lockAnyPage, type PictureKind } from "./rows.ts";

/** The press as its line names it, or null when it is this person's own and someone else could decide it. */
export const pressOn = (by: Decider, ownerId: string, db: Prisma.TransactionClient = prisma()) =>
  decided(db, by, { writer: ownerId, reporters: [] });

/** One person's decision, its line, its notice and the swap, in one transaction, and the files it leaves unused. */
export function decideMedia(id: string, by: Decider, reason: RefusalReason | null, clock: Clock, db = prisma()) {
  return db.$transaction(async (tx): Promise<{ result: "done" | "gone" | "own"; unused: Unused[] }> => {
    const found = await tx.mediaCheck.findUnique({ where: { id }, select: { ownerId: true } });
    if (!found) return { result: "gone", unused: [] };
    const { ownerId: userId } = found;
    // The page goes with its account, which can be deleted while this waits for the lock.
    const pageId = await lockAnyPage(tx, userId);
    if (!pageId) return { result: "gone", unused: [] };
    const press = await pressOn(by, userId, tx);
    if (!press) return { result: "own", unused: [] };
    const check = await tx.mediaCheck.findFirst({ where: { id, state: waiting } });
    if (!check) return { result: "gone", unused: [] };
    const { kind, key, aiCallId } = check;
    const at = new Date(clock.epochMs());
    await tx.mediaCheck.update({
      where: { id },
      data: { state: reason ? "refused" : "shown", why: reason, decidedAt: at, decidedById: press.actorId },
    });
    await appendRecord(tx, {
      actor: "person",
      ...press,
      at,
      action: reason ? "held.keep_out" : "held.show",
      room: "held",
      subjectKind: kind,
      subjectId: id,
      ...(aiCallId && { aiCallId }),
      ...(reason && { detail: { reason } }),
    });
    const about = kind === "link" ? "link" : "picture";
    await tell(tx, reason ? { userId, at, kind: `${about}_refused`, reason } : { userId, at, kind: `${about}_back` });
    if (kind === "link") return { result: "done", unused: [] };
    // An older one still waiting must not come after this one.
    const unused = reason
      ? [{ key }]
      : [...(await swapPicture(tx, userId, pageId, kind, key, at)), ...(await retire(tx, userId, kind, at, check.at))];
    // One that our AI hid has a card as well. That comes last, as what they say of it can end the hiding.
    await closeFlag(
      tx,
      { kind, thingId: id, changedAt: new Date(0) },
      reason ? "kept_hidden" : "put_back",
      press.actorId,
      at,
    );
    return { result: "done", unused };
  });
}

/** A person's photo or banner, by the key of the one that was seen. A newer one in its place is not what was meant. */
export type SeenPicture = { ownerId: string; kind: PictureKind; key: string };

/**
 * A picture's check, and whether it is still up or waiting. One that is neither was refused, replaced, removed or locked, and
 * its file is gone or going. The purge refuses one that is up.
 */
export async function pictureNow({ ownerId, kind, key }: SeenPicture, db: Prisma.TransactionClient = prisma()) {
  const isUp = (await picturesUp(ownerId, db))[kind] === key,
    check = await db.mediaCheck.findUnique({ where: { kind_key: { kind, key } } });
  const waits = check?.ownerId === ownerId && WAITING.some(state => state === check.state);
  return { check, isUp, isThere: (isUp || waits) && check?.state !== "refused" };
}

/**
 * Leaves a picture to its case. It comes off the page when it is up, and its file is the case's now, so what the swap leaves
 * unused is not deleted. The check goes after the swap, which keeps a row for the old picture of a page Ruken took down.
 */
async function leaveToCase(
  tx: Prisma.TransactionClient,
  { ownerId, kind, key }: SeenPicture,
  pageId: string,
  isUp: boolean,
  at: Date,
) {
  if (isUp) await swapPicture(tx, ownerId, pageId, kind, null, at);
  else await endLooks(tx, kind, [key], at);
  await tx.mediaCheck.deleteMany({ where: { kind, key } });
}

/** Whether its owner took it away while it was looked at. A person's no has their name on it. */
const isTakenAway = (check: Awaited<ReturnType<typeof pictureNow>>["check"]) =>
  check?.state === "refused" && !check.decidedById && !!check.decidedAt;

/**
 * Locks a picture that could harm a child, whether it is up or still waits. It comes off the page, and its check leaves
 * this table for the case, so no other press, late answer, job or purge can find it to change or delete, and nobody is
 * served it. Its owner isn't told when a person locks it. When our AI takes one off the page they read what they do of anything it
 * hides, which hints at nothing. A person can't lock their own unless nobody else could, and our AI has none.
 *
 * Our AI also locks one that its owner took away while it looked, as `swapPicture` kept that. Such a one never goes back.
 */
export function lockMedia(
  seen: SeenPicture,
  by: Decider | AiLock,
  room: LockRoom,
  clock: Pick<Clock, "epochMs">,
  db = prisma(),
) {
  const { ownerId, kind, key } = seen;
  return db.$transaction(async (tx): Promise<{ result: "done"; caseId: string } | { result: "gone" | "own" }> => {
    const pageId = await lockAnyPage(tx, ownerId);
    if (!pageId) return { result: "gone" };
    const press = isAi(by) ? null : await pressOn(by, ownerId, tx);
    if (!press && !isAi(by)) return { result: "own" };
    const { check, isUp, isThere } = await pictureNow(seen, tx),
      at = new Date(clock.epochMs());
    const taken = !press && isTakenAway(check);
    if (!isThere && !taken) return { result: "gone" };
    // A wrong call takes a picture off the page, and its new check can only say when it was locked, so an earlier case knows better.
    const earlier = await lastLock(key, tx);
    // One put up before there were checks has none, and nothing says when it was sent. Its id has to fit the address of a held
    // thing, for a wrong call.
    const subjectId = check?.id ?? newId(),
      aiCallId = isAi(by) ? by.aiCallId : (check?.aiCallId ?? null);
    const caseId = await openCase(tx, {
      kind,
      subjectId,
      key,
      sentAt: earlier ? earlier.sentAt : (check?.at ?? null),
      why: check?.why ?? null,
      aiCallId,
      wasUp: isUp || taken || !!earlier?.wasUp,
      uploaderId: ownerId,
      lockedAt: at,
      lockedById: press?.actorId ?? "ai",
      taken: taken ? "kept" : undefined,
    });
    await leaveToCase(tx, seen, pageId, isUp, at);
    await appendRecord(tx, {
      ...(press ? { actor: "person" as const, ...press } : { actor: "ai" as const }),
      at,
      action: "child_safety.lock",
      room,
      subjectKind: kind,
      subjectId,
      ...(aiCallId && { aiCallId }),
      detail: { case: caseId },
    });
    if (!press && isUp) await tell(tx, { userId: ownerId, kind: "post_hidden", at });
    return { result: "done", caseId };
  });
}

/**
 * Puts a picture locked by mistake back among those that wait, with its file. `kept` is one whose page went with its
 * account, or that its owner had taken away: it has nowhere to go back to, so its file stays locked until the case is cleared. `changed` is a page that isn't as
 * `pageGone` says it was shown. `already` is one whose file another case reported. `off` is a press by someone taken off staff
 * meanwhile. `startReturn` comes before it, and `again` asks for that once more.
 */
export function returnMedia(
  caseId: string,
  pageGone: boolean,
  by: Decider,
  files: FileStore,
  clock: Clock,
  db = prisma(),
) {
  return db.$transaction(async (tx): Promise<"back" | "kept" | "changed" | "gone" | "already" | "off" | "again"> => {
    const ownerId = await uploaderOf(caseId, tx);
    if (!ownerId) return "gone";
    const page = await lockAnyPage(tx, ownerId),
      pageId = (await wasTaken(caseId, tx)) ? undefined : page;
    if (!(await by.still(tx))) return "off";
    if (pageGone !== !pageId) return "changed";
    const closed = await closeCase(tx, caseId, files, by, new Date(clock.epochMs()), !!pageId);
    if (!closed) return "gone";
    if (typeof closed === "string") return closed;
    if (!pageId) return "kept";
    const { subjectId: id, kind, key, why, aiCallId, sentAt, lockedAt } = closed;
    await tx.mediaCheck.create({
      data: { id, ownerId, kind: kind as PictureKind, key, state: "held", why, aiCallId, at: sentAt ?? lockedAt },
    });
    return "back";
  }, MOVING);
}

/** Keeps the tip line's number. A picture that went back after a wrong call is taken from Held or from the page once more. */
export function reportMedia(caseId: string, number: string, by: Decider, clock: Clock, db = prisma()) {
  return db.$transaction(async (tx): Promise<"done" | "gone" | "off"> => {
    const ownerId = await uploaderOf(caseId, tx);
    if (!ownerId) return "gone";
    const pageId = await lockAnyPage(tx, ownerId);
    if (!(await by.still(tx))) return "off";
    const at = new Date(clock.epochMs()),
      found = await reportCase(tx, caseId, number, by, at);
    if (!found) return "gone";
    const seen = { ownerId, kind: found.kind as PictureKind, key: found.key };
    if (found.late && pageId) await leaveToCase(tx, seen, pageId, (await pictureNow(seen, tx)).isUp, at);
    return "done";
  }, MOVING);
}
