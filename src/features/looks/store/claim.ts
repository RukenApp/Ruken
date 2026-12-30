// Picking the next look, reading what may be sent of it, and when one waits.
import type { Clock } from "../../../lib/clock.ts";
import { servedTypeFor } from "../../../lib/files/content-types.ts";
import { cleanPicture } from "../../../lib/files/picture.ts";
import type { FileStore } from "../../../lib/files/store.ts";
import { prisma } from "../../../lib/server/db.ts";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import type { Sound } from "../../../lib/server/looker.ts";
import { createRateLimiter } from "../../../lib/server/rate-limit.ts";
import type { AppRoot } from "../../../lib/server/root.ts";
import { isAdultOn, isOldEnough } from "../../accounts/accounts.ts";
import { copiesOf, type PostFacts, postsNotHeld } from "../../childsafety/childsafety.ts";
import { clipLook } from "../../games/games.ts";
import { chicagoDay, lastDone, newestCall, restLooks } from "../../record/record.ts";
import type { Said } from "../levels.ts";
import type { Thing } from "../questions.ts";
import { holdHarm, holdWriter } from "./hold.ts";
import { aboutGame, mayGo, postOf, wordsOf } from "./posts.ts";
import {
  type About,
  after,
  type Answered,
  before,
  DAY,
  endOf,
  HARM,
  type Held,
  heldOf,
  HOUR,
  isFile,
  isLabel,
  isPicture,
  type Kept,
  LASTS_MS,
  LOOKED,
  type Looked,
  PICTURES,
  type Prints,
  printWith,
  type Row,
  ruled,
  still,
  type Tx,
  WAITS_MS,
  type Was,
} from "./rows.ts";

/** How many posts of one person get a paid look in a day, and how many private messages. No ordinary day comes near it, so what is past it is a flood. */
const A_DAY = { max: 200, windowMs: DAY };
/** The same for their name, their line and their address, which nobody changes that often either, for their pictures, and for what is in their games. One game can have 21 of those. */
const LABELS_A_DAY = { max: 10, windowMs: DAY },
  PICTURES_A_DAY = { max: 10, windowMs: DAY },
  FILES_A_DAY = { max: 30, windowMs: DAY };

/**
 * Takes the row that has waited longest, and never one that another run has. `lateMs` keeps to those that late. It is taken for two
 * minutes, which is longer than a look, and for twice as long each time after, so one that always goes wrong comes round less and
 * less. One that may hold an answer is never too old, nor is a picture, which goes to staff then. One that holds possible harm to a
 * child is free again for each hourly job, and `harmOnly` takes no other. A private message is taken only with `messages`, and a clip only
 * with `clips`, or for that.
 */
export async function claim(
  now: Date,
  {
    personId = null,
    lateMs = 0,
    harmOnly = false,
    messages = false,
    clips = false,
    fans = false,
    only = null,
  }: {
    personId?: string | null;
    lateMs?: number;
    harmOnly?: boolean;
    messages?: boolean;
    clips?: boolean;
    fans?: boolean;
    only?: string | null;
  } = {},
): Promise<Row | null> {
  const [row] = await prisma().$queryRaw<Row[]>(Prisma.sql`
    UPDATE "AiLook" SET "tries" = "tries" + 1,
      "leaseUntil" = ${now}::timestamptz + make_interval(mins => least((2 ^ least("tries" + 1, 10))::int, CASE WHEN ${HARM} THEN 50 ELSE 1024 END))
    WHERE ("kind", "thingId") = (
      SELECT "kind", "thingId" FROM "AiLook"
      WHERE "state" = 'waiting' AND "dueAt" <= ${before(now, lateMs)}::timestamptz AND ("at" > ${before(now, WAITS_MS)}::timestamptz OR "said" IS NOT NULL OR "kind" = ANY(${PICTURES}::text[]) OR ${HARM})
        AND (${HARM} OR NOT ${harmOnly}::boolean AND ("kind" <> 'message' OR ${messages}::boolean) AND ("kind" <> 'clip' OR ${clips}::boolean)) AND ("leaseUntil" IS NULL OR "leaseUntil" <= ${now}::timestamptz) AND "kind" = ANY(${LOOKED}::text[])
        AND ("kind" <> 'fan_clip' OR ${clips}::boolean AND (${fans}::boolean OR ${HARM}))
        AND (${only}::text IS NULL OR "kind" = 'fan_clip' AND "thingId" = ${only}::text)
        AND (${personId}::text IS NULL OR "personId" = ${personId}::text)
      ORDER BY "dueAt" LIMIT 1 FOR UPDATE SKIP LOCKED)
    RETURNING "kind", "thingId", "personId", "round", "at", "tries", "said", "scores", "aiCallId"`);
  return row ?? null;
}

