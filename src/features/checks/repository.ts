import type { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { prisma, type PrismaClient } from "../../lib/server/db.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import { chicagoDayOf, type Clock } from "../../lib/clock.ts";
import { pickWords } from "../../lib/words/index.ts";
import { asked } from "../../lib/words/asked.ts";
import { pickChangesWords } from "../../lib/words/changes/index.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { pickSellingWords } from "../../lib/words/selling/index.ts";
import { selvesOf, staffRolesOf } from "../accounts/accounts.ts";
import {
  acceptEdition,
  applyDecision,
  contentLine,
  createReports,
  forOwner,
  GameError,
  gamesRepository,
  hasPlayable,
  mustLook,
  ownGameOr404,
  reportRepository,
  sendAsIs,
  type ContentAnswers,
  type Decision,
  type Hand,
  type MakerGame,
  type StillOpen,
  isUrgent,
} from "../games/games.ts";
import {
  actionLimit,
  appealLimit,
  decided,
  keepAppeal,
  ownOf,
  waitingSince,
  recordOutcomes,
  type AppealState,
  type Decider,
  type Whose,
} from "../actions/actions.ts";
import { acceptAchievement } from "../kit/kit.ts";
import { countedMs, playRepository, reviewLook } from "../play/play.ts";
import {
  appendRecord,
  newestActor,
  openedSince,
  playedBy,
  sentBackByAi,
  tell,
  type NewLine,
  type Press,
} from "../record/record.ts";
import { acceptExtra } from "../store/store.ts";
import { ACCEPTANCE_DAYS } from "./acceptance.ts";
import { lapsed } from "./decision-day.ts";
import {
  acceptLanguage,
  changedPairs,
  englishName,
  nativeName,
  type DraftLine,
  type Pair,
} from "../languages/languages.ts";
import {
  listingWhy,
  sendBackProblem,
  type ListingCall,
  type LanguagesToCheck,
  type ListingToCheck,
  type ListingKind,
  type WaitingListing,
} from "./listings.ts";
import type { DayStore, ReviewSnapshot } from "./ports.ts";
import { GAME_STAFF_ROLES } from "./staff.ts";
import type { Fix } from "./send-back.ts";

/** How long a decision may take, as it waits for the ones before it and a decision day makes many. */
export const DECISION_MS = 120_000;

/** A transaction somebody else opened, for a change that has to be kept with theirs. */
export type Tx = Prisma.TransactionClient;

const snapshot = {
  id: true,
  state: true,
  pendingPullId: true,
  pendingSince: true,
  livePullId: true,
  changedAt: true,
} as const;
const effective = { OR: [{ goesOutOn: null }, { outcome: { result: "applied" as const } }] };
const standing = {
  ...snapshot,
  publicId: true,
  name: true,
  slug: true,
  reviews: {
    where: {
      OR: [
        { decision: "accepted" as const, ...effective },
        { goesOutOn: { not: null }, outcome: null },
      ],
    },
    select: { decision: true, pullId: true, decidedAt: true, goesOutOn: true, outcome: true },
  },
} as const satisfies Prisma.GameSelect;

const clip = { shape: true, key: true, position: true, ladder: true };
const byPosition = { position: "asc" } as const;
const details = {
  ...standing,
  makerUserId: true,
  publicId: true,
  oneLine: true,
  about: true,
  ageRating: true,
  contentMarks: true,
  pullProblem: true,
  genres: true,
  moods: true,
  releasedAt: true,
  playerModes: true,
  controls: true,
  serverAreas: true,
  languages: true,
  playsOffline: true,
  goodToKnow: true,
  connectHosts: true,
  contentAnswers: true,
  contentNote: true,
  maker: {
    select: {
      name: true,
      _count: {
        select: {
          games: {
            where: {
              reviews: {
                some: {
                  ...effective,
                  decision: "accepted",
                },
              },
            },
          },
        },
      },
    },
  },
  pictures: { select: { key: true, position: true }, orderBy: byPosition },
  heldAgeRating: true,
  heldContentMarks: true,
  heldAnswers: true,
  heldBannerKey: true,
  bannerKey: true,
  look: true,
  pulls: { where: { editionId: null }, orderBy: [{ pulledAt: "desc" }, { id: "desc" }], take: 1, select: { id: true } },
  pendingPull: {
    select: { id: true, gameId: true, connectHosts: true, fileCount: true, totalBytes: true, scan: true },
  },
  clips: { select: clip, orderBy: byPosition },
  heldClips: { select: clip, orderBy: byPosition },
  heldPictures: { select: { key: true, position: true }, orderBy: byPosition },
  updates: {
    where: {
      OR: [
        { waiting: true },
        { heldTitle: { not: null } },
        { heldBody: { not: null } },
        { heldPictureKey: { not: null } },
      ],
    },
    select: {
      title: true,
      body: true,
      heldTitle: true,
      heldBody: true,
      heldPictureKey: true,
      pictureKey: true,
      waiting: true,
    },
  },
  extras: { where: { pictureKey: { not: null } }, select: { name: true, pictureKey: true }, orderBy: byPosition },
} satisfies Prisma.GameSelect;

const reportedSelect = {
  ...snapshot,
  slug: true,
  name: true,
  reports: {
    orderBy: [{ changedAt: "desc" }, { id: "asc" }],
    select: { reason: true, note: true, madeAt: true, changedAt: true },
  },
} satisfies Prisma.GameSelect;
/** A game with its reports. One whose store is off has a case with none left too, so whoever turned it off there can turn it on again. */
function reportCase(db: Tx, slug: string) {
  return db.game.findFirst({
    where: { slug, OR: [{ reports: { some: {} } }, { storeOff: { isNot: null } }] },
    select: reportedSelect,
  });
}
/** Every reported game as its case reads it, and what the queue says of it. */
async function reportCases(db: Tx, userId: string) {
  const where = { reports: { some: {} } };
  const about = await db.game.findMany({
    where,
    select: { id: true, makerUserId: true, reports: { select: { userId: true, madeAt: true, reason: true } } },
  });
  const games = await db.game.findMany({
    where: { ...where, id: { in: about.map(({ id }) => id) } },
    select: reportedSelect,
  });
  const selves = await selvesOf(userId, db);
  return games.map(game => {
    const { makerUserId, reports } = about.find(({ id }) => id === game.id)!;
    return {
      game,
      own: ownOf({ writer: makerUserId, reporters: reports.map(report => report.userId) }, selves),
      ...waitingSince(reports),
      urgent: isUrgent(reports),
    };
  });
}

/**
 * The ask to look again at one of a game's send-backs that no person has answered. Its subject is the review it is about, so
 * there is one for each decision. An ask about a take-down is answered in the staff's list of asks.
 */
async function openAsk(db: Prisma.TransactionClient, gameId: string) {
  const reviews = await db.gameReview.findMany({ where: { gameId, decision: "sent_back" }, select: { id: true } });
  return db.appeal.findFirst({
    where: { subjectKind: "game", subjectId: { in: reviews.map(({ id }) => id) }, decidedAt: null },
    select: { id: true, userId: true, words: true, firstCallById: true, subjectId: true },
  });
}

/** A person's decision answers the ask, on the day it goes out. The AI decides nothing while one is open. */
async function answerAsk(
  tx: Prisma.TransactionClient,
  { gameId, staffUserId, decision }: { gameId: string; staffUserId: string; decision: Decision["decision"] },
  at: Date,
) {
  const ask = await openAsk(tx, gameId),
    changed = decision === "accepted";
  if (!ask) return;
  const same = staffUserId === ask.firstCallById;
  await tx.appeal.update({
    where: { id: ask.id },
    data: { decision: changed ? "changed" : "kept", decidedById: staffUserId, decidedAt: at, doneAlone: same },
  });
  // Whoever sent it back can still take it down. Nobody looked again then, so nobody is told so: the take-down can be asked about.
  if (same && decision === "taken_down") return;
  await tell(tx, { userId: ask.userId, kind: changed ? "appeal_changed" : "appeal_kept", aboutGame: true, at });
}

/** Whether no person made the last call on a game: Ruken AI or the review job did. Its review names the first of the staff, who didn't. */
export const calledByNobody = async (db: Tx, gameId: string) =>
  ["ai", "system"].includes(
    (await newestActor(db, { subjectKind: "game", subjectId: gameId }, [
      "game.let_in",
      "game.send_back",
      "game.take_down",
      "report.game.take_down",
    ])) ?? "person",
  );

type Newest = { decision: Decision["decision"]; parts: { part: string }[] };
/**
 * Whether the newest decision on a game can be asked about: it was taken down, or sent back and nothing has been sent since.
 * A new picture for the game's page was deleted when it was sent back, so there is nothing left to look at.
 */
export const askable = (game: { state: string; pendingSince: Date | null }, { decision, parts }: Newest) =>
  decision === "taken_down"
    ? game.state === "taken_down"
    : decision === "sent_back" &&
      !game.pendingSince &&
      ["live", "sent_back"].includes(game.state) &&
      !parts.some(({ part }) => part === "page_look");

/** Whose case a game is. Who sent it back counts for letting it in and sending it back, and who reported it for its reports and for taking it down. */
export async function whoseGame(db: Tx, where: Prisma.GameWhereUniqueInput): Promise<{ check: Whose; down: Whose }> {
  const { id, makerUserId, reports } = await db.game.findUniqueOrThrow({
    where,
    select: { id: true, makerUserId: true, reports: { select: { userId: true } } },
  });
  return {
    check: { writer: makerUserId, reporters: [], first: (await openAsk(db, id))?.firstCallById },
    down: { writer: makerUserId, reporters: reports.map(({ userId }) => userId) },
  };
}

/** `on` is `down` when its reports are decided, or it is taken down. */
const pressOn = async (tx: Tx, by: Decider, id: string, on: "check" | "down") =>
  decided(tx, by, (await whoseGame(tx, { id }))[on]);

async function taken(db: Tx, day: Date) {
  const yeses = await db.gameReview.findMany({
    where: { goesOutOn: day, decision: "accepted", outcome: null },
    select: { pullId: true, decidedAt: true, game: { select: snapshot } },
  });
  return yeses.filter(review => !lapsed(review, review.game)).length;
}

async function firstGameStaff(db: Prisma.TransactionClient) {
  const row = await db.staffAssignment.findFirst({
    where: { role: { in: [...GAME_STAFF_ROLES] } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { userId: true },
  });
  return row?.userId ?? null;
}

/** Games whose extras, achievements and versions nobody checks: their makers can't change them either. */
const OFF_RUKEN = ["taken_down", "thrown_away"] as const;
const unchecked = { state: "waiting" as const, game: { state: { notIn: [...OFF_RUKEN] } } };
type HeldListing = { code: string; state: string; version: number; sentAt: Date };
/** What a maker is working on, with its game held and then itself, or null when it is gone. A maker's change holds the game first too. */
async function holdListing(tx: Tx, id: string) {
  const find = { where: { id }, select: { gameId: true } } as const,
    extra = await tx.extraDraft.findUnique(find),
    award = extra ? null : await tx.achievementDraft.findUnique(find);
  const edition = extra || award ? null : await tx.gameEdition.findUnique(find),
    kind: ListingKind = extra ? "extra" : award ? "achievement" : edition ? "edition" : "language";
  const gameId = (extra ?? award ?? edition ?? (await tx.languageDraft.findUnique(find)))?.gameId;
  if (!gameId) return null;
  const [game] = await tx.$queryRaw<
    { state: string; makerUserId: string }[]
  >`SELECT state::text, "makerUserId" FROM "Game" WHERE id = ${gameId} FOR UPDATE`;
  const [draft] = extra
    ? await tx.$queryRaw<
        HeldListing[]
      >`SELECT code, state::text, version, "sentAt" FROM "ExtraDraft" WHERE id = ${id} FOR UPDATE`
    : kind === "language"
      ? await tx.$queryRaw<
          HeldListing[]
        >`SELECT code, state::text, version, "sentAt" FROM "LanguageDraft" WHERE id = ${id} FOR UPDATE`
      : edition
        ? await tx.$queryRaw<
            HeldListing[]
          >`SELECT code, state::text, version, "sentAt" FROM "GameEdition" WHERE id = ${id} FOR UPDATE`
        : await tx.$queryRaw<
            HeldListing[]
          >`SELECT code, state::text, version, "sentAt" FROM "AchievementDraft" WHERE id = ${id} FOR UPDATE`;
  return game && draft
    ? {
        ...draft,
        kind,
        gameId,
        writer: game.makerUserId,
        waits: draft.state === "waiting" && !OFF_RUKEN.some(state => state === game.state),
      }
    : null;
}

/** The same, once it is known that this person may answer about it and that it is the one they looked at. */
async function answering(tx: Tx, by: Decider, id: string, seen: number) {
  const { checks } = pickMakerWords(asked()),
    held = await holdListing(tx, id);
  if (!held) throw new GameError(checks.changed, 409);
  const press = await decided(tx, by, { writer: held.writer, reporters: [] });
  // Their own answers as a missing one does.
  if (!press) throw new GameError(checks.missing, 404);
  // Its maker took it back, or someone else answered first.
  if (!held.waits) throw new GameError(checks.changed, 409);
  if (seen !== held.version) throw new GameError(pickSellingWords(asked()).check.old, 409);
  return { ...held, press };
}

/** When what waits in a game was sent in or last changed. A person plays it as it was then. */
export const sentOrChanged = ({ pendingSince, changedAt }: { pendingSince: Date | null; changedAt: Date | null }) =>
  new Date(Math.max(Number(pendingSince), Number(changedAt)));

const pullToPlay = { select: { id: true, connectHosts: true } } as const;
const playable = {
  publicId: true,
  pendingSince: true,
  pullProblem: true,
  pendingPull: pullToPlay,
  livePull: pullToPlay,
} as const satisfies Prisma.GameSelect;
/**
 * The version a checker plays an extra or an achievement in: the live one, where a yes puts it out at once, or the one that waits
 * for a check while there is none. `hasPlayable` asks the same.
 */
const versionToPlay = ({
  pendingSince,
  pullProblem,
  pendingPull,
  livePull,
}: Prisma.GameGetPayload<{ select: typeof playable }>) =>
  livePull ?? (pendingSince && !pullProblem ? pendingPull : null);

const sold = { kind: true, name: true, says: true, priceCents: true, pictureKey: true, lastDay: true } as const;
const listed = ({
  kind,
  name,
  says,
  priceCents,
  pictureKey,
  lastDay,
}: Prisma.ExtraDraftGetPayload<{ select: typeof sold }>) => ({
  kind,
  name: name!,
  says: says!,
  priceCents: priceCents!,
  picture: pictureKey && "/media/" + pictureKey,
  lastDay: lastDay && lastDay.toISOString().slice(0, 10),
});
const languageName = (code: string) => `${englishName(code)} (${nativeName(code)})`;
const spoken = {
  id: true,
  code: true,
  version: true,
  lines: true,
  language: { select: { words: true } },
  game: { select: { slug: true, name: true, makerUserId: true, maker: { select: { name: true } } } },
} as const satisfies Prisma.LanguageDraftSelect;
/** What its checker reads of a language: its name, and each line that is new beside its English. */
const readLanguage = ({ code, lines, language }: Prisma.LanguageDraftGetPayload<{ select: typeof spoken }>) => ({
  name: languageName(code),
  lines: changedPairs(
    (lines as unknown as DraftLine[]).flatMap(({ from, to }) => (to === null ? [] : [{ from, to }])),
    (language?.words ?? []) as unknown as Pair[],
  ),
});
/** Every language of one game that waits, the oldest first, and who wrote them, or null when none does. */
async function waitingLanguages(db: Tx, slug: string): Promise<{ view: LanguagesToCheck; writer: string } | null> {
  const drafts = await db.languageDraft.findMany({
      where: { ...unchecked, game: { ...unchecked.game, slug } },
      select: spoken,
      orderBy: [{ sentAt: "asc" }, { id: "asc" }],
    }),
    game = drafts[0]?.game;
  return game
    ? {
        writer: game.makerUserId,
        view: {
          game: { slug: game.slug, name: game.name },
          maker: game.maker.name,
          languages: drafts.map(draft => ({
            id: draft.id,
            code: draft.code,
            version: draft.version,
            ...readLanguage(draft),
          })),
        },
      }
    : null;
}
/** A language that waits, as its checker reads it. No version of the game has to be there, because nobody plays a language. */
async function waitingLanguage(db: Tx, id: string): Promise<{ view: ListingToCheck; writer: string } | null> {
  const draft = await db.languageDraft.findFirst({ where: { id, ...unchecked }, select: spoken });
  if (!draft) return null;
  const {
      code,
      version,
      game: { slug, name, makerUserId: writer, maker },
    } = draft,
    asked = readLanguage(draft);
  return {
    writer,
    view: {
      id,
      code,
      version,
      game: { slug, name },
      maker: maker.name,
      plays: null,
      stop: null,
      kind: "language",
      asked,
      out: draft.language && { name: asked.name },
      off: false,
    },
  };
}

const editionFiles = {
  select: {
    ...pullToPlay.select,
    totalBytes: true,
    scan: { select: { flags: true, outsideHosts: true, unlistedHosts: true } },
  },
} as const;
const { ages } = pickWords("en").gamePage;
/** The same for a version players pick. It is played as itself, so it needs no version of the game to be tried in. */
async function waitingEdition(db: Tx, id: string): Promise<{ view: ListingToCheck; writer: string } | null> {
  const edition = await db.gameEdition.findFirst({
    where: { id, ...unchecked },
    include: {
      newPull: editionFiles,
      livePull: editionFiles,
      game: { select: { slug: true, name: true, makerUserId: true, maker: { select: { name: true } } } },
    },
  });
  const pull = edition?.newPull ?? edition?.livePull;
  if (!edition?.ageRating || !pull) return null;
  const {
    code,
    version,
    name,
    line,
    ageRating,
    repoFullName,
    repoBranch,
    zipName,
    newPullId,
    liveName,
    liveLine,
    liveAge,
    game: { makerUserId: writer, maker, ...game },
  } = edition;
  return {
    writer,
    view: {
      id,
      code,
      version,
      game,
      maker: maker.name,
      plays: newPullId ? "waiting" : "live",
      stop: null,
      off: false,
      kind: "edition",
      asked: { name, says: line, age: ages[ageRating] },
      out: liveAge && { name: liveName!, says: liveLine!, age: ages[liveAge] },
      files: {
        from: zipName ?? [repoFullName, repoBranch].filter(Boolean).join(" · "),
        bytes: Number(pull.totalBytes),
        flags: pull.scan?.flags ?? null,
        fresh: !!newPullId,
        outside: pull.scan?.outsideHosts ?? [],
        unlisted: pull.scan?.unlistedHosts ?? [],
        content: contentLine(edition.contentAnswers as unknown as ContentAnswers, edition.contentNote ?? ""),
      },
    },
  };
}

/** One that waits for a check, and who made it. Null once it doesn't. */
async function waitingListing(
  db: Tx,
  id: string,
  today: string,
): Promise<{ view: ListingToCheck; writer: string } | null> {
  const where = { id, ...unchecked },
    said = { title: true, description: true, hidden: true } as const;
  const drafted = {
    code: true,
    version: true,
    game: { select: { ...playable, slug: true, name: true, makerUserId: true, maker: { select: { name: true } } } },
  } as const;
  const extra = await db.extraDraft.findFirst({
    where,
    select: { ...drafted, ...sold, extra: { select: { ...sold, offAt: true } } },
  });
  const award = extra
    ? null
    : await db.achievementDraft.findFirst({ where, select: { ...drafted, ...said, achievement: { select: said } } });
  const draft = extra ?? award;
  if (!draft) return (await waitingEdition(db, id)) ?? waitingLanguage(db, id);
  const { slug, name, makerUserId: writer, maker, livePull } = draft.game,
    stop = versionToPlay(draft.game) ? null : ("no_game" as const);
  const about = {
    id,
    code: draft.code!,
    version: draft.version,
    game: { slug, name },
    maker: maker.name,
    plays: stop ? null : livePull ? ("live" as const) : ("waiting" as const),
  };
  if (extra) {
    const asked = listed(extra),
      over = !!asked.lastDay && asked.lastDay < today;
    return {
      writer,
      view: {
        ...about,
        kind: "extra",
        asked,
        out: extra.extra && listed(extra.extra),
        off: !!extra.extra?.offAt,
        stop: over ? "over" : stop,
      },
    };
  }
  const read = ({ title, description, hidden }: { title: string; description: string | null; hidden: boolean }) => ({
    name: title,
    how: description!,
    secret: hidden,
  });
  return {
    writer,
    view: {
      ...about,
      kind: "achievement",
      asked: read(award!),
      out: award!.achievement && read(award!.achievement),
      off: false,
      stop,
    },
  };
}

/** Whether this person played an extra, an achievement or a version that waits, from its own page since it was sent. */
async function playedListing(db: Tx, actorId: string, id: string) {
  const find = { where: { id }, select: { gameId: true, sentAt: true } } as const;
  const sent =
    (await db.extraDraft.findUnique(find)) ??
    (await db.achievementDraft.findUnique(find)) ??
    (await db.gameEdition.findUnique(find));
  return !!sent?.sentAt && playedBy(db, actorId, sent.sentAt, sent.gameId, id);
}

/** Every extra, achievement, language and version that waits for a check, the oldest first. One that was sent is whole. */
async function waitingListings(db: Tx): Promise<WaitingListing[]> {
  const drafted = {
    id: true,
    version: true,
    sentAt: true,
    game: { select: { slug: true, name: true, maker: { select: { name: true } } } },
  } as const;
  const extras = await db.extraDraft.findMany({ where: unchecked, select: { ...drafted, name: true, extraId: true } });
  const awards = await db.achievementDraft.findMany({
    where: unchecked,
    select: { ...drafted, title: true, achievementId: true },
  });
  const languages = await db.languageDraft.findMany({
    where: unchecked,
    select: { ...drafted, code: true, languageId: true },
  });
  const editions = await db.gameEdition.findMany({
    where: unchecked,
    select: { ...drafted, name: true, livePullId: true },
  });
  return [
    ...editions.map(({ livePullId, ...draft }) => ({ ...draft, kind: "edition" as const, change: !!livePullId })),
    ...extras.map(({ name, extraId, ...draft }) => ({
      ...draft,
      kind: "extra" as const,
      name: name!,
      change: !!extraId,
    })),
    ...awards.map(({ title, achievementId, ...draft }) => ({
      ...draft,
      kind: "achievement" as const,
      name: title,
      change: !!achievementId,
    })),
    ...languages.map(({ code, languageId, ...draft }) => ({
      ...draft,
      kind: "language" as const,
      name: languageName(code),
      change: !!languageId,
    })),
  ]
    .map(({ sentAt, game: { maker, ...game }, ...draft }) => ({
      ...draft,
      game,
      maker: maker.name,
      since: sentAt!.toISOString(),
    }))
    .sort((a, b) => a.since.localeCompare(b.since) || a.id.localeCompare(b.id));
}

/**
 * A maker's extras, achievements, languages or versions, each with why a person at Ruken sent it back, or null. The reason stands while they work on it,
 * until they send that one again. It is found by the id its maker sees: the one that is out, or the new one's own.
 */
export async function withReasons<T extends { id: string }>(
  game: Pick<MakerGame, "id" | "name">,
  rows: T[],
): Promise<(T & { why: string | null })[]> {
  const back = await prisma().$queryRaw<{ id: string; kind: ListingKind; reasons: string[]; note: string | null }[]>`
    SELECT coalesce(d."extraId", d.id) AS id, c.kind::text, c.reasons, c.note
    FROM "ListingCheck" c JOIN "ExtraDraft" d ON d.id = c."listingId" AND d.version = c.version
    WHERE c."gameId" = ${game.id} AND c.decision = 'sent_back'
    UNION ALL SELECT coalesce(d."achievementId", d.id), c.kind::text, c.reasons, c.note
    FROM "ListingCheck" c JOIN "AchievementDraft" d ON d.id = c."listingId" AND d.version = c.version
    WHERE c."gameId" = ${game.id} AND c.decision = 'sent_back'
    UNION ALL SELECT coalesce(d."languageId", d.id), c.kind::text, c.reasons, c.note
    FROM "ListingCheck" c JOIN "LanguageDraft" d ON d.id = c."listingId" AND d.version = c.version
    WHERE c."gameId" = ${game.id} AND c.decision = 'sent_back'
    UNION ALL SELECT d.id, c.kind::text, c.reasons, c.note
    FROM "ListingCheck" c JOIN "GameEdition" d ON d.id = c."listingId" AND d.version = c.version
    WHERE c."gameId" = ${game.id} AND c.decision = 'sent_back'`;
  const whys = new Map(back.map(({ id, kind, reasons, note }) => [id, listingWhy(kind, reasons, note, game.name)]));
  return rows.map(row => ({ ...row, why: whys.get(row.id) ?? null }));
}

export function checksRepository(clock: Clock, db = prisma()) {
  const now = () => new Date(clock.epochMs());
  function store(tx: Tx) {
    const games = gamesRepository(db, tx);
    return {
      async lock(id: string) {
        const [game] = await tx.$queryRaw<
          (ReviewSnapshot & { adults: boolean })[]
        >`SELECT id, state::text, "pendingPullId",
          "pendingSince", "livePullId", "changedAt", COALESCE("heldAgeRating", "ageRating") IS NOT DISTINCT FROM 'age_18' AS adults
          FROM "Game" WHERE id = ${id} FOR UPDATE`;
        return game ?? null;
      },
      async reportCase(slug: string, id: string) {
        await tx.$queryRaw`SELECT id FROM "GameReport" WHERE "gameId" = ${id} FOR UPDATE`;
        return reportCase(tx, slug);
      },
      async closeReports(gameId: string, outcome: "left_up" | "taken_down", at: Date, makerUserId?: string) {
        const reporters = await tx.gameReport.findMany({ where: { gameId }, select: { userId: true } });
        await recordOutcomes(
          tx,
          reporters.map(r => r.userId),
          "game",
          outcome,
          at,
          makerUserId,
        );
        return (await tx.gameReport.deleteMany({ where: { gameId } })).count;
      },
      game: (id: string) => tx.game.findUnique({ where: { id }, select: details }),
      taken: (day: Date) => taken(tx, day),
      owns: games.ownsPull,
      apply: (id: string, decision: Decision) => applyDecision(id, decision, clock, games),
      async review(
        data: {
          gameId: string;
          staffUserId: string;
          pullId: string;
          decision: Decision["decision"];
          decidedAt: Date;
          goesOutOn: Date | null;
          wasUp: boolean | null;
        },
        parts: Fix[],
      ) {
        await tx.gameReview.create({ data: { ...data, parts: { create: parts } } });
        if (!data.goesOutOn) await answerAsk(tx, data, now());
      },
      /** Who stands on a decision no person made, when this game is still nobody's: no person has opened it or been asked about it. */
      async nobodys(gameId: string, since: Date) {
        return (await openedSince(tx, gameId, since)) || (await openAsk(tx, gameId)) ? null : firstGameStaff(tx);
      },
      alreadySent: async (day: Date) => !!(await tx.decisionDay.count({ where: { day } })),
      // Its games are locked one by one in this order, by id as a deletion locks its maker's, so the two never wait for each other.
      due: (day: Date) =>
        tx.gameReview.findMany({
          where: { goesOutOn: day, outcome: null },
          orderBy: [{ gameId: "asc" }, { decidedAt: "asc" }],
          select: {
            id: true,
            gameId: true,
            decision: true,
            pullId: true,
            decidedAt: true,
            parts: { select: { part: true } },
          },
        }),
      async recordOutcome(reviewId: string, result: "applied" | "lapsed") {
        const { review } = await tx.decisionOutcome.create({
          data: { reviewId, result },
          select: { review: { select: { gameId: true, staffUserId: true, decision: true } } },
        });
        if (result === "applied") await answerAsk(tx, review, now());
      },
      record: (line: NewLine) => appendRecord(tx, line),
      playedBy: (userId: string, gameId: string, since: Date) => playedBy(tx, userId, since, gameId),
      pressOn: (by: Decider, id: string, on: "check" | "down") => pressOn(tx, by, id, on),
      async recordDay(day: Date, seats: number) {
        await tx.decisionDay.create({ data: { day, seats, wentOutAt: now() } });
      },
    } satisfies DayStore & Record<string, unknown>;
  }
  return {
    files: (pullId: string) =>
      db.gameFile.findMany({
        where: { pullId },
        orderBy: { path: "asc" },
        select: { path: true, bytes: true },
      }),
    roles: (userId: string) => staffRolesOf(userId, db),
    firstGameStaff: () => firstGameStaff(db),
    grantFirstOwner: (phoneNumber: string | null) =>
      db.$transaction(async tx => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('first-owner', 0))`;
        if (await tx.staffAssignment.count()) return "already_one";
        const user = phoneNumber && (await tx.user.findUnique({ where: { phoneNumber }, select: { id: true } }));
        if (!user) return "no_account";
        await tx.staffAssignment.create({ data: { userId: user.id, role: "owner" } });
        return "granted";
      }),
    /** Runs in a transaction of its own, or in `within`. */
    async locked<T>(work: (rows: ReturnType<typeof store>) => Promise<T>, within?: Tx) {
      const run = async (tx: Tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(7340113)`;
        return work(store(tx));
      };
      return within ? run(within) : db.$transaction(run, { timeout: DECISION_MS });
    },
    /** What a maker says about the send-back they asked about, and whether that was Ruken AI's own. */
    async asked(gameId: string) {
      const ask = await openAsk(db, gameId);
      if (!ask) return null;
      const { decidedAt } = await db.gameReview.findUniqueOrThrow({
        where: { id: ask.subjectId },
        select: { decidedAt: true },
      });
      return { words: ask.words, byAi: await sentBackByAi(db, gameId, decidedAt) };
    },
    askLimit: (userId: string) => appealLimit(userId, clock, db),
    byAi: (gameId: string, at: Date) => sentBackByAi(db, gameId, at),
    /** Where the ask about one decision stands, or null when nobody asked or the call was changed. */
    async askOn(subjectId: string): Promise<Exclude<AppealState, "open"> | null> {
      const ask = await db.appeal.findUnique({
        where: { subjectKind_subjectId: { subjectKind: "game", subjectId } },
        select: { decision: true },
      });
      return !ask || ask.decision === "changed" ? null : (ask.decision ?? "asked");
    },
    /**
     * Asks a different person to look at the game staff or the AI sent back, or staff took down, last. One ask for each
     * decision, ever. A game that was sent back waits again as it is, and a person's decision there is the answer. `seen` is
     * when it last changed as the page that shows someone else's work showed it.
     */
    askAgain: (userId: string, slug: string, words: string, stillOpen: StillOpen, hand?: Hand, seen?: Date | null) =>
      db.$transaction(tx =>
        gamesRepository(db, tx, hand).locked(slug, userId, async store => {
          const game = await ownGameOr404(store, slug, userId),
            refused = () => new GameError(pickMakerWords(asked()).checks.askOnce, 409);
          forOwner(game);
          const last = await tx.gameReview.findFirst({
            where: { gameId: game.id, ...effective },
            orderBy: [{ decidedAt: "desc" }, { createdAt: "desc" }],
            select: { id: true, decision: true, staffUserId: true, parts: { select: { part: true } } },
          });
          if (!last || !askable(game, last)) throw refused();
          const ask = {
            userId,
            subjectKind: "game",
            subjectId: last.id,
            words,
            firstCallById: (await calledByNobody(tx, game.id)) ? null : last.staffUserId,
            askedAt: now(),
          };
          if (!(await keepAppeal(tx, ask))) throw refused();
          if (last.decision !== "sent_back") return;
          if (seen === undefined) await mustLook(store, game);
          else if (+(seen ?? 0) !== +(game.changedAt ?? 0))
            throw new GameError(pickChangesWords(asked()).wrong.changed, 409);
          // One that changed since is a new version, as it is for "Put it back".
          if (game.changedAt) await stillOpen(tx);
          await sendAsIs(store, game, clock);
        }),
      ),
    waitingListings: () => waitingListings(db),
    waitingLanguages: (slug: string) => waitingLanguages(db, slug),
    /** Whether this person opened the game to play it since it was sent in or last changed, which a yes needs. */
    played: (actorId: string, game: { id: string; pendingSince: Date | null; changedAt: Date | null }) =>
      playedBy(db, actorId, sentOrChanged(game), game.id),
    playedListing: (actorId: string, id: string) => playedListing(db, actorId, id),
    waitingListing: (id: string) => waitingListing(db, id, chicagoDayOf(clock.epochMs())),
    /**
     * A pass to play the game with what waits in it, made with its line, on the version its checker looks at. The line is about
     * what waits. It is about the game when its own waiting version is played, so the AI's call on that sees a person opened it.
     */
    lookListing: (by: Decider, id: string, version: number, play: Parameters<typeof reviewLook>[0], runs?: boolean) =>
      db.$transaction(async tx => {
        const { kind, gameId, press } = await answering(tx, by, id, version),
          at = now();
        const game = await tx.game.findUniqueOrThrow({ where: { id: gameId }, select: playable });
        const edition =
          kind === "edition"
            ? await tx.gameEdition.findUniqueOrThrow({
                where: { id },
                select: { newPull: pullToPlay, livePull: pullToPlay },
              })
            : null;
        const pull = edition ? (edition.newPull ?? edition.livePull) : versionToPlay(game);
        if (!pull) throw new GameError(pickSellingWords(asked()).check.noGame, 409);
        const made = await reviewLook(
          play,
          by.actorId,
          { id: gameId, publicId: game.publicId },
          pull,
          +at,
          playRepository(tx as PrismaClient),
          runs,
        );
        if (made?.url)
          await appendRecord(tx, {
            actor: "person",
            ...press,
            at,
            room: "games",
            ...(edition || game.livePull
              ? { action: "listing.look", subjectKind: kind, subjectId: id }
              : { action: "game.look", subjectKind: "game", subjectId: gameId, detail: { listing: id } }),
          });
        return made;
      }),
    /**
     * One answer about an extra, an achievement, a language or a version, on the version its checker looked at. The answer, what it changes and its line
     * are kept together or not at all. Answers a picture whose file can go. `earns` is whether an achievement can be earned here.
     */
    decideListing: (by: Decider, id: string, call: ListingCall, earns: boolean) =>
      db.$transaction(
        async tx => {
          const { kind, gameId, code, version, sentAt, press } = await answering(tx, by, id, call.version);
          // A person plays everything that gets in, and reads a language, which no game shows.
          if (call.decision === "accepted" && kind !== "language") {
            if (kind === "achievement" && !earns) throw new GameError(pickSellingWords(asked()).check.closed);
            if (kind !== "edition" && !(await hasPlayable(tx, gameId)))
              throw new GameError(pickSellingWords(asked()).check.noGame);
            if (!(await playedBy(tx, by.actorId, sentAt, gameId, id)))
              throw new GameError(pickMakerWords(asked()).checks.unplayed);
          }
          const reasons = call.decision === "sent_back" ? call.reasons : [],
            note = (call.decision === "sent_back" && call.note?.trim()) || null;
          const problem = call.decision === "sent_back" && sendBackProblem(kind, reasons, note);
          if (problem) throw new GameError(problem);

          const at = now(),
            about = { gameId, kind, listingId: id, code, version };
          await tx.listingCheck.create({
            data: { ...about, decision: call.decision, reasons, note, byId: press.actorId, at },
          });
          let unused: string | null = null;
          if (call.decision === "sent_back") {
            const back = { where: { id }, data: { state: "sent_back" as const } };
            await (kind === "extra"
              ? tx.extraDraft.update(back)
              : kind === "language"
                ? tx.languageDraft.update(back)
                : kind === "edition"
                  ? tx.gameEdition.update(back)
                  : tx.achievementDraft.update(back));
          } else if (kind === "extra") unused = await acceptExtra(tx, id, at);
          else if (kind === "language") await acceptLanguage(tx, id, at);
          else if (kind === "edition") await acceptEdition(tx, id, at, clock);
          else await acceptAchievement(tx, id, at);
          // Each reason is a code. Words staff wrote for the maker stay with the answer.
          await appendRecord(tx, {
            actor: "person",
            ...press,
            at,
            action: call.decision === "accepted" ? "listing.accept" : "listing.send_back",
            room: "games",
            subjectKind: kind,
            subjectId: id,
            detail: reasons.length ? Object.fromEntries(reasons.map(reason => [reason, true])) : undefined,
          });
          return unused;
        },
        { timeout: DECISION_MS },
      ),
    whoseGame: (slug: string) => whoseGame(db, { slug }),
    /** A pass to play what waits, made with its line. It holds the game, so the AI's own call on it sees that a person opened it. */
    look: (
      by: Decider | null,
      lineFor: (press: Press | null) => NewLine,
      runs: boolean,
      ...[play, userId, game, pull, at]: Parameters<typeof reviewLook>
    ) =>
      db.$transaction(async tx => {
        await tx.$queryRaw`SELECT id FROM "Game" WHERE id = ${game.id} FOR UPDATE`;
        const line = lineFor(by && (await pressOn(tx, by, game.id, "check")));
        const made = await reviewLook(play, userId, game, pull, at, playRepository(tx as PrismaClient), runs);
        if (made?.url) await appendRecord(tx, line);
        return made;
      }),
    limit: (userId: string) => actionLimit(createRateLimiter(db, clock), userId),
    sentDays: () => db.decisionDay.findMany({ select: { day: true } }),
    taken: (day: Date) => taken(db, day),
    /** The games somebody can decide. One whose newest files didn't copy waits for its maker first. */
    waiting: () =>
      db.game.findMany({
        where: {
          state: { in: ["waiting", "live"] },
          pendingSince: { not: null },
          pendingPullId: { not: null },
          pullProblem: null,
        },
        orderBy: [{ pendingSince: "asc" }, { id: "asc" }],
        select: {
          ...standing,
          maker: { select: { name: true } },
          pendingPull: { select: { scan: { select: { flags: true } } } },
        },
      }),
    game: (slug: string) => db.game.findUnique({ where: { slug }, select: details }),
    reportCase: (slug: string) => reportCase(db, slug),
    reportCases: (userId: string) => reportCases(db, userId),
    reports: () => createReports(reportRepository(clock, db), clock).forReview(),
    async playedSeconds(gameId: string) {
      const sessions = await db.playSession.findMany({
        where: { gameId },
        select: { startedAt: true, beats: { select: { receivedAt: true, attentive: true } } },
      });
      return Math.floor(
        sessions.reduce(
          (sum, s) =>
            sum +
            countedMs(
              +s.startedAt,
              s.beats.map(b => ({ atMs: +b.receivedAt, attentive: b.attentive })),
            ),
          0,
        ) / 1000,
      );
    },
    async acceptance() {
      const since = new Date(clock.epochMs() - ACCEPTANCE_DAYS * 86400000);
      const [row] = await db.$queryRaw<{ decided: number; accepted: number }[]>`
        SELECT count(*)::int AS decided, (count(*) FILTER (WHERE accepted))::int AS accepted
        FROM (
          SELECT min(coalesce(d."wentOutAt", r."decidedAt")) AS first, bool_or(r.decision = 'accepted') AS accepted
          FROM "GameReview" r LEFT JOIN "DecisionOutcome" o ON o."reviewId" = r.id
          LEFT JOIN "DecisionDay" d ON d.day = r."goesOutOn"
          WHERE (r."goesOutOn" IS NULL OR o.result = 'applied') AND r.decision <> 'taken_down'
            AND coalesce(d."wentOutAt", r."decidedAt") <= ${now()}
          GROUP BY r."gameId"
        ) games WHERE first >= ${since}`;
      return row!;
    },
    makerState: (makerUserId: string, slug: string) =>
      db.game.findFirst({
        where: { makerUserId, slug, state: { not: "thrown_away" } },
        select: {
          ...snapshot,
          name: true,
          acceptedSeenAt: true,
          toFix: true,
          releasedAt: true,
          stateReason: true,
          reviews: {
            where: effective,
            orderBy: [{ decidedAt: "desc" }, { createdAt: "desc" }],
            take: 1,
            select: {
              id: true,
              decision: true,
              decidedAt: true,
              goesOutOn: true,
              parts: { select: { part: true, reason: true, note: true } },
            },
          },
          _count: { select: { reviews: { where: { ...effective, decision: "accepted" } } } },
        },
      }),
    acceptedCount: (goesOutOn: Date) =>
      db.gameReview.count({
        where: { decision: "accepted", goesOutOn, outcome: { result: "applied" } },
      }),
    markAcceptedSeen: (userId: string, slug: string) =>
      db.$transaction(async tx => {
        const games = gamesRepository(db, tx);
        await games.locked(slug, userId, async store => {
          const game = await tx.game.findFirst({
            where: { slug, makerUserId: userId, state: "live", acceptedSeenAt: null },
            select: { id: true },
          });
          if (game) await store.save(game.id, { acceptedSeenAt: now() });
        });
      }),
  };
}
