// What was posted: its words, its writer and where it stands.
import type { Clock } from "../../../lib/clock.ts";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { whole } from "../../../lib/whole.ts";
import { isOldEnough } from "../../accounts/accounts.ts";
import type { PostFacts } from "../../childsafety/childsafety.ts";
import { clipIdOf, type ClipType, originalOf } from "../../creators/creators.ts";
import { fileById } from "../../games/games.ts";
import { hiddenLabels } from "../../record/record.ts";
import type { LabelKind, PictureKind } from "../ports.ts";
import type { Thing } from "../questions.ts";
import { isFile, isLabel, isPicture, type Looked, type Tx, type Was, type Worded } from "./rows.ts";

const person = { select: { id: true, status: true, adultOn: true, countryCode: true, regionCode: true } } as const;
const game = { select: { name: true, slug: true, ageRating: true, genres: true, maker: person } } as const;
const own = { changedAt: true, hiddenAt: true, hiddenById: true, user: person } as const;
type Written = { hiddenAt: Date | null; user: Prisma.UserGetPayload<typeof person> };
export type Post = Written & {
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
export async function ownerOf(db: Tx, kind: LabelKind, id: string) {
  if (kind !== "link") return id;
  const link = await db.pageLink.findUnique({ where: { id }, select: { page: { select: { userId: true } } } });
  return whole(link, "page") ? link.page.userId : undefined;
}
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
export async function pictureOf(db: Tx, kind: PictureKind, id: string): Promise<Post | null> {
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
export async function fileOf(db: Tx, id: string): Promise<Post | null> {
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
export async function fanOf(db: Tx, id: string): Promise<Post | null> {
  const postId = id.split(".")[0]!;
  const row = await db.creatorPost.findUnique({
    where: { id: postId },
    select: { state: true, sentAt: true, gameId: true, creator: person, game, clip: true },
  });
  const clip = row?.clip;
  if (!row?.sentAt || row.state !== "waiting" || !clip || clipIdOf(postId, clip.round) !== id || !whole(row, "game"))
    return null;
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

/**
 * A post, a label, a picture or a game's file as it is now, with whoever wrote each part of what would be sent. Null once it is gone,
 * also when its writer's account goes while it is read.
 */
export async function postOf(db: Tx, kind: Looked, id: string): Promise<Post | null> {
  const post = await readPost(db, kind, id);
  return whole(post, "user") ? post : null;
}
async function readPost(db: Tx, kind: Looked, id: string): Promise<Post | null> {
  if (kind === "fan_clip") return fanOf(db, id);
  if (isFile(kind)) return fileOf(db, id);
  if (isLabel(kind)) return labelOf(db, kind, id);
  if (isPicture(kind)) return pictureOf(db, kind, id);
  if (kind === "review") {
    const row = await db.playerReview.findUnique({ where: { id }, select: { ...own, words: true, game } });
    if (!whole(row, "game")) return null;
    return { ...row, wrote: row.words ?? "", place: placeOf(row.game, "reviews") };
  }
  if (kind === "answer") {
    const row = await db.reviewAnswer.findUnique({
      where: { reviewId: id },
      select: { ...own, words: true, review: { select: { words: true, game } } },
    });
    return !whole(row, "review") || !whole(row.review, "game")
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
    if (!whole(row, "game")) return null;
    return { ...row, wrote: inFull(row), place: placeOf(row.game, "talks/" + id) };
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
    return !whole(row, "thread") || !whole(row.thread, "game")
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
  return !whole(row, "talk") || !whole(row.talk, "game")
    ? null
    : {
        ...row,
        wrote: row.words,
        game: row.talk.game,
        under: row.parent,
        place: placeOf(row.talk.game, "talks/" + row.talk.id, row.parent?.words ?? inFull(row.talk)),
      };
}

export const mayGo = ({ hiddenAt, user }: Written, clock: Clock) =>
  !hiddenAt && user.status === "active" && isOldEnough(user, clock);
/** The game that something is in, as it may be sent: with this name, or with none. */
export const aboutGame = ({ ageRating, genres }: NonNullable<Post["game"]>, name: string) => ({
  name,
  ages: ageRating ? ageRating.replace("age_", "") + " and up" : "",
  kinds: genres.map(genre => genre.replaceAll("_", " ")),
});
/** Somebody's words, and what goes with them (`read`). */
export function wordsOf(kind: Worded, { wrote, game: made, talk, under }: Post, clock: Clock): Thing {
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
export const isReview = (kind: Worded): kind is "review" | "answer" => kind === "review" || kind === "answer";
export const talkOf = (kind: "talk" | "reply", id: string) => (kind === "talk" ? { talkId: id } : { replyId: id });