/** How a person on staff lets a post stay, the second look at one that was taken down too. `held.show` is about a picture. */
const LET_STAY = ["report.post.leave_up", "report.message.leave_up", "held.put_back", "held.show", "appeal.change"];
/**
 * Whether a person on staff let this post stay: `now` when nobody saved it since, `before` when somebody did, and null when none did.
 * One saved since can say the same again, and nothing here can tell. A label can't: its card has the fingerprint of the words they let
 * stay (`saidBefore`), and one good name says nothing about the next.
 */
export async function letStay(db: Tx, { kind, thingId: id }: About, changedAt: Date): Promise<"now" | "before" | null> {
  let said: "before" | null = null;
  for (const action of LET_STAY) {
    const at = await lastDone(db, action, { kind, id });
    if (at && at >= changedAt) return "now";
    if (at && !isLabel(kind)) said = "before";
  }
  return said;
}

/**
 * A picture as it may be sent, or null when its file is gone. It is cleaned once more, so no other copy ever goes. `unclean` is one that
 * can't be, which a person looks at instead.
 */
async function copyFor(files: FileStore, key: string) {
  const found = await files.get(key);
  if (!found) return null;
  const bytes = cleanPicture(new Uint8Array(await new Response(found.body).arrayBuffer()));
  return bytes ? { bytes, contentType: servedTypeFor(key).contentType } : "unclean";
}

/**
 * What to send about a post, or null when nothing may be: it is gone, hidden or empty, a person left it up, or its writer left or
 * is below the lowest age where they live. A link, a picture and what is in a game go only while their owner is an adult. A reply goes
 * without the talk's or the other reply's words when that is true of those, and a game's name stays out when its maker is too young. With
 * a clip or a picture of a game goes which kind of game it is, and not its name. `unclean` is a clip too, when not all of it is there.
 */
export async function read(
  row: Row,
  files: FileStore,
  clock: Clock,
  young = false,
): Promise<
  { thing: Thing; sound?: Sound | null; wrote: string; changedAt: Date; place: PostFacts; was?: Was } | "unclean" | null
