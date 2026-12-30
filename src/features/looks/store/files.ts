// The files that wait for a look, and clearing up after old ones.
import type { Clock } from "../../../lib/clock.ts";
import type { FileStore } from "../../../lib/files/store.ts";
import { prisma } from "../../../lib/server/db.ts";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import type { Looker } from "../../../lib/server/looker.ts";
import { isAdultOn } from "../../accounts/accounts.ts";
import { everLocked, TAKEN } from "../../childsafety/childsafety.ts";
import { clipIdOf, type ClipType, originalOf } from "../../creators/creators.ts";
import { clipsWithLook, dropClipLook, fileIdOf, isClipKey, newFiles } from "../../games/games.ts";
import { looksOn } from "../../record/record.ts";
import { wordOf, wordWithoutChild } from "../levels.ts";
import type { FileKind, Word } from "../ports.ts";
import { failFan } from "./finish.ts";
import { COPIES, dropCopies } from "./hold.ts";
import { before, FILES, HARM, HOUR, KEPT_MS, LOOKED, PICTURES, type Scores, WAITS_MS } from "./rows.ts";

/**
 * Has what adults put in their games wait for a look: each clip once it has its sizes, and each picture. It is done every hour, and not as
 * they are saved: our AI's word on one is advice, for whoever checks the game. Each is asked about once, as nobody can change one, and never
 * after the Owner had it, while its answer is kept.
 */
export async function wantFiles(looker: Pick<Looker, "name">, clock: Clock): Promise<void> {
  const db = prisma(),
    now = new Date(clock.epochMs());
  if (looker.name === "off" || !(await looksOn(looker)).looks) return;
  const data = (await newFiles(before(now, WAITS_MS))).flatMap(({ key, maker, ready }) =>
    !ready || !isAdultOn(maker.adultOn, clock)
      ? []
      : [
          {
            kind: isClipKey(key) ? "clip" : "game_picture",
            thingId: fileIdOf(key),
            personId: maker.id,
            state: "waiting",
            dueAt: now,
            at: now,
          },
        ],
  );
  const cased = await db.childSafetyCase.findMany({
    where: { subjectId: { in: data.map(({ thingId }) => thingId) } },
    select: { subjectId: true },
  });
  await db.aiLook.createMany({
    skipDuplicates: true,
    data: data.filter(({ thingId }) => !cased.some(({ subjectId }) => subjectId === thingId)),
  });
}
/** After commit only. A replacement has a different folder. Leave an original needed to settle a lock in place. */
export async function cleanFan(files: FileStore, thingId: string, now: Date) {
  const db = prisma(),
    row = await db.aiLook.findUnique({
      where: { kind_thingId: { kind: "fan_clip", thingId } },
      select: { state: true, doneAt: true },
    });
  if (!row || row.state === "waiting") return;
  if (
    await db.childSafetyCase.count({
      where: { kind: "fan_clip", subjectId: thingId, notHarmAt: null, OR: [{ reportedAt: null }, { settledAt: null }] },
    })
  )
    return;
  const [id, number] = thingId.split(".") as [string, string],
    round = Number(number);
  const post = await db.creatorPost.findUnique({
    where: { id },
    select: { state: true, clip: { select: { round: true, type: true, encodedAt: true } } },
  });
  if (post?.clip?.round === round && (post.state === "locked" || !post.clip.encodedAt)) return;
  if (post?.clip?.round === round && post.state === "failed" && row.doneAt && row.doneAt > before(now, HOUR)) return;
  if (
    post?.clip?.round === round &&
    (post.state === "shown" || post.state === "sent_back" || (post.state === "waiting" && row.state === "done"))
  )
    await files.delete(originalOf(id, round, post.clip.type as ClipType));
  await dropClipLook(files, originalOf(id, round, "video/mp4"));
}

/** Deletes the stills and the sound of each clip whose look is over. A new one with no row yet keeps them for a day. */
async function dropClips(files: FileStore, now: Date) {
  // A crash after the database commit, or an expired look, can leave the private files behind.
  const fans = new Set<string>();
  for (const key of await files.list("fan/")) {
    const match = /^fan\/([^/]+)\/([1-9]\d*)\/mp4\/original\/look\//.exec(key);
    if (match) fans.add(clipIdOf(match[1]!, Number(match[2])));
  }
  for (const id of fans) await cleanFan(files, id, now);
  const clips = await clipsWithLook(files);
  if (!clips.length) return;
  const rows = await prisma().aiLook.findMany({
    where: { kind: "clip", thingId: { in: clips.map(fileIdOf) } },
    select: { thingId: true, state: true },
  });
  const fresh = (await newFiles(before(now, WAITS_MS))).map(({ key }) => fileIdOf(key));
  for (const clip of clips) {
    const id = fileIdOf(clip),
      row = rows.find(({ thingId }) => thingId === id);
    if (row ? row.state !== "waiting" : !fresh.includes(id)) await dropClipLook(files, clip);
  }
}
/**
 * What our AI says of these clips and pictures in a game, by their keys. Null is one it was asked about with no answer, and one it wasn't
 * asked about isn't there. The free checker can't see harm to a child in a picture, so when it finds nothing that is no answer either.
 */
