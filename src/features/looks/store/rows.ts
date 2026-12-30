// The rows that wait for a look: their kinds, their times and what every other file reads of them.
import { createHash, createHmac } from "node:crypto";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import type { Look } from "../../../lib/server/looker.ts";
import type { AppRoot } from "../../../lib/server/root.ts";
import { copiesOf, type PostFacts } from "../../childsafety/childsafety.ts";
import type { Said } from "../levels.ts";
import type { FileKind, LabelKind, PictureKind, Word } from "../ports.ts";

// The rows that wait for a look, what may be sent of a post, and what an answer does to it (AI moderation spec, sections 2 to 5).
// Locks are taken in one order: accounts, the writer's page, the post, its `AiLook`, its flag. Money is counted in transactions of
// its own, and no file is read or written while anything is locked.

export type Tx = Prisma.TransactionClient;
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
export const PICTURES = ["photo", "banner"] as const satisfies readonly PictureKind[];
export const isPicture = (kind: unknown): kind is PictureKind => PICTURES.some(one => one === kind);
/** The clips and pictures in a game, by their files' ids. What was written is the file's key then too, and what takes one out is its lock alone. */
export const FILES = ["clip", "game_picture"] as const satisfies readonly FileKind[];
export const isFile = (kind: unknown): kind is FileKind => FILES.some(one => one === kind);
/** What is made of words. A `message` is private: only the one it was sent to reads it, and staff do once it is hidden or reported. */
export type Worded = PostKind | "message" | LabelKind;
/** What is looked at. */
export type Looked = Worded | PictureKind | FileKind | "fan_clip";
export const LOOKED: Looked[] = [...POSTS, "message", ...LABELS, ...PICTURES, ...FILES, "fan_clip"];
/** What a row is for, a post, a label, a picture or a game's file, and whose it is. */
export type About = { kind: Looked; thingId: string; personId: string };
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
export type Prints = { print: string; plain: string; words: string };
/** What a row keeps of an answer. `said` is the fingerprint of what was sent, or null when the same words must be looked at again. */
export type Kept = { said: string | null; scores: Said; aiCallId: string | null };
/**
 * Possible harm to a child that has no case yet: what was written, when, where, and the answer about it. `words` is its fingerprint.
 * It waits on the row of its post, words and all, until the commit that makes the case takes it off. So a store that is down, an
 * edit or a deletion never loses it. `hidAt` is when the post was hidden for it. `by` is a person, with no answer: the Owner, whose
 * report took it along, or whoever on staff locked the post. `caseId` is the case that such a lock named in the record already.
 */
export type Held = {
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
export type Was = { sentAt: string | null; isUp: boolean };
/** What a row has: an answer, or what is still to be handed to the Owner, the first of it first. A row with that always waits. */
export type Scores = Said | { harm: Held[] };
export const harmOf = (scores: Scores | null | undefined): Held[] => (scores && "harm" in scores ? scores.harm : []);
/** What a row that was taken still has to hand to the Owner. */
export const heldOn = ({ scores }: Row): Held | undefined => harmOf(scores)[0];
/** Whether this post has harm that has no case yet. The Owner is to decide on it then, as with a case. */
export const waitsForCase = async (about: { kind: string; thingId: string }, db: Tx) =>
  harmOf(
    (await db.aiLook.findUnique({ where: { kind_thingId: about }, select: { scores: true } }))
      ?.scores as unknown as Scores | null,
  ).length > 0;
/** Whether a row has that. It is true or false for a row with no answer too. */
export const HARM = Prisma.sql`("scores" -> 'harm') IS NOT NULL`;
/** Of these posts and private messages, those that wait for a case in that way, by their ids. */
export const waitingAmong = async (ids: string[], db: Tx) =>
  (
    await db.$queryRaw<{ thingId: string }[]>(Prisma.sql`
  SELECT "thingId" FROM "AiLook" WHERE "kind" = ANY(${[...POSTS, "message"]}::text[]) AND "thingId" = ANY(${ids}::text[]) AND ${HARM}`)
  ).map(({ thingId }) => thingId);

export const HOUR = 3600_000,
  DAY = 24 * HOUR;
/** A day, and an hour for the hourly job to come round. What waited longer with no answer closes as not looked at. */
export const WAITS_MS = 25 * HOUR;
/** The same words need no second look for this long after the call about them. */
export const LASTS_MS = 30 * DAY;
/** How long an answer, and a flag that was decided, are kept. */
export const KEPT_MS = 90 * DAY;
export const after = (now: Date, ms: number) => new Date(now.getTime() + ms),
  before = (now: Date, ms: number) => after(now, -ms);
/** The row as it was taken: not changed since, and not closed by another run. */
export const still = ({ kind, thingId, round, tries }: Row) => ({
  kind,
  thingId,
  round,
  state: "waiting",
  ...(kind === "fan_clip" && { tries }),
});
/** Whether a row waited so long that nobody is asked about it any more. */
export const isOld = ({ at }: Row, now: Date) => at <= before(now, WAITS_MS);

/** How the name of a locked copy ends. It tells which words the copy is of, even when the copy is gone. */
export const endOf = (words: string) => `-${words}.txt`;
type Copies = Awaited<ReturnType<typeof copiesOf>>;
/**
 * What the Owner's cases come to about just these words on one post. `harm` while one is open or reported, `fine` once the Owner said
 * of any that it isn't harm and reported none, and null with no case.
 */
export const ruled = (cases: Copies): "harm" | "fine" | null =>
  !cases.length
    ? null
    : !cases.some(({ reportedAt }) => reportedAt) && cases.some(({ notHarmAt }) => notHarmAt)
      ? "fine"
      : "harm";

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
export const heldOf = ({ words, wrote, changedAt, place, was, kept }: Answered): Held => ({
  words,
  wrote,
  changedAt: changedAt.toISOString(),
  place,
  kept,
  was,
});