> {
  const db = prisma(),
    post = await postOf(db, row.kind, row.thingId),
    adultsOnly = row.kind === "link" || isPicture(row.kind) || isFile(row.kind);
  if (row.kind === "fan_clip") {
    if (!post) return null;
    if (
      !post.fan ||
      !post.game ||
      post.user.id !== row.personId ||
      !mayGo(post, clock) ||
      (!young && !isAdultOn(post.user.adultOn, clock))
    )
      return "unclean";
    const { fan, game, changedAt, place, was, wrote } = post,
      clip = await clipLook(files, fan.key);
    if (!clip || clip.stills.length < Math.floor(fan.durationMs / 1000)) return "unclean";
    return {
      changedAt,
      place,
      was,
      wrote,
      sound: clip.sound,
      thing: {
        kind: row.kind,
        pictures: clip.stills,
        wrote: fan.caption,
        game: aboutGame(game, isOldEnough(game.maker, clock) ? game.name : ""),
      },
    };
  }
  if (
    !post ||
    !post.wrote.trim() ||
    !mayGo(post, clock) ||
    (adultsOnly && !isAdultOn(post.user.adultOn, clock)) ||
    (await letStay(db, row, post.changedAt)) === "now"
  )
    return null;
  const { wrote, changedAt, place, was } = post,
    unnamed = post.game && aboutGame(post.game, "");
  if (row.kind === "clip") {
    const clip = await clipLook(files, wrote);
    return clip
      ? {
          changedAt,
          wrote,
          place,
          was,
          sound: clip.sound,
          thing: { kind: row.kind, pictures: clip.stills, game: unnamed },
        }
      : "unclean";
  }
  if (isPicture(row.kind) || isFile(row.kind)) {
    const picture = await copyFor(files, wrote);
    return (
      picture &&
      (picture === "unclean"
        ? picture
        : { changedAt, wrote, place, was, thing: { kind: row.kind, pictures: [picture], game: unnamed } })
    );
  }
  return { changedAt, wrote, place, thing: wordsOf(row.kind, post, clock) };
}
/** The posts that could say again what the Owner has a case about, with nothing to hold them. By one writer, or by everyone. */
export const mayReturn = async (personId?: string): Promise<About[]> =>
  (await postsNotHeld(personId)).map(({ kind, id, writerId }) => ({
    kind: kind as Looked,
    thingId: id,
    personId: writerId,
  }));
/**
 * Puts on its row what a post says again while the Owner has a case about just those words, open or reported, and answers it. That is
 * possible harm to a child already, so nobody is asked, and nothing that staff said of the post changes it. Null for any other post.
 */
export async function holdReturned(
  { kind, thingId, personId }: About,
  { looks }: Pick<AppRoot, "looks">,
  now: Date,
): Promise<Held | null> {
  if (kind === "fan_clip") return null;
  const db = prisma(),
    cases = await copiesOf({ kind, id: thingId }, "", db),
    post = cases.length ? await postOf(db, kind, thingId) : null;
  if (!post || post.hiddenAt) return null;
  const { wrote, changedAt, place } = post,
    words = printWith(looks)(wrote);
  if (ruled(cases.filter(({ lockedKey }) => lockedKey.endsWith(endOf(words)))) !== "harm") return null;
  const held = { words, wrote, changedAt: changedAt.toISOString(), place, kept: null };
  await holdHarm(db, { kind, thingId, personId }, held, now);
  return held;
}
/**
 * What was said of just these words, on any post, by a call in the last 30 days. The call's own time counts, so saving the words
 * again never makes that longer. `leftUp` is when staff once let a post with just these words stay up. `notHarm` is when the Owner
 * said that they aren't harm on this very post, whatever it said in between and whatever is around them now. All else that an answer
 * says still counts then, and with none left the checker is asked again. On any other post the Owner's word only ends that answer.
 */
