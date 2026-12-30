import { systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../../lib/server/rate-limit.ts";
import { whole } from "../../../lib/whole.ts";
import { heldAt, selvesOf, undoHold, undoStrike } from "../../accounts/accounts.ts";
import {
  keepAppeal,
  LOOK_KINDS,
  ownOf,
  type AppealKind,
  type AppealState,
  type LookKind,
  type Whose,
} from "../../actions/actions.ts";
import { allowSentBack, clipIdOf, fanDecisionSql, fanMakerSql, postForCase, putBack } from "../../creators/creators.ts";
import { calledByNobody } from "../../checks/checks.ts";
import { wordsLocked } from "../../childsafety/childsafety.ts";
import { gamesRepository, undoTakeDown } from "../../games/games.ts";
import { undoHiddenMessage } from "../../gethelp/gethelp.ts";
import { waitsForCase } from "../../looks/looks.ts";
import { setLabel, undoRefusal, undoTakedown, WAITING } from "../../profiles/profiles.ts";
import { appendRecord, blot, tell, undoFlag, type Press } from "../../record/record.ts";
import { undoHidden } from "../../reviews/reviews.ts";
import { undoHiddenPost } from "../../talks/talks.ts";
import { may, type Power } from "../jobs.ts";
import { aloneWith, atWork } from "./alone.ts";
import { stillOnStaff, type Presser } from "./access.ts";

// Look again (staff spec, section 4.3): what a player asked about, and the second look at it. An ask names the decision and not
// the thing. A maker's ask is about a `GameReview`. One about a take-down is answered here. One about a game that was sent back
// waits with the game in To check, and that room answers it, so it is no decision here.

type Tx = Prisma.TransactionClient;
const now = () => new Date(systemClock.epochMs());

/** A decision that still stands. */
export interface Decision {
  /** Whose thing it was about. */
  owner: string;
  /** Everyone who made the first call. Closing an account for good takes two, and the review job is nobody. */
  first: string[];
  sentBack?: { video: string; caption: string | null };
  at: Date;
  /** Its code. For a game, the words the maker was told. */
  reason: string;
  /** What staff wrote about it then. */
  note: string | null;
  /** The maker of the game a post is on, or the other one in the chat of a private message: it is their own case too. */
  maker?: string;
  /** Who may look again, and the room its line is under. */
  power: Power;
  room: "safety" | "reports" | "held" | "games";
  /** What the line is about: the thing itself, so the record finds it with the first call. */
  subject: { subjectKind: string; subjectId: string };
  /** What it was, as far as Ruken still has it: the words, an address, or a day a suspension ends or ended. */
  shown: string | null;
  handle?: string | null;
  /** The page or the game was already off when staff took it down, so a changed call leaves it off. */
  wasOff?: boolean;
  /** The suspension came from a strike that still counts. */
  strike?: boolean;
}

/** A private message is decided on as a post is. */
const POSTS = ["review", "answer", "talk", "reply", "message"] as const;
type PostKind = (typeof POSTS)[number];
const isPost = (kind: LookKind): kind is PostKind => POSTS.some(one => one === kind);
/** A person's name or their line, once staff took it down. What was decided is the card that keeps its words, until there is a new one. */
const isLabel = (kind: LookKind): kind is "name" | "line" => kind === "name" || kind === "line";
const TAKEN = ["taken_down", "kept_hidden"];
/** A post can be taken down again after it came back, which is another decision. */
const postDecision = (id: string, hiddenAt: Date) => id + "." + hiddenAt.getTime();
const postIn = (subjectId: string) => subjectId.split(".")[0]!;

/** Harm to a child is the Owner's to look at again. The person is never told, so nothing about their ask is any different. */
const ownersOwn = (reason: string | undefined, power: Power): Power => (reason === "child_safety" ? "owner" : power);
/** Who could look at it again once it no longer stands. */
async function powerOver(db: Tx, kind: LookKind, id: string): Promise<Power> {
  if (kind !== "hold" && kind !== "strike") return "reports";
  const query = { where: { id }, select: { reason: true } } as const;
  return ownersOwn(
    (kind === "hold" ? await db.accountHold.findUnique(query) : await db.accountStrike.findUnique(query))?.reason,
    "lift",
  );
}

/** A post as it is now, whoever wrote it. */
async function postOf(db: Tx, kind: PostKind, id: string) {
  const hidden = { userId: true, hiddenAt: true, hiddenById: true, hiddenReason: true } as const,
    game = { select: { makerUserId: true } } as const;
  if (kind === "review") return db.playerReview.findUnique({ where: { id }, select: { ...hidden, words: true, game } });
  if (kind === "answer") {
    const row = await db.reviewAnswer.findUnique({
      where: { reviewId: id },
      select: { ...hidden, words: true, review: { select: { game } } },
    });
    return whole(row, "review") ? { ...row, game: row.review.game } : null;
  }
  if (kind === "talk") {
    const row = await db.talk.findUnique({ where: { id }, select: { ...hidden, title: true, body: true, game } });
    return row && { ...row, words: [row.title, row.body].filter(Boolean).join("\n") };
  }
  if (kind === "message") {
    const row = await db.helpMessage.findUnique({
      where: { id },
      select: { ...hidden, words: true, fromMaker: true, thread: { select: { userId: true, game } } },
    });
    return whole(row, "thread")
      ? { ...row, game: row.fromMaker ? { makerUserId: row.thread.userId } : row.thread.game }
      : null;
  }
  const row = await db.talkReply.findUnique({
    where: { id },
    select: { ...hidden, words: true, talk: { select: { game } } },
  });
  return whole(row, "talk") ? { ...row, game: row.talk.game } : null;
}

async function holdDecision(db: Tx, id: string, at: Date): Promise<Decision | null> {
  const row = await db.accountHold.findFirst({
    where: { id, ...heldAt(at) },
    select: {
      userId: true,
      kind: true,
      reason: true,
      fromAt: true,
      until: true,
      madeById: true,
      strike: { select: { note: true, liftedAt: true } },
    },
  });
  if (!row) return null;
  const { userId, until } = row,
    yes = until
      ? null
      : await db.staffAsk.findFirst({
          where: { kind: "ban", answer: "yes", subjectKind: "account", subjectId: userId },
          orderBy: { answeredAt: "desc" },
          select: { answeredById: true, why: true },
        });
  return {
    owner: userId,
    first: [row.madeById, ...(yes?.answeredById ? [yes.answeredById] : [])],
    at: row.fromAt,
    reason: row.reason,
    note: yes?.why ?? row.strike?.note ?? null,
    power: ownersOwn(row.reason, until ? "lift" : "ban_yes"),
    room: "safety",
    subject: { subjectKind: "account", subjectId: userId },
    shown: until?.toISOString() ?? null,
    strike: !!row.strike && !row.strike.liftedAt,
  };
}

async function strikeDecision(db: Tx, id: string, at: Date): Promise<Decision | null> {
  const row = await db.accountStrike.findFirst({
    where: { id, liftedAt: null, fadesAt: { gt: at }, holds: { none: heldAt(at) } },
    select: {
      userId: true,
      reason: true,
      note: true,
      givenById: true,
      givenAt: true,
      holds: { orderBy: { until: "desc" }, take: 1, select: { until: true } },
    },
  });
  return (
    row && {
      owner: row.userId,
      first: [row.givenById],
      at: row.givenAt,
      reason: row.reason,
      note: row.note,
      power: ownersOwn(row.reason, "lift"),
      room: "safety",
      subject: { subjectKind: "account", subjectId: row.userId },
      shown: row.holds[0]?.until?.toISOString() ?? null,
    }
  );
}

async function pageDecision(db: Tx, id: string): Promise<Decision | null> {
  const row = await db.pageTakedown.findFirst({
    where: { id, liftedAt: null },
    select: {
      pageUserId: true,
      reason: true,
      note: true,
      byId: true,
      at: true,
      wasUp: true,
      page: { select: { makerPage: { select: { handle: true } } } },
    },
  });
  if (!whole(row, "page")) return null;
  return {
    owner: row.pageUserId,
    first: [row.byId],
    at: row.at,
    reason: row.reason,
    note: row.note,
    power: "reports",
    room: "reports",
    subject: { subjectKind: "page", subjectId: row.pageUserId },
    shown: null,
    handle: row.page.makerPage?.handle,
    wasOff: row.wasUp === false,
  };
}

async function gameDecision(db: Tx, id: string): Promise<Decision | null> {
  const row = await db.gameReview.findFirst({
    where: { id, decision: "taken_down", game: { state: "taken_down" } },
    select: {
      staffUserId: true,
      decidedAt: true,
      wasUp: true,
      game: {
        select: {
          id: true,
          name: true,
          makerUserId: true,
          stateReason: true,
          reviews: { orderBy: { createdAt: "desc" }, take: 1, select: { id: true } },
        },
      },
    },
  });
  if (!row || row.game.reviews[0]?.id !== id) return null;
  return {
    owner: row.game.makerUserId,
    first: (await calledByNobody(db, row.game.id)) ? [] : [row.staffUserId],
    at: row.decidedAt,
    reason: row.game.stateReason ?? "",
    note: null,
    power: "reports",
    room: "games",
    subject: { subjectKind: "game", subjectId: row.game.id },
    shown: row.game.name,
    wasOff: row.wasUp === false,
  };
}

type ClipRow = NonNullable<Awaited<ReturnType<typeof postForCase>>>;
/** A clip that was sent back to be changed, in the round this id names. */
async function sentBackDecision(db: Tx, id: string, thing: string, row: ClipRow): Promise<Decision | null> {
  const { clip, sentAt } = row,
    size = clip?.encodedAt && clip.sizes[0];
  if (row.state !== "sent_back" || !sentAt || !size || clipIdOf(thing, clip.round) !== id) return null;
  const flag = await db.aiFlag.findFirst({
    where: { kind: "fan_clip", thingId: id, decision: "sent_back", decidedById: { not: null } },
    select: { decidedById: true, decidedAt: true },
  });
  return {
    owner: row.creatorUserId,
    first: flag?.decidedById ? [flag.decidedById] : [],
    at: flag?.decidedAt ?? sentAt,
    reason: row.why ?? "",
    note: null,
    power: "reports",
    room: "reports",
    subject: { subjectKind: "fan_clip", subjectId: thing },
    shown: row.game.name,
    sentBack: { video: `/media/fan/${thing}/${clip.round}/${size}.mp4`, caption: clip.says },
  };
}

async function clipDecision(db: Tx, id: string): Promise<Decision | null> {
  const thing = postIn(id),
    row = await postForCase(db, thing, false);
  const sentBack = row && (await sentBackDecision(db, id, thing, row));
  if (sentBack) return sentBack;
  if (
    row?.kind !== "clip" ||
    row.state !== "taken_down" ||
    !row.downAt ||
    !row.downById ||
    postDecision(thing, row.downAt) !== id
  )
    return null;
  return {
    owner: row.creatorUserId,
    first: [row.downById],
    maker: row.game.makerUserId,
    at: row.downAt,
    reason: row.why ?? "",
    note: null,
    power: "reports",
    room: "reports",
    subject: { subjectKind: "fan_clip", subjectId: thing },
    shown: row.game.name,
  };
}

async function postedDecision(db: Tx, kind: PostKind, id: string): Promise<Decision | null> {
  const thing = postIn(id),
    row = await postOf(db, kind, thing);
  if (!row?.hiddenAt || !row.hiddenById || postDecision(thing, row.hiddenAt) !== id) return null;
  return {
    owner: row.userId,
    first: [row.hiddenById],
    at: row.hiddenAt,
    reason: row.hiddenReason ?? "other",
    note: null,
    maker: row.game.makerUserId,
    power: "reports",
    room: "reports",
    subject: { subjectKind: kind, subjectId: thing },
    shown: row.words,
  };
}

async function labelDecision(db: Tx, kind: "name" | "line", id: string): Promise<Decision | null> {
  const row = await db.aiFlag.findFirst({
    where: { id, kind, kept: { not: null }, decision: { in: TAKEN } },
    select: { personId: true, kept: true, reason: true, decidedAt: true, decidedById: true },
  });
  if (!row?.decidedById || !row.decidedAt) return null;
  return {
    owner: row.personId,
    first: [row.decidedById],
    at: row.decidedAt,
    reason: row.reason,
    note: null,
    power: "reports",
    room: "held",
    subject: { subjectKind: kind, subjectId: row.personId },
    shown: row.kept,
  };
}

type FileKind = Exclude<LookKind, PostKind | "name" | "line" | "hold" | "strike" | "page" | "game" | "fan_clip">;
/** A picture or a link somebody on staff refused. */
async function fileDecision(db: Tx, kind: FileKind, id: string): Promise<Decision | null> {
  const row = await db.mediaCheck.findFirst({
    where: { id, kind, state: "refused", decidedById: { not: null } },
    select: { ownerId: true, key: true, why: true, decidedAt: true, decidedById: true },
  });
  if (!row?.decidedById || !row.decidedAt) return null;
  const link =
    kind === "link"
      ? await db.pageLink.findUnique({ where: { id: row.key }, select: { title: true, url: true } })
      : null;
  return {
    owner: row.ownerId,
    first: [row.decidedById],
    at: row.decidedAt,
    reason: row.why ?? "other",
    note: null,
    power: "reports",
    room: "held",
    subject: { subjectKind: kind, subjectId: id },
    shown: link && link.title + "\n" + link.url,
  };
}

/**
 * The decision with this id while it stands, or null: undone, over, or gone with its thing. One nobody on staff made can't be
 * asked about, because a person looks at it anyway. A picture kept for the police has no row, so it reads the same as one that
 * never was. A strike whose suspension runs is asked about as the suspension, which takes the strike with it.
 */
async function decisionOf(db: Tx, kind: LookKind, id: string, at: Date): Promise<Decision | null> {
  if (isPost(kind)) return postedDecision(db, kind, id);
  if (isLabel(kind)) return labelDecision(db, kind, id);
  switch (kind) {
    case "hold":
      return holdDecision(db, id, at);
    case "strike":
      return strikeDecision(db, id, at);
    case "page":
      return pageDecision(db, id);
    case "game":
      return gameDecision(db, id);
    case "fan_clip":
      return clipDecision(db, id);
    default:
      return fileDecision(db, kind, id);
  }
}

/** The decision a person means when they ask about this thing of theirs. `thing` is the strike, the link or the post. */
async function decisionAbout(
  userId: string,
  kind: AppealKind,
  thing: string | null,
  at: Date,
): Promise<{ id: string; decision: Decision } | null> {
  const db = prisma();
  async function find() {
    // The one that ends last is the one their page shows, and Postgres puts no end first.
    if (kind === "hold")
      return db.accountHold.findFirst({
        where: { userId, ...heldAt(at) },
        orderBy: { until: "desc" },
        select: { id: true },
      });
    if (kind === "strike") return { id: thing! };
    if (kind === "page")
      return db.pageTakedown.findFirst({ where: { pageUserId: userId, liftedAt: null }, select: { id: true } });
    if (kind === "link")
      return db.mediaCheck.findFirst({ where: { ownerId: userId, kind, key: thing! }, select: { id: true } });
    if (isLabel(kind))
      return db.aiFlag.findFirst({
        where: { thingId: userId, kind, kept: { not: null }, decision: { in: TAKEN } },
        select: { id: true },
      });
    if (kind === "fan_clip") {
      if (thing?.includes(".")) return { id: thing };
      const post = await postForCase(db, thing!, false);
      return post?.downAt && { id: postDecision(thing!, post.downAt) };
    }
    if (isPost(kind)) {
      const post = await postOf(db, kind, thing!);
      return post?.hiddenAt && { id: postDecision(thing!, post.hiddenAt) };
    }
    // The one their page speaks of: one that waits, or the last that was refused.
    return db.mediaCheck.findFirst({
      where: {
        ownerId: userId,
        kind,
        OR: [{ state: { in: [...WAITING] } }, { state: "refused", decidedById: { not: null } }],
      },
      orderBy: [{ decidedAt: "desc" }, { at: "desc" }],
      select: { id: true },
    });
  }
  const found = await find(),
    decision = found && (await decisionOf(db, kind, found.id, at));
  return decision?.owner === userId ? { id: found!.id, decision } : null;
}

/** Whether this person can ask about it, or already did. Null for anything that isn't theirs to ask about, which never says why. */
export async function appealState(userId: string, kind: AppealKind, thing: string | null): Promise<AppealState | null> {
  const found = await decisionAbout(userId, kind, thing, now()),
    db = prisma();
  if (!found) return null;
  // A strike and the suspension it brought are one decision, so an answer about the suspension is the answer. An ask that
  // nobody answered before the suspension ended can be made again.
  const holds =
    kind === "strike" ? await db.accountHold.findMany({ where: { strikeId: found.id }, select: { id: true } }) : [];
  const asks = await db.appeal.findMany({
    select: { decidedAt: true },
    where: {
      OR: [
        { subjectKind: kind, subjectId: found.id },
        { subjectKind: "hold", subjectId: { in: holds.map(({ id }) => id) }, decidedAt: { not: null } },
      ],
    },
  });
  return !asks.length ? "open" : asks.some(({ decidedAt }) => decidedAt) ? "kept" : "asked";
}

/** Keeps a person's ask. `missing` is what a thing that isn't there answers, and `asked` is a second ask about one decision. */
export async function askAbout(
  userId: string,
  kind: AppealKind,
  thing: string | null,
  words: string,
): Promise<"missing" | "asked" | null> {
  const askedAt = now(),
    found = await decisionAbout(userId, kind, thing, askedAt);
  if (!found) return "missing";
  if (found.decision.sentBack)
    return prisma().$transaction(async (tx): Promise<"missing" | "asked" | null> => {
      await postForCase(tx, postIn(found.id));
      const current = await decisionOf(tx, kind, found.id, askedAt);
      if (!current?.sentBack || current.owner !== userId) return "missing";
      return (await keepAppeal(tx, {
        userId,
        subjectKind: kind,
        subjectId: found.id,
        words,
        firstCallById: current.first[0] ?? null,
        askedAt,
      }))
        ? null
        : "asked";
    });
  return (await keepAppeal(prisma(), {
    userId,
    subjectKind: kind,
    subjectId: found.id,
    words,
    firstCallById: found.decision.first[0] ?? null,
    askedAt,
  }))
    ? null
    : "asked";
}

const COLUMNS = { id: true, userId: true, subjectKind: true, subjectId: true, words: true, askedAt: true } as const;
type Row = Prisma.AppealGetPayload<{ select: typeof COLUMNS }>;
export type OpenAppeal = Omit<Row, "subjectKind" | "subjectId"> & { kind: LookKind; decision: Decision };
/** Each reads its thing again, so a page of them is short. */
const MOST = 50;

/** Who reads the asks, and whether they are the Owner, who alone reads the ones about harm to a child. */
type Reader = { id: string; owner: boolean };
/** `postDecision` for a post `p`: it was hidden at the moment the ask names, and not again since. */
const hiddenThen = Prisma.sql`floor(extract(epoch FROM p."hiddenAt") * 1000)::bigint::text = split_part(a."subjectId", '.', 2)`;
/**
 * The asks of these kinds that wait and whose decision still stands. Asks about oneself are for the others. One about a post, a name, a
 * line or a link that the Owner has a case about, or is to get one about, waits unseen until they say it isn't harm, as the card shows
 * the words. Whoever asked reads what they always do.
 */
const waitingSql = (kinds: readonly LookKind[], { id: viewer, owner }: Reader, at: Date) => Prisma.sql`
  FROM "Appeal" a JOIN "User" u ON u.id = a."userId" AND u.status = 'active'
  WHERE a."decidedAt" IS NULL AND a."userId" <> ${viewer} AND NOT EXISTS (SELECT 1 FROM "StudioMember" m WHERE m."studioId" = a."userId" AND m."userId" = ${viewer}) AND a."subjectKind" = ANY(${[...kinds]}::text[])
    AND NOT EXISTS (SELECT 1 FROM "ChildSafetyCase" c WHERE c."notHarmAt" IS NULL AND c.key = 'words/' || a."subjectKind" || '/' || split_part(a."subjectId", '.', 1) || '.txt')
    AND NOT EXISTS (SELECT 1 FROM "AiLook" l WHERE l.kind = a."subjectKind" AND l."thingId" = split_part(a."subjectId", '.', 1) AND (l.scores -> 'harm') IS NOT NULL)
    AND CASE
    WHEN a."subjectKind" = 'hold' THEN EXISTS (SELECT 1 FROM "AccountHold" h WHERE h.id = a."subjectId" AND h."liftedAt" IS NULL
      AND (h.until IS NULL OR h.until > ${at}) AND (${owner}::boolean OR h.reason <> 'child_safety'))
    WHEN a."subjectKind" = 'strike' THEN EXISTS (SELECT 1 FROM "AccountStrike" s WHERE s.id = a."subjectId" AND s."liftedAt" IS NULL AND s."fadesAt" > ${at}
      AND (${owner}::boolean OR s.reason <> 'child_safety')
      AND NOT EXISTS (SELECT 1 FROM "AccountHold" h WHERE h."strikeId" = s.id AND h."liftedAt" IS NULL AND (h.until IS NULL OR h.until > ${at})))
    WHEN a."subjectKind" = 'page' THEN EXISTS (SELECT 1 FROM "PageTakedown" t WHERE t.id = a."subjectId" AND t."liftedAt" IS NULL)
    WHEN a."subjectKind" IN ('photo', 'banner', 'link') THEN EXISTS (SELECT 1 FROM "MediaCheck" c WHERE c.id = a."subjectId" AND c.state = 'refused' AND c."decidedById" IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM "AiFlag" l WHERE l.kind = 'link' AND l."thingId" = c.key AND l.decision = 'locked')
      AND NOT EXISTS (SELECT 1 FROM "AiLook" l WHERE l.kind = 'link' AND l."thingId" = c.key AND (l.scores -> 'harm') IS NOT NULL))
    WHEN a."subjectKind" IN ('name', 'line') THEN EXISTS (SELECT 1 FROM "AiFlag" f WHERE f.id = a."subjectId" AND f.kept IS NOT NULL AND f.decision = ANY(${TAKEN}::text[])
      AND NOT EXISTS (SELECT 1 FROM "AiFlag" l WHERE l.kind = f.kind AND l."thingId" = f."thingId" AND l.decision = 'locked')
      AND NOT EXISTS (SELECT 1 FROM "AiLook" l WHERE l.kind = f.kind AND l."thingId" = f."thingId" AND (l.scores -> 'harm') IS NOT NULL))
    WHEN a."subjectKind" = 'fan_clip' THEN ${fanDecisionSql()}
    WHEN a."subjectKind" = 'review' THEN EXISTS (SELECT 1 FROM "PlayerReview" p WHERE p.id = split_part(a."subjectId", '.', 1) AND ${hiddenThen})
    WHEN a."subjectKind" = 'answer' THEN EXISTS (SELECT 1 FROM "ReviewAnswer" p WHERE p."reviewId" = split_part(a."subjectId", '.', 1) AND ${hiddenThen})
    WHEN a."subjectKind" = 'talk' THEN EXISTS (SELECT 1 FROM "Talk" p WHERE p.id = split_part(a."subjectId", '.', 1) AND ${hiddenThen})
    WHEN a."subjectKind" = 'reply' THEN EXISTS (SELECT 1 FROM "TalkReply" p WHERE p.id = split_part(a."subjectId", '.', 1) AND ${hiddenThen})
    WHEN a."subjectKind" = 'message' THEN EXISTS (SELECT 1 FROM "HelpMessage" p WHERE p.id = split_part(a."subjectId", '.', 1) AND ${hiddenThen})
    WHEN a."subjectKind" = 'game' THEN EXISTS (SELECT 1 FROM "GameReview" r JOIN "Game" g ON g.id = r."gameId" WHERE r.id = a."subjectId" AND r.decision = 'taken_down' AND g.state = 'taken_down'
      AND NOT EXISTS (SELECT 1 FROM "GameReview" n WHERE n."gameId" = g.id AND n."createdAt" > r."createdAt"))
    ELSE false END`;

/** How many wait. */
export async function appealsWaiting(kinds: readonly LookKind[], viewer: Reader): Promise<number> {
  const [row] = await prisma().$queryRaw<{ n: number }[]>(
    Prisma.sql`SELECT count(*)::int AS n ${waitingSql(kinds, viewer, now())}`,
  );
  return row?.n ?? 0;
}

/** Whose case each ask is, as `lookSeat` reads it: who asked, who made the first call or said the second yes, and the maker of the game a post is on, or the other one in a chat. */
const whoseSql = Prisma.sql`ARRAY[a."userId", a."firstCallById", CASE
    WHEN a."subjectKind" = 'fan_clip' THEN ${fanMakerSql()}
    WHEN a."subjectKind" = 'hold' THEN (SELECT s."answeredById" FROM "AccountHold" h JOIN "StaffAsk" s ON s."subjectId" = h."userId"
      WHERE h.id = a."subjectId" AND h.until IS NULL AND s.kind = 'ban' AND s.answer = 'yes' AND s."subjectKind" = 'account' ORDER BY s."answeredAt" DESC LIMIT 1)
    WHEN a."subjectKind" IN ('review', 'answer') THEN (SELECT g."makerUserId" FROM "PlayerReview" p JOIN "Game" g ON g.id = p."gameId" WHERE p.id = split_part(a."subjectId", '.', 1))
    WHEN a."subjectKind" = 'talk' THEN (SELECT g."makerUserId" FROM "Talk" t JOIN "Game" g ON g.id = t."gameId" WHERE t.id = split_part(a."subjectId", '.', 1))
    WHEN a."subjectKind" = 'reply' THEN (SELECT g."makerUserId" FROM "TalkReply" r JOIN "Talk" t ON t.id = r."talkId" JOIN "Game" g ON g.id = t."gameId" WHERE r.id = split_part(a."subjectId", '.', 1))
    WHEN a."subjectKind" = 'message' THEN (SELECT CASE WHEN m."fromMaker" THEN t."userId" ELSE g."makerUserId" END
      FROM "HelpMessage" m JOIN "HelpThread" t ON t.id = m."threadId" JOIN "Game" g ON g.id = t."gameId" WHERE m.id = split_part(a."subjectId", '.', 1))
  END]`;
/** How many of them this person can answer. One that is their own case waits for someone else, unless nobody else could: `lookSeat`, for all of them at once. */
export async function appealsToAnswer(kinds: readonly LookKind[], viewer: Reader): Promise<number> {
  const can = await atWork();
  const [row] = await prisma().$queryRaw<
    { n: number }[]
  >(Prisma.sql`SELECT count(*)::int AS n FROM (SELECT kind, able, whose || ARRAY(SELECT m."userId" FROM "StudioMember" m WHERE m."studioId" = ANY(whose)) AS whose FROM (SELECT a."subjectKind" AS kind, ${whoseSql} AS whose, CASE
      WHEN a."subjectKind" = 'hold' AND EXISTS (SELECT 1 FROM "AccountHold" h WHERE h.id = a."subjectId" AND h.reason = 'child_safety')
        OR a."subjectKind" = 'strike' AND EXISTS (SELECT 1 FROM "AccountStrike" s WHERE s.id = a."subjectId" AND s.reason = 'child_safety') THEN ${can("owner")}::text[]
      WHEN a."subjectKind" IN ('hold', 'strike') THEN ${can("lift")}::text[] ELSE ${can("reports")}::text[] END AS able
    ${waitingSql(kinds, viewer, now())}) each) asks WHERE NOT whose @> ARRAY[${viewer.id}] OR (kind <> 'fan_clip' OR ${viewer.owner}::boolean) AND able <@ whose`);
  return row?.n ?? 0;
}

/** The ones that waited longest, first. */
export async function openAppeals(kinds: readonly LookKind[], viewer: Reader): Promise<OpenAppeal[]> {
  const db = prisma(),
    at = now();
  const ids = await db.$queryRaw<{ id: string }[]>(
    Prisma.sql`SELECT a.id ${waitingSql(kinds, viewer, at)} ORDER BY a."askedAt", a.id LIMIT ${MOST}`,
  );
  const rows = await db.appeal.findMany({
    where: { id: { in: ids.map(({ id }) => id) } },
    orderBy: [{ askedAt: "asc" }, { id: "asc" }],
    select: COLUMNS,
  });
  return (
    await Promise.all(
      rows.map(async ({ subjectKind, subjectId, ...row }) => {
        const kind = subjectKind as LookKind,
          decision = await decisionOf(db, kind, subjectId, at);
        return decision ? [{ ...row, kind, decision }] : [];
      }),
    )
  ).flat();
}

/**
 * What someone can do with an ask: `second` answers it, `alone` answers it although they made the first call, because nobody
 * else could, and `first` leaves it to someone else. Null is no answer at all: it is their own ask, or their job can't.
 */
export type LookSeat = "second" | "alone" | "first";
export async function lookSeat(
  { userId, job, ticks }: Pick<Presser, "userId" | "job" | "ticks">,
  { owner, first, maker, power, subject: { subjectKind: decisionKind } }: Decision,
  tx?: Tx,
): Promise<LookSeat | null> {
  const selves = await selvesOf(userId, tx);
  if (selves.includes(owner) || !may(job, ticks, power)) return null;
  const whose: Whose = { writer: owner, reporters: first, maker };
  if (!ownOf(whose, selves)) return "second";
  if (decisionKind === "fan_clip" && job !== "owner") return "first";
  return (await aloneWith([power], whose, tx)) ? "alone" : "first";
}

/** One person's answers in an hour. */
const LOOKS = { max: 60, windowMs: 3_600_000 };
export const takeSecondLook = (userId: string) =>
  createRateLimiter(prisma(), systemClock).hit("api:staff:appeal:" + userId, LOOKS);

/** Holds the thing an ask is about, in the order the feature that owns it takes its own rows. The accounts come before it, with `stillOnStaff`. */
async function lock(tx: Tx, kind: LookKind, userId: string, subjectId: string) {
  const id = postIn(subjectId);
  if (kind === "fan_clip") await postForCase(tx, id);
  if (kind === "page" || kind === "photo" || kind === "banner" || kind === "link" || isLabel(kind))
    await tx.$queryRaw`SELECT id FROM "MakerPage" WHERE "userId" = ${userId} FOR UPDATE`;
  if (kind === "game")
    await tx.$queryRaw`SELECT id FROM "Game" WHERE id = (SELECT "gameId" FROM "GameReview" WHERE id = ${id}) FOR UPDATE`;
  if (kind === "review" || kind === "answer")
    await tx.$queryRaw`SELECT id FROM "PlayerReview" WHERE id = ${id} FOR UPDATE`;
  if (kind === "talk") await tx.$queryRaw`SELECT id FROM "Talk" WHERE id = ${id} FOR UPDATE`;
  if (kind === "message") await tx.$queryRaw`SELECT id FROM "HelpMessage" WHERE id = ${id} FOR UPDATE`;
  if (kind === "reply") {
    await tx.$queryRaw`SELECT id FROM "Talk" WHERE id = (SELECT "talkId" FROM "TalkReply" WHERE id = ${id}) FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM "TalkReply" WHERE id = ${id} FOR UPDATE`;
  }
}

/** The link a check is about. */
const linkOf = async (tx: Tx, id: string) =>
  (await tx.mediaCheck.findUnique({ where: { id }, select: { key: true } }))?.key;
/** Whether the Owner has a case about what an ask is about, or is to get one. Nobody answers it until they say that it isn't harm. */
async function isOwners(tx: Tx, kind: LookKind, userId: string, subjectId: string) {
  const thingId = isPost(kind)
    ? postIn(subjectId)
    : isLabel(kind)
      ? userId
      : kind === "link"
        ? await linkOf(tx, subjectId)
        : undefined;
  if (thingId === undefined) return false;
  return (
    (isPost(kind)
      ? await wordsLocked({ kind, id: thingId }, tx)
      : (await tx.aiFlag.count({ where: { kind, thingId, decision: "locked" } })) > 0) ||
    waitsForCase({ kind, thingId }, tx)
  );
}

type Undo = { by: string; at: Date; phoneKey: Uint8Array };
/** Takes the first call back, the way the feature that owns the thing does. */
async function undo(tx: Tx, kind: LookKind, subjectId: string, decision: Decision, { by, at, phoneKey }: Undo) {
  const id = postIn(subjectId);
  if (kind === "hold") await undoHold(tx, id, { by, at, phoneKey });
  else if (kind === "strike") await undoStrike(tx, id, { by, at });
  else if (kind === "fan_clip" && decision.sentBack) await allowSentBack(tx, subjectId, at);
  else if (kind === "fan_clip") await putBack(tx, id, decision.at, at);
  else if (kind === "page") await undoTakedown(tx, id, by, at);
  else if (kind === "game")
    await undoTakeDown(decision.subject.subjectId, !decision.wasOff, gamesRepository(prisma(), tx));
  else if (isPost(kind)) {
    if (kind === "message") await undoHiddenMessage(tx, id);
    else if (kind === "review" || kind === "answer") await undoHidden(tx, kind, id);
    else await undoHiddenPost(tx, kind === "talk" ? { talkId: id } : { replyId: id });
    await undoFlag(tx, { kind, thingId: id }, decision.at, by, at);
  } else if (isLabel(kind)) {
    await setLabel(tx, decision.owner, kind, decision.shown!);
    await undoFlag(tx, { kind, thingId: decision.owner }, decision.at, by, at);
  } else {
    await undoRefusal(tx, id, by, at);
    // The same picture is left alone when they pick it again.
    const thingId = kind === "link" ? await linkOf(tx, id) : id;
    if (thingId) await undoFlag(tx, { kind, thingId }, decision.at, by, at);
  }
}

/**
 * The second look: the answer, what it undoes, its line and what the person is told, in one transaction. `missing` is an ask
 * this person can't answer. `changed` is one that was answered, or whose decision no longer stands, by the time this came.
 */
export const answerAppeal = (
  id: string,
  { staff, press }: { staff: Presser; press: Press },
  { change, why, phoneKey }: { change: boolean; why: string; phoneKey: Uint8Array },
) =>
  prisma().$transaction(async (tx): Promise<"missing" | "changed" | null> => {
    const ask = await tx.appeal.findUnique({ where: { id }, select: COLUMNS }),
      kind = LOOK_KINDS.find(one => one === ask?.subjectKind);
    if (!ask || !kind || ask.userId === staff.userId) return "missing";
    // Deleting an account takes the account first and then what is on it, asks included. Both take turns there.
    if (!(await stillOnStaff(tx, staff, ask.userId))) return "missing";
    await lock(tx, kind, ask.userId, ask.subjectId);
    const at = now(),
      decision = (await isOwners(tx, kind, ask.userId, ask.subjectId))
        ? null
        : await decisionOf(tx, kind, ask.subjectId, at);
    // Someone who could never have answered it learns nothing from one that is over.
    if (!decision) return may(staff.job, staff.ticks, await powerOver(tx, kind, ask.subjectId)) ? "changed" : "missing";
    const seat = await lookSeat(staff, decision, tx);
    if (!seat || seat === "first") return "missing";
    const doneAlone = seat === "alone",
      said = blot(why, at);
    const { count } = await tx.appeal.updateMany({
      where: { id, decidedAt: null },
      data: { decision: change ? "changed" : "kept", decidedById: staff.userId, decidedAt: at, why: said, doneAlone },
    });
    if (!count) return "changed";
    if (change) await undo(tx, kind, ask.subjectId, decision, { by: staff.userId, at, phoneKey });
    await appendRecord(tx, {
      actor: "person",
      ...press,
      why: said,
      doneAlone,
      at,
      action: (decision.power === "owner" ? "child_safety.look_" : "appeal.") + (change ? "change" : "keep"),
      room: decision.room,
      ...decision.subject,
    });
    // A picture's file is gone, so the person hears that they can pick it again.
    const reason = change && (kind === "photo" || kind === "banner") ? "pick_again" : undefined;
    await tell(tx, {
      userId: ask.userId,
      at,
      kind: change ? "appeal_changed" : "appeal_kept",
      aboutGame: kind === "game",
      reason,
    });
    return null;
  });
