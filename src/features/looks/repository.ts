import { createHash, createHmac } from "node:crypto";
import { captureException } from "@sentry/sveltekit";
import { systemClock, type Clock } from "../../lib/clock.ts";
import { servedTypeFor } from "../../lib/files/content-types.ts";
import { cleanPicture } from "../../lib/files/picture.ts";
import type { FileStore } from "../../lib/files/store.ts";
import { prisma } from "../../lib/server/db.ts";
import { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import type { Look, Looker, Sound } from "../../lib/server/looker.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { whole } from "../../lib/whole.ts";
import { isAdultOn, isOldEnough } from "../accounts/accounts.ts";
import { decided, type Decider, type Whose } from "../actions/actions.ts";
import {
  closeWords,
  copiesOf,
  everLocked,
  holdPage,
  keepWords,
  lockedPost,
  lockFanClip,
  lockGameFile,
  lockTaken,
  lockWords,
  newId,
  postsNotHeld,
  reportCase,
  reportedToo,
  settleCases,
  TAKEN,
  wordsLocked,
  type PostFacts,
} from "../childsafety/childsafety.ts";
import { clipIdOf, originalOf, tellCreator, type ClipType } from "../creators/creators.ts";
import {
  lookFolderOf,
  clipLook,
  clipsWithLook,
  dropClipLook,
  fileById,
  fileIdOf,
  isClipKey,
  newFiles,
} from "../games/games.ts";
import { hideMessage, undoHiddenMessage, whoseMessage } from "../gethelp/gethelp.ts";
import { clearLabel, lockPicture, recheckLink, setLabel, takeDownPicture } from "../profiles/profiles.ts";
import {
  aiStops,
  appendRecord,
  blot,
  cameTo,
  chicagoDay,
  endLock,
  hiddenLabels,
  lastCalls,
  lastDone,
  lockAiLimit,
  looksOn,
  newestCall,
  otherSince,
  recordAiCall,
  restLooks,
  settle,
  tell,
  wasShown,
  type AiHold,
  type FreeAiCall,
} from "../record/record.ts";
import { hideReview, undoHidden, whoseReviews } from "../reviews/reviews.ts";
import { hideTalk, undoHiddenPost, whosePosts, type Reason as PostReason } from "../talks/talks.ts";
import { mayNeedHelp, wordOf, wordWithoutChild, type Said } from "./levels.ts";
import type { Back, FileKind, LabelKind, PictureKind, Reason, Shut, Word } from "./ports.ts";
import { lookAt, type Thing } from "./questions.ts";

// The rows that wait for a look, what may be sent of a post, and what an answer does to it (AI moderation spec, sections 2 to 5).
// Locks are taken in one order: accounts, the writer's page, the post, its `AiLook`, its flag. Money is counted in transactions of
// its own, and no file is read or written while anything is locked.

type Tx = Prisma.TransactionClient;
/** Makes fingerprints of words, with a key that only the server has. */
export const printWith =
  ({ saidKey }: AppRoot["looks"]) =>
  (words: string) =>
    createHmac("sha256", saidKey).update(words).digest("hex");
/** All that is sent, for its fingerprint. A picture and a clip's sound count by what is in them, so the same one picked again is known. */
export const allOf = (look: Look & { sound?: Uint8Array }) =>
  JSON.stringify(look, (_, value: unknown) =>
    value instanceof Uint8Array ? createHash("sha256").update(value).digest("hex") : value,
  );
/** The posts that are looked at. */
const POSTS = ["review", "answer", "talk", "reply"] as const;
export type PostKind = (typeof POSTS)[number];
export const isPost = (kind: unknown): kind is PostKind => POSTS.some(one => one === kind);
/**
 * The short words on somebody's page. A link goes by its own id, and the others by that person's. Nothing can stand in for a page's
 * address, so that one is only listed. What hides a link is its check, as when a rule of ours holds one.
 */
const LABELS = ["name", "line", "handle", "link"] as const satisfies readonly LabelKind[];
export const isLabel = (kind: unknown): kind is LabelKind => LABELS.some(one => one === kind);
/** Somebody's photo and their banner. What was written is the file's key then, which nothing sends. What hides one is its check. */
const PICTURES = ["photo", "banner"] as const satisfies readonly PictureKind[];
export const isPicture = (kind: unknown): kind is PictureKind => PICTURES.some(one => one === kind);
/** The clips and pictures in a game, by their files' ids. What was written is the file's key then too, and what takes one out is its lock alone. */
const FILES = ["clip", "game_picture"] as const satisfies readonly FileKind[];
export const isFile = (kind: unknown): kind is FileKind => FILES.some(one => one === kind);
/** What is made of words. A `message` is private: only the one it was sent to reads it, and staff do once it is hidden or reported. */
type Worded = PostKind | "message" | LabelKind;
/** What is looked at. */
export type Looked = Worded | PictureKind | FileKind | "fan_clip";
const LOOKED: Looked[] = [...POSTS, "message", ...LABELS, ...PICTURES, ...FILES, "fan_clip"];
/** What a row is for, a post, a label, a picture or a game's file, and whose it is. */
type About = { kind: Looked; thingId: string; personId: string };
/** A row that one run has for now. `round` tells whether the post was changed since. */
export type Row = About & {
  round: number;
  at: Date;
  /** How often it was taken, this time too. */
  tries: number;
  said: string | null;
  scores: Scores | null;
  aiCallId: string | null;
};
/**
 * Which words an answer is about. `print` is the fingerprint of all that was sent, and `words` that of what the member wrote alone. `plain`
 * leaves out the question about the writer, so what a person said of these words holds whether or not that is asked.
 * Harm to a child goes by `words`: it is the same harm when the same words are saved again, or when something around them changes.
 */
type Prints = { print: string; plain: string; words: string };
/** What a row keeps of an answer. `said` is the fingerprint of what was sent, or null when the same words must be looked at again. */
export type Kept = { said: string | null; scores: Said; aiCallId: string | null };
/**
 * Possible harm to a child that has no case yet: what was written, when, where, and the answer about it. `words` is its fingerprint.
 * It waits on the row of its post, words and all, until the commit that makes the case takes it off. So a store that is down, an
 * edit or a deletion never loses it. `hidAt` is when the post was hidden for it. `by` is a person, with no answer: the Owner, whose
 * report took it along, or whoever on staff locked the post. `caseId` is the case that such a lock named in the record already.
 */
type Held = {
  words: string;
  wrote: string;
  changedAt: string;
  place: PostFacts;
  kept: Kept | null;
  hidAt?: string;
  by?: string;
  caseId?: string;
  was?: Was;
};
/** When a picture or a clip came, or null when nothing says, and whether others had it when our AI looked. Its owner can take it away before it is locked. */
type Was = { sentAt: string | null; isUp: boolean };
/** What a row has: an answer, or what is still to be handed to the Owner, the first of it first. A row with that always waits. */
type Scores = Said | { harm: Held[] };
const harmOf = (scores: Scores | null | undefined): Held[] => (scores && "harm" in scores ? scores.harm : []);
/** What a row that was taken still has to hand to the Owner. */
export const heldOn = ({ scores }: Row): Held | undefined => harmOf(scores)[0];
/** Whether this post has harm that has no case yet. The Owner is to decide on it then, as with a case. */
export const waitsForCase = async (about: { kind: string; thingId: string }, db: Tx) =>
  harmOf(
    (await db.aiLook.findUnique({ where: { kind_thingId: about }, select: { scores: true } }))
      ?.scores as unknown as Scores | null,
  ).length > 0;
/** Whether a row has that. It is true or false for a row with no answer too. */
const HARM = Prisma.sql`("scores" -> 'harm') IS NOT NULL`;
/** Of these posts and private messages, those that wait for a case in that way, by their ids. */
export const waitingAmong = async (ids: string[], db: Tx) =>
  (
    await db.$queryRaw<{ thingId: string }[]>(Prisma.sql`
  SELECT "thingId" FROM "AiLook" WHERE "kind" = ANY(${[...POSTS, "message"]}::text[]) AND "thingId" = ANY(${ids}::text[]) AND ${HARM}`)
  ).map(({ thingId }) => thingId);

const HOUR = 3600_000,
  DAY = 24 * HOUR;
/** A day, and an hour for the hourly job to come round. What waited longer with no answer closes as not looked at. */
const WAITS_MS = 25 * HOUR;
/** The same words need no second look for this long after the call about them. */
const LASTS_MS = 30 * DAY;
/** How long an answer, and a flag that was decided, are kept. */
const KEPT_MS = 90 * DAY;
/** How many posts of one person get a paid look in a day, and how many private messages. No ordinary day comes near it, so what is past it is a flood. */
const A_DAY = { max: 200, windowMs: DAY };
/** The same for their name, their line and their address, which nobody changes that often either, for their pictures, and for what is in their games. One game can have 21 of those. */
const LABELS_A_DAY = { max: 10, windowMs: DAY },
  PICTURES_A_DAY = { max: 10, windowMs: DAY },
  FILES_A_DAY = { max: 30, windowMs: DAY };
/** How long whoever found possible harm to a child has to hand it on, before the hourly job may. */
const HAND_ON_MS = 2 * 60_000;
/** What a paid look and a free one are called in the AI's calls, and writing down what is said in a clip. */
export const PAID = "look",
  FREE = "look_free",
  HEARD = "look_hear";
/** The answers of a checker that is broken, or that changed, and of one that turns us away. `SILENT` say nothing about our key or our credit. */
const SILENT = ["later", "mistake"];
const FAILED = ["later", "refused", "unread", "mistake"],
  SHUT = ["key", "money"],
  IN_A_ROW = 5,
  REST_MS = 10 * 60_000;
const after = (now: Date, ms: number) => new Date(now.getTime() + ms),
  before = (now: Date, ms: number) => after(now, -ms);
/** The row as it was taken: not changed since, and not closed by another run. */
const still = ({ kind, thingId, round, tries }: Row) => ({
  kind,
  thingId,
  round,
  state: "waiting",
  ...(kind === "fan_clip" && { tries }),
});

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
/** Whether a row waited so long that nobody is asked about it any more. */
export const isOld = ({ at }: Row, now: Date) => at <= before(now, WAITS_MS);

const person = { select: { id: true, status: true, adultOn: true, countryCode: true, regionCode: true } } as const;
const game = { select: { name: true, slug: true, ageRating: true, genres: true, maker: person } } as const;
const own = { changedAt: true, hiddenAt: true, hiddenById: true, user: person } as const;
type Written = { hiddenAt: Date | null; user: Prisma.UserGetPayload<typeof person> };
type Post = Written & {
  wrote: string;
  changedAt: Date;
  hiddenById: string | null;
  place: PostFacts;
  /** A label and a picture have none. */ game?: Prisma.GameGetPayload<typeof game>;
  /** When a name, a line or a link was locked, while only the Owner may decide on it. A post is asked for that itself. */
  lockedAt?: Date;
  /** For a picture or a game's file. */
  was?: Was;
  fan?: { gameId: string; caption: string; key: string; durationMs: number };
  /** For a reply: its talk, and the reply that it is under. */
  talk?: Written & { title: string; body: string | null };
  under?: (Written & { words: string }) | null;
};

const placeOf = (
  { name, slug }: { name: string; slug: string },
  path: string,
  answers: string | null = null,
): PostFacts => ({ game: name, address: `/g/${slug}/${path}`, answers });
const inFull = ({ title, body }: { title: string; body: string | null }) => [title, body ?? ""].join("\n").trim();
/** When a label last began to wait for a look, or was changed with nothing to look at it. */
const changedOf = async (db: Tx, kind: LabelKind, thingId: string) =>
  (await db.aiLook.findUnique({ where: { kind_thingId: { kind, thingId } }, select: { at: true } }))?.at ?? new Date(0);
/** A link: its title, and its address on a line of its own. Its words stay where they are while it is hidden, so no card keeps them. */
async function linkOf(db: Tx, id: string): Promise<Post | null> {
  const link = await db.pageLink.findUnique({
    where: { id },
    select: { title: true, url: true, page: { select: { handle: true, user: person } } },
  });
  if (!whole(link, "page")) return null;
  const check = await db.mediaCheck.findFirst({
    where: { kind: "link", key: id, state: { not: "shown" } },
    select: { at: true, decidedAt: true, decidedById: true },
  });
  const lock = await db.aiFlag.findFirst({
    where: { kind: "link", thingId: id, decision: "locked" },
    orderBy: { at: "desc" },
    select: { at: true },
  });
  return {
    user: link.page.user,
    wrote: `${link.title}\n${link.url}`,
    changedAt: await changedOf(db, "link", id),
    hiddenAt: check && (check.decidedAt ?? check.at),
    hiddenById: check?.decidedById ?? null,
    lockedAt: lock?.at,
    place: { game: "", address: "/@" + link.page.handle, answers: null },
  };
}
/** Whose page a label is on, or undefined when it is a link that is gone. */
const ownerOf = async (db: Tx, kind: LabelKind, id: string) =>
  kind === "link"
    ? (await db.pageLink.findUnique({ where: { id }, select: { page: { select: { userId: true } } } }))?.page.userId
    : id;
/**
 * The same of any of the short words on a page, by that person's id or a link's own. The words of a hidden name or line are those that
 * its card keeps, not what stands in for them.
 */
export async function labelOf(db: Tx, kind: LabelKind, id: string): Promise<Post | null> {
  if (kind === "link") return linkOf(db, id);
  const page = await db.makerPage.findUnique({
    where: { userId: id },
    select: { name: true, oneLine: true, handle: true, user: person },
  });
  if (!page) return null;
  const hides = (await hiddenLabels(id, db)).filter(one => one.kind === kind),
    lock = hides.find(({ decision }) => decision === "locked");
  const hide = hides.find(one => one !== lock) ?? lock;
  return {
    user: page.user,
    wrote: hide?.kept ?? { name: page.name, line: page.oneLine, handle: page.handle }[kind],
    changedAt: await changedOf(db, kind, id),
    hiddenAt: hide?.at ?? null,
    hiddenById: hide?.decidedById ?? null,
    lockedAt: lock?.at,
    place: { game: "", address: "/@" + page.handle, answers: null },
  };
}
/**
 * A photo or a banner, by its check. Each one that is picked has a check and a key of its own, so it never changes. One that its owner took
 * away is gone, though its file can still be there (`dropTaken`).
 */
async function pictureOf(db: Tx, kind: PictureKind, id: string): Promise<Post | null> {
  const check = await db.mediaCheck.findFirst({
    where: { id, kind, NOT: { state: "refused", decidedById: null } },
    select: { key: true, state: true, at: true, decidedAt: true, decidedById: true, owner: person },
  });
  return (
    check && {
      user: check.owner,
      wrote: check.key,
      changedAt: check.at,
      hiddenAt: check.state === "shown" ? null : (check.decidedAt ?? check.at),
      hiddenById: check.decidedById,
      place: { game: "", address: "", answers: null },
      was: { sentAt: check.at.toISOString(), isUp: true },
    }
  );
}
/** A clip or a picture in a game. Nobody can change one, only put another in its place. */
async function fileOf(db: Tx, id: string): Promise<Post | null> {
  const file = await fileById(id, db),
    row = file && (await db.game.findUnique({ where: { id: file.gameId }, ...game }));
  return (
    row && {
      user: row.maker,
      game: row,
      wrote: file.key,
      changedAt: new Date(0),
      hiddenAt: null,
      hiddenById: null,
      place: { game: row.name, address: "/g/" + row.slug, answers: null },
      was: { sentAt: file.sentAt?.toISOString() ?? null, isUp: file.isUp },
    }
  );
}
/** A fan clip is immutable once sent. The next upload of the same post has a different id. */
async function fanOf(db: Tx, id: string): Promise<Post | null> {
  const postId = id.split(".")[0]!;
  const row = await db.creatorPost.findUnique({
    where: { id: postId },
    select: { state: true, sentAt: true, gameId: true, creator: person, game, clip: true },
  });
  const clip = row?.clip;
  if (!row?.sentAt || row.state !== "waiting" || !clip || clipIdOf(postId, clip.round) !== id) return null;
  const key = originalOf(postId, clip.round, clip.type as ClipType);
  return {
    user: row.creator,
    game: row.game,
    changedAt: row.sentAt,
    hiddenAt: null,
    hiddenById: null,
    wrote: key,
    ...(clip.encodedAt &&
      clip.durationMs && { fan: { key, gameId: row.gameId, caption: clip.says ?? "", durationMs: clip.durationMs } }),
    place: { game: row.game.name, address: "/c/" + postId, answers: null },
    was: { sentAt: row.sentAt.toISOString(), isUp: false },
  };
}

/** A post, a label, a picture or a game's file as it is now, with whoever wrote each part of what would be sent. */
export async function postOf(db: Tx, kind: Looked, id: string): Promise<Post | null> {
  if (kind === "fan_clip") return fanOf(db, id);
  if (isFile(kind)) return fileOf(db, id);
  if (isLabel(kind)) return labelOf(db, kind, id);
  if (isPicture(kind)) return pictureOf(db, kind, id);
  if (kind === "review") {
    const row = await db.playerReview.findUnique({ where: { id }, select: { ...own, words: true, game } });
    return row && { ...row, wrote: row.words ?? "", place: placeOf(row.game, "reviews") };
  }
  if (kind === "answer") {
    const row = await db.reviewAnswer.findUnique({
      where: { reviewId: id },
      select: { ...own, words: true, review: { select: { words: true, game } } },
    });
    return !whole(row, "review")
      ? null
      : {
          ...row,
          wrote: row.words,
          game: row.review.game,
          place: placeOf(row.review.game, "reviews", row.review.words),
        };
  }
  if (kind === "talk") {
    const row = await db.talk.findUnique({ where: { id }, select: { ...own, title: true, body: true, game } });
    return row && { ...row, wrote: inFull(row), place: placeOf(row.game, "talks/" + id) };
  }
  if (kind === "message") {
    const row = await db.helpMessage.findUnique({
      where: { id },
      select: {
        madeAt: true,
        hiddenAt: true,
        hiddenById: true,
        words: true,
        user: person,
        thread: { select: { id: true, game } },
      },
    });
    // Nothing else of the chat goes with it, and nobody can change one.
    return !whole(row, "thread")
      ? null
      : {
          ...row,
          wrote: row.words,
          changedAt: row.madeAt,
          game: row.thread.game,
          place: { game: row.thread.game.name, address: "/inbox/help/" + row.thread.id, answers: null },
        };
  }
  const row = await db.talkReply.findUnique({
    where: { id },
    select: {
      ...own,
      words: true,
      talk: { select: { id: true, title: true, body: true, hiddenAt: true, user: person, game } },
      parent: { select: { words: true, hiddenAt: true, user: person } },
    },
  });
  return !whole(row, "talk")
    ? null
    : {
        ...row,
        wrote: row.words,
        game: row.talk.game,
        under: row.parent,
        place: placeOf(row.talk.game, "talks/" + row.talk.id, row.parent?.words ?? inFull(row.talk)),
      };
}

/** Takes the writer's account before their post. One on its way out is left alone, as in `holdTold`: its purge takes the post first. */
const holdWriter = (tx: Tx, id: string) =>
  tx.$queryRaw<{ id: string }[]>`SELECT id FROM "User" WHERE id = ${id} AND status = 'active' FOR KEY SHARE`;

/** How a person on staff lets a post stay, the second look at one that was taken down too. `held.show` is about a picture. */
const LET_STAY = ["report.post.leave_up", "report.message.leave_up", "held.put_back", "held.show", "appeal.change"];
/**
 * Whether a person on staff let this post stay: `now` when nobody saved it since, `before` when somebody did, and null when none did.
 * One saved since can say the same again, and nothing here can tell. A label can't: its card has the fingerprint of the words they let
 * stay (`saidBefore`), and one good name says nothing about the next.
 */
async function letStay(db: Tx, { kind, thingId: id }: About, changedAt: Date): Promise<"now" | "before" | null> {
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

const mayGo = ({ hiddenAt, user }: Written, clock: Clock) =>
  !hiddenAt && user.status === "active" && isOldEnough(user, clock);
/** The game that something is in, as it may be sent: with this name, or with none. */
const aboutGame = ({ ageRating, genres }: NonNullable<Post["game"]>, name: string) => ({
  name,
  ages: ageRating ? ageRating.replace("age_", "") + " and up" : "",
  kinds: genres.map(genre => genre.replaceAll("_", " ")),
});
/** Somebody's words, and what goes with them (`read`). */
function wordsOf(kind: Worded, { wrote, game: made, talk, under }: Post, clock: Clock): Thing {
  // Nothing goes with a label, not even whose it is.
  if (!made) return { kind, wrote };
  const around = talk && mayGo(talk, clock) ? talk : null;
  return {
    kind,
    wrote,
    game: aboutGame(made, isOldEnough(made.maker, clock) ? made.name : ""),
    ...(talk && {
      talk: { title: around?.title ?? "", answers: (under ? mayGo(under, clock) && under.words : around?.body) || "" },
    }),
  };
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

/** How the name of a locked copy ends. It tells which words the copy is of, even when the copy is gone. */
const endOf = (words: string) => `-${words}.txt`;
type Copies = Awaited<ReturnType<typeof copiesOf>>;
/**
 * What the Owner's cases come to about just these words on one post. `harm` while one is open or reported, `fine` once the Owner said
 * of any that it isn't harm and reported none, and null with no case.
 */
const ruled = (cases: Copies): "harm" | "fine" | null =>
  !cases.length
    ? null
    : !cases.some(({ reportedAt }) => reportedAt) && cases.some(({ notHarmAt }) => notHarmAt)
      ? "fine"
      : "harm";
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

/** An answer to act on, and the words it is about. `sent` is the pictures that went with it, which no row keeps. */
export type Answered = Prints & {
  changedAt: Date;
  wrote: string;
  place: PostFacts;
  was?: Was;
  sent?: Look["pictures"];
  word: Word;
  kept: Kept;
};
const heldOf = ({ words, wrote, changedAt, place, was, kept }: Answered): Held => ({
  words,
  wrote,
  changedAt: changedAt.toISOString(),
  place,
  kept,
  was,
});
/**
 * Puts possible harm to a child on the row of its post, whatever became of the post or its row since it was read. It counts as a
 * change of the row, so whoever has it by now throws away what they are at, and the post waits for another look when it says
 * something else.
 */
const holdHarm = (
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
/** Writes an answer on its row, before it is acted on. Any but possible harm to a child is thrown away when the row changed since. */
async function write(tx: Pick<Tx, "$executeRaw" | "aiLook">, row: Row, answer: Answered, now: Date) {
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

type Paid = { at: Date; answer: string | null; personId: string | null };
/** The newest paid looks, the newest first, and whose post each was about. */
async function lastPaid(db: Tx, take: number): Promise<Paid[]> {
  const calls = await lastCalls(db, PAID, take);
  const looks = await db.aiLook.findMany({
    where: { OR: calls.map(({ subjectKind, subjectId }) => ({ kind: subjectKind ?? "", thingId: subjectId ?? "" })) },
    select: { kind: true, thingId: true, personId: true },
  });
  return calls.map(({ at, answer, subjectKind, subjectId }) => ({
    at,
    answer,
    personId: looks.find(({ kind, thingId }) => kind === subjectKind && thingId === subjectId)?.personId ?? null,
  }));
}
/** What the checker said about a post, and not that it was slow or down. */
const abouts = (calls: Paid[]) => calls.filter(({ answer }) => answer !== "later");
/** Five in a row that gave us nothing. */
const useless = (calls: Paid[]) =>
  calls.length === IN_A_ROW && calls.every(({ answer }) => answer && FAILED.includes(answer));
/** The same, when it is enough to rest. What was said about posts counts only for posts by more than one person, so nobody stops the looks alone. */
const failing = (calls: Paid[]) => useless(calls) && new Set(abouts(calls).map(({ personId }) => personId)).size !== 1;
/** Whether the paid looks rest: for 10 minutes after the last of five that failed. */
export async function isResting(now: Date) {
  const last = await lastPaid(prisma(), IN_A_ROW);
  return failing(last) && now.getTime() - last[0]!.at.getTime() < REST_MS;
}

/** How many looks since then came to nothing. One that is over can have done so too: the checker refused, or we couldn't read what it said. */
async function lookedInVain(since: Date) {
  const over = await prisma().aiLook.findMany({
    where: { doneAt: { gte: since }, state: { in: ["gave_up", "skipped", "done"] } },
    select: { state: true, aiCallId: true },
  });
  const nothing = await cameTo(
    prisma(),
    over.flatMap(({ state, aiCallId }) => (state === "done" && aiCallId ? aiCallId : [])),
    ["refused", "unread"],
  );
  return over.filter(({ state, aiCallId }) => state !== "done" || (aiCallId && nothing.has(aiCallId))).length;
}

/** The looks since this day began in Chicago that gave an answer, in full or by the free checker, and the posts that nothing looked at. */
export async function looksToday(now: Date) {
  const { from } = chicagoDay(now),
    looks = (purpose: string) => otherSince(prisma(), purpose, { gte: from }, [...FAILED, ...SHUT]);
  const [paid, free, missed] = await Promise.all([looks(PAID), looks(FREE), lookedInVain(from)]);
  return { paid, free, missed };
}

/**
 * Why nothing looks at new posts, though the looks are on, or null while something does. There is no checker. Or the full check can't
 * run, and the free one was turned away for the same key or credit when it last said anything of those. Once a day goes by with no post
 * to look at, nobody knows, so it answers null. While the full check rests until a person ends that, it stays so.
 */
export async function shutOut(looker: Pick<Looker, "name">, now: Date): Promise<Shut | null> {
  const db = prisma(),
    { looks, rests } = await looksOn(looker);
  if (!looks) return null;
  if (looker.name === "off") return "none";
  const [last] = await lastCalls(db, FREE, 1, SILENT),
    why = (["key", "money"] as const).find(one => one === last?.answer);
  if (
    !last ||
    !why ||
    (!rests && last.at <= before(now, DAY)) ||
    (await otherSince(db, PAID, { gt: last.at }, [...FAILED, ...SHUT]))
  )
    return null;
  return rests || (await aiStops(now)).stopOf("words") || (await isResting(now)) ? why : null;
}

/** Ends a look that found nothing to act on. */
export const close = (row: Row, state: "done" | "gave_up" | "skipped", now: Date) =>
  prisma().aiLook.updateMany({ where: still(row), data: { state, doneAt: now, leaseUntil: null } });

/**
 * Tells the Owner, whose Desk shows it for a day, and again a day later while it goes on. Five useless answers count once they are
 * about more than one person's posts. After that anyone's do, until the checker gives a useful one.
 */
async function tellOwner(tx: Tx, { at, answer }: FreeAiCall, aiCallId: string, paid: boolean) {
  const action = paid ? "ai.refused" : "ai.stopped",
    last = await lastDone(tx, action);
  if (last && last > before(at, DAY)) return;
  if (paid) {
    const five = await lastPaid(tx, IN_A_ROW);
    const goesOn = last && !(await otherSince(tx, PAID, { gt: last }, [...FAILED, ...SHUT]));
    if (!useless(five) || !abouts(five).length || (!failing(five) && !goesOn)) return;
  }
  await appendRecord(tx, { actor: "ai", at, action, room: "ai", aiCallId, ...(!paid && { detail: { why: answer! } }) });
}

/** Counts a call, and keeps its answer on the row until it is acted on, so a Worker that stops between the two asks nothing twice and loses no harm. */
export const count = (
  row: Row,
  hold: AiHold | null,
  call: FreeAiCall,
  costMicros: number,
  answer?: Omit<Answered, "kept"> & { kept: Omit<Kept, "aiCallId"> },
) =>
  prisma().$transaction(async tx => {
    // With the free checker turned away too, by the same key or for the same credit, nothing new is looked at.
    const failed = call.answer && (hold ? FAILED : SHUT).includes(call.answer);
    // Two that fail at once are counted one after the other, so the fifth is always seen as the fifth.
    if (failed) await lockAiLimit(tx);
    const aiCallId = hold ? await settle(tx, hold, { ...call, costMicros }) : await recordAiCall(tx, call);
    if (answer) await write(tx, row, { ...answer, kept: { ...answer.kept, aiCallId } }, call.at);
    if (failed) await tellOwner(tx, call, aiCallId, !!hold);
    return aiCallId;
  });

/** Where the copies of locked words are. No address serves it. */
const COPIES = "locked/words/";
/**
 * One place for each version of a post, so trying again never makes a second copy. A person's lock has a place of its own: they can
 * lock what the Owner said is fine, and that needs a case again.
 */
const copyOf = ({ kind, thingId }: { kind: string; thingId: string }, { changedAt, words, caseId }: Held) =>
  `${COPIES}${kind}/${thingId}/${caseId ?? Date.parse(changedAt)}${endOf(words)}`;
/**
 * Takes away the copies that no case points to and no row still has to hand on, of words and of files that were taken away. A case is
 * written before its harm comes off the row, so after that none can still come: that is why the row is read first and the cases after
 * it. The run that hands harm on finds the copy of a file by its name, whenever it was made.
 */
async function dropCopies(files: FileStore, keys: string[]) {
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

const holdFan = (tx: Tx, id: string) =>
  tx.$queryRaw`SELECT id FROM "CreatorPost" WHERE id = ${id.split(".")[0]} FOR NO KEY UPDATE`;
/** Deletion can leave only the stills by the time a failed handoff is retried. */
async function remainingStills(files: FileStore, key: string) {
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
const isReview = (kind: Worded): kind is "review" | "answer" => kind === "review" || kind === "answer";
const talkOf = (kind: "talk" | "reply", id: string) => (kind === "talk" ? { talkId: id } : { replyId: id });
/** Holds a post, its talk before a reply as everywhere, or the page a label or a picture is on, and answers it as it is then. */
async function holdPost(tx: Tx, kind: Looked, id: string) {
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
const hidePost = (tx: Tx, kind: PostKind | "message", id: string, changedAt: Date, reason: PostReason, at: Date) =>
  kind === "message"
    ? hideMessage(tx, id, reason === "scam" ? reason : "other", at)
    : isReview(kind)
      ? hideReview(tx, kind, id, changedAt, reason, at, true)
      : hideTalk(tx, talkOf(kind, id), changedAt, reason, at, true);
/**
 * Takes a held name, line or link off, and answers what its card is to keep: the words of the first two, as others stand in for them.
 * Null when it took nothing off. A hidden link gets a check that waits for a person.
 */
async function takeOff(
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
async function hideAsHarm(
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
async function holdHeld(tx: Tx, { kind, thingId }: { kind: string; thingId: string }) {
  const [row] = await tx.$queryRaw<
    { scores: Scores | null }[]
  >`SELECT "scores" FROM "AiLook" WHERE "kind" = ${kind} AND "thingId" = ${thingId} FOR UPDATE`;
  return harmOf(row?.scores);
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
        data: {
          leaseUntil: null,
          scores: rest.length ? { harm: rest } : Prisma.DbNull,
          ...(!rest.length && (over || fine) && held.kept),
          ...(!rest.length && over && { state: "done", doneAt: now }),
        },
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
async function askStaff(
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
async function failFan(row: Pick<Row, "thingId" | "round"> & Partial<Pick<Row, "tries">>, now: Date) {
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