export async function saidBefore(
  { kind, thingId, said, scores, aiCallId }: Row,
  { print, plain, words }: Prints,
  now: Date,
): Promise<{ kept: Kept | null; notHarm: boolean; leftUp: boolean }> {
  // A prior round, a flag about words or a different creator's answer cannot clear a fan clip.
  if (kind === "fan_clip") {
    // A stop between recording the paid answer and publishing it need not pay twice for this exact submission.
    const kept =
      said === print && aiCallId && scores && "got" in scores && scores.got === "answers"
        ? { said, scores, aiCallId }
        : null;
    return { kept, notHarm: false, leftUp: false };
  }
  const db = prisma(),
    leftUp =
      (await db.aiFlag.count({ where: { said: { in: [print, plain] }, decision: { in: ["left_up", "put_back"] } } })) >
      0;
  const notHarm = ruled(await copiesOf({ kind, id: thingId }, endOf(words), db)) === "fine";
  const rows = await db.aiLook.findMany({
    where: { said: print },
    select: { kind: true, thingId: true, scores: true, aiCallId: true },
  });
  const ids = rows.flatMap(({ aiCallId }) => aiCallId ?? []);
  const wrong = notHarm
    ? []
    : await db.childSafetyCase.findMany({
        where: { aiCallId: { in: ids }, notHarmAt: { not: null } },
        select: { aiCallId: true },
      });
  const call = await newestCall(
    ids.filter(id => !wrong.some(({ aiCallId }) => aiCallId === id)),
    before(now, LASTS_MS),
  );
  const found = call && rows.find(({ aiCallId }) => aiCallId === call);
  // The fingerprint stays on the row whose look it was.
  return {
    leftUp,
    notHarm,
    kept: !found
      ? null
      : {
          said: found.kind === kind && found.thingId === thingId ? print : null,
          scores: found.scores as unknown as Said,
          aiCallId: found.aiCallId,
        },
  };
}
/** Writes an answer on its row, before it is acted on. Any but possible harm to a child is thrown away when the row changed since. */
export async function write(tx: Pick<Tx, "$executeRaw" | "aiLook">, row: Row, answer: Answered, now: Date) {
  if (answer.word.say === "owner") await holdHarm(tx, row, heldOf(answer), now);
  else await tx.aiLook.updateMany({ where: still(row), data: answer.kept });
}
/** The same for an answer that is known already. */
export const keep = (row: Row, answer: Answered, now: Date) => write(prisma(), row, answer, now);

/** Whether this person has a paid look left today. A post counts once, however often it is tried. Labels, pictures, games' files and messages are each counted by themselves. */
export async function mayPayFor({ kind, personId, tries }: Row, clock: Clock) {
  const limiter = createRateLimiter(prisma(), clock),
    [most, of] =
      kind === "fan_clip"
        ? [{ max: 10, windowMs: DAY }, "fan_clip:"]
        : isLabel(kind)
          ? [LABELS_A_DAY, "label:"]
          : isPicture(kind)
            ? [PICTURES_A_DAY, "picture:"]
            : isFile(kind)
              ? [FILES_A_DAY, "file:"]
              : [A_DAY, kind === "message" ? "message:" : ""];
  const key = `api:look:${of}${chicagoDay(new Date(clock.epochMs())).day}:${personId}`;
  return tries > 1 ? (await limiter.count(key, most)) <= most.max : (await limiter.hit(key, most)).allowed;
}

/** Gives staff one card a day about whoever posts more than that. */
export const tellOfFlood = ({ personId }: Row, now: Date) =>
  prisma().$transaction(async tx => {
    const { from } = chicagoDay(now),
      card = { kind: "person", thingId: personId };
    await holdWriter(tx, personId);
    if (!(await tx.aiFlag.count({ where: { ...card, at: { gte: from } } })))
      await tx.aiFlag.createMany({
        skipDuplicates: true,
        data: { ...card, personId, reason: "flood", wouldHide: false, at: now },
      });
  });

/**
 * Tries a look again in an hour, then in two, in four and so on, and a last time once it has waited a day. An hour after that it has
 * waited too long: `closeOld` closes it, or staff get a picture.
 */
export function later(row: Row, now: Date) {
  const next = after(now, HOUR * 2 ** (row.tries - 1)),
    last = [after(row.at, DAY), after(row.at, WAITS_MS)].find(at => at > now);
  return prisma().aiLook.updateMany({
    where: still(row),
    data: { dueAt: last && last < next ? last : next, leaseUntil: null },
  });
}

/** Stops the paid looks until a person ends that, and lets go of this one, so the free checker takes it next. */
export const rest = (row: Row, why: "money" | "key", now: Date) =>
  prisma().$transaction(async tx => {
    await restLooks(tx, why, now);
    await tx.aiLook.updateMany({ where: still(row), data: { leaseUntil: null } });
  });