export async function saidOfFiles(keys: string[]): Promise<Map<string, Word | null>> {
  const db = prisma(),
    rows = await db.aiLook.findMany({
      where: { kind: { in: [...FILES] }, thingId: { in: keys.map(fileIdOf) } },
      select: { kind: true, thingId: true, scores: true },
    });
  const said = new Map<string, Word | null>();
  for (const key of keys) {
    const row = rows.find(({ thingId }) => thingId === fileIdOf(key));
    if (!row) continue;
    const kind = row.kind as FileKind,
      scores = row.scores as unknown as Scores | null,
      got = scores && !("harm" in scores) ? scores : null;
    // One with `harm` waits for its lock. One that is back in its game after a lock isn't harm: the Owner said so.
    const word: Word | null = scores && !got ? { say: "owner" } : got && wordOf(kind, "", got),
      back = word?.say === "owner" && (await everLocked(row.thingId, db));
    said.set(
      key,
      got && back ? wordWithoutChild(kind, "", got) : got?.got === "flags" && word?.say === "fine" ? null : word,
    );
  }
  return said;
}

/**
 * Closes what waited too long. Nobody looked at it. One that may hold an answer stays: a run finishes it, or closes it when that
 * answer was about other words. A picture stays too, and a run gives it to staff (`giveUp`). While the looks are off no run does, so
 * those close after 90 days. One that holds possible harm to a child never closes here. `wakeLooks` takes the rows in the same order.
 */
export async function closeOld(now: Date) {
  // A lease, or a saved answer not yet acted on, cannot keep a clip waiting beyond its day.
  const late = await prisma().$queryRaw<{ thingId: string; round: number }[]>(Prisma.sql`
    SELECT "thingId", "round" FROM "AiLook" WHERE "kind" = 'fan_clip' AND "state" = 'waiting'
      AND "at" <= ${before(now, WAITS_MS)}::timestamptz AND NOT (${HARM})`);
  for (const row of late) await failFan(row, now);
  return prisma().$executeRaw(Prisma.sql`
  WITH old AS (
    SELECT "kind", "thingId" FROM "AiLook"
    WHERE "state" = 'waiting' AND "kind" <> 'fan_clip' AND "kind" = ANY(${LOOKED}::text[]) AND ("leaseUntil" IS NULL OR "leaseUntil" <= ${now}::timestamptz) AND NOT (${HARM})
      AND ("said" IS NULL AND "kind" <> ALL(${PICTURES}::text[]) AND "at" <= ${before(now, WAITS_MS)}::timestamptz OR "at" <= ${before(now, KEPT_MS)}::timestamptz)
    ORDER BY "kind", "thingId" FOR UPDATE)
  UPDATE "AiLook" look SET "state" = 'gave_up', "doneAt" = ${now}::timestamptz, "leaseUntil" = NULL
  FROM old WHERE look."kind" = old."kind" AND look."thingId" = old."thingId"`);
}

/**
 * Deletes what is past its 90 days, closes the cards of posts that are gone, and takes away the copies that a look left behind. An
 * answer stays while the Owner's case about its post is open: "not harm" gives staff a card for the rest of it. So does the card of a
 * locked name or line, which has the words to put back, and one that somebody waits for a second look at. Once the card of any other
 * hidden one goes, what stands in for it is all there is. A clip's stills and sound go as soon as its look is over.
 */
export async function tidy(files: FileStore, now: Date) {
  const old = before(now, KEPT_MS);
  await prisma().$executeRaw`
    DELETE FROM "AiLook" look WHERE "doneAt" < ${old}::timestamptz AND NOT EXISTS (
      SELECT 1 FROM "ChildSafetyCase" locked WHERE (locked."kind" = 'words' OR locked."kind" = 'fan_clip' AND look."kind" = 'fan_clip') AND locked."subjectId" = look."thingId" AND locked."notHarmAt" IS NULL AND locked."reportedAt" IS NULL)`;
  await prisma().$executeRaw`
    DELETE FROM "AiFlag" flag WHERE "decidedAt" < ${old}::timestamptz AND "decision" <> 'locked' AND NOT EXISTS (
      SELECT 1 FROM "Appeal" ask WHERE ask."decidedAt" IS NULL AND ask."subjectKind" = flag."kind" AND ask."subjectId" = flag."id")`;
  await prisma().$executeRaw`
    UPDATE "AiFlag" flag SET "decision" = 'changed', "decidedAt" = ${now}::timestamptz WHERE "decidedAt" IS NULL AND (
      "kind" = 'review' AND NOT EXISTS (SELECT 1 FROM "PlayerReview" post WHERE post."id" = flag."thingId")
      OR "kind" = 'answer' AND NOT EXISTS (SELECT 1 FROM "ReviewAnswer" post WHERE post."reviewId" = flag."thingId")
      OR "kind" = 'talk' AND NOT EXISTS (SELECT 1 FROM "Talk" post WHERE post."id" = flag."thingId")
      OR "kind" = 'reply' AND NOT EXISTS (SELECT 1 FROM "TalkReply" post WHERE post."id" = flag."thingId")
      OR "kind" = 'message' AND NOT EXISTS (SELECT 1 FROM "HelpMessage" post WHERE post."id" = flag."thingId"))`;
  const copies = [...(await files.list(COPIES)), ...(await files.list(TAKEN))];
  const cased = new Set(
    (
      await prisma().childSafetyCase.findMany({ where: { lockedKey: { in: copies } }, select: { lockedKey: true } })
    ).map(({ lockedKey }) => lockedKey),
  );
  await dropCopies(
    files,
    copies.filter(key => !cased.has(key)),
  );
  await dropClips(files, now);
}
