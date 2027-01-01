import { prisma } from "../../lib/server/db.ts";
import { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import { systemClock } from "../../lib/clock.ts";
import { isUnrealEngine, UNREAL_FOLDER } from "../../lib/files/unreal.ts";
import { FACE, faceOf } from "../accounts/accounts.ts";
import { ladderFolderOf, visibleAges, testPlayPullId } from "../games/games.ts";
import { stricter } from "./may-play.ts";
import type { PlayRepository } from "./ports.ts";

const hosts = { select: { id: true, connectHosts: true } } as const;

export const playLimiter = () => createRateLimiter(prisma(), systemClock);

const VERSION = { adults: true, ageRating: true, liveAge: true, newPull: hosts, livePull: hosts } as const;
type Version = Prisma.GameEditionGetPayload<{ select: typeof VERSION }>;

/**
 * A version's own files and age, on the game they are of. Someone the game itself isn't for can't play a version of it either, and a
 * try link opens the game's own newest files, never a version nobody checked.
 */
function ofVersion({ adults, ageRating, liveAge, newPull, livePull }: Version, ofGame: Version["ageRating"]) {
  return {
    livePullId: livePull?.id ?? null,
    ageRating: stricter(ofGame ?? "age_3", liveAge ?? (adults ? "age_18" : ageRating)),
    heldAgeRating: null,
    testPullId: (newPull ?? livePull)?.id ?? null,
    testSentBack: true,
    connectHosts: livePull?.connectHosts ?? [],
    waitingHosts: newPull?.connectHosts,
  };
}

export function playRepository(db = prisma(), follow?: (at: Date) => Prisma.Sql): PlayRepository {
  return {
    async gameBySlug(slug, version) {
      const game = await db.game.findUnique({
        where: { slug },
        select: {
          name: true,
          controls: true,
          maker: { select: { name: true, ...FACE } },
          clips: {
            where: { encodedAt: { not: null }, ladder: { isEmpty: false } },
            select: { shape: true, key: true, ladder: true },
          },
          id: true,
          publicId: true,
          state: true,
          livePullId: true,
          ageRating: true,
          releasedAt: true,
          pendingPullId: true,
          heldAgeRating: true,
          pendingPull: {
            select: {
              gameId: true,
              connectHosts: true,
              reviews: { where: { decision: "sent_back" }, take: 1, select: { id: true } },
            },
          },
          pulls: {
            where: { editionId: null },
            orderBy: [{ pulledAt: "desc" }, { id: "desc" }],
            take: 1,
            select: { id: true, connectHosts: true },
          },
          freeToPlay: true,
          makerUserId: true,
          livePull: { select: { gameId: true, connectHosts: true } },
        },
      });
      if (
        !game ||
        (game.livePull && game.livePull.gameId !== game.id) ||
        (game.pendingPull && game.pendingPull.gameId !== game.id)
      )
        return null;
      const { livePull, pendingPull, pendingPullId, pulls, name, maker, controls, clips, ...details } = game;
      const edition = version
        ? await db.gameEdition.findFirst({
            where: { gameId: game.id, code: version, goneAt: null },
            select: VERSION,
          })
        : null;
      if (version && !edition) return null;
      const preview = {
        id: game.id,
        slug,
        name,
        maker: game.makerUserId === "ruken-custodian" ? "Ruken" : (maker.makerPage?.name ?? maker.name),
        makerPhoto: faceOf(maker, systemClock),
        controls,
        clips: clips.map(({ shape, key, ladder }) => {
          const folder = "/media/" + ladderFolderOf(key);
          return { shape, poster: folder + "poster.jpg", src: folder + String(ladder[0]) + ".mp4" };
        }),
      };
      if (edition) return { ...details, preview, ...ofVersion(edition, details.ageRating) };
      const testPullId = testPlayPullId({
        state: game.state,
        livePullId: game.livePullId,
        pendingPullId,
        newestPullId: pulls[0]?.id ?? null,
      });
      return {
        ...details,
        preview,
        testPullId,
        testSentBack: !!pendingPull?.reviews.length,
        connectHosts: livePull?.connectHosts ?? [],
        waitingHosts: pendingPull?.connectHosts ?? pulls[0]?.connectHosts,
      };
    },
    reusablePass(owner, through) {
      return db.playPass.findFirst({
        where: { ...owner, expiresAt: { gte: through } },
        orderBy: { expiresAt: "desc" },
        select: { id: true, expiresAt: true },
      });
    },
    async addPass(data) {
      await db.playPass.create({ data });
    },
    async usesThreads(pullId) {
      const files = await db.gameFile.findMany({
        where: { pullId, path: { contains: UNREAL_FOLDER, endsWith: ".wasm" } },
        select: { path: true },
      });
      return files.some(({ path }) => isUnrealEngine(path));
    },
    async addSession(data) {
      await db.playSession.create({ data });
    },
    session(id) {
      return db.playSession.findUnique({
        where: { id },
        select: { tokenHash: true, startedAt: true, gameId: true, userId: true, basis: true },
      });
    },
    appendBeat(data, minimumGapMs) {
      return db.$transaction(async tx => {
        // Serialize simultaneous beacons for the same session without updating any history. A game can be open from before
        // its player was suspended, so the same read asks that too, as `heldAt` in accounts does.
        const [session] = await tx.$queryRaw<{ held: boolean; follow: boolean }[]>(Prisma.sql`
          SELECT EXISTS (SELECT 1 FROM "AccountHold" h WHERE h."userId" = s."userId" AND h."liftedAt" IS NULL
            AND (h.until IS NULL OR h.until > ${data.receivedAt})) AS held, (${follow?.(data.receivedAt) ?? false})::boolean AS follow
          FROM "PlaySession" s WHERE s.id = ${data.sessionId} FOR UPDATE OF s`);
        if (session?.held) return "over";
        const last = await tx.playBeat.findFirst({
          where: { sessionId: data.sessionId },
          orderBy: { receivedAt: "desc" },
          select: { receivedAt: true },
        });
        if (last && data.receivedAt.getTime() - last.receivedAt.getTime() < minimumGapMs) return "too_soon";
        await tx.playBeat.create({ data });
        return follow && session?.follow === true ? "follow" : "recorded";
      });
    },
    async reportBroken(viewer, gameId, now) {
      const { userId } = viewer;
      const game = await db.game.findFirst({
        where: { id: gameId, state: "live", ageRating: { in: visibleAges(viewer) }, livePullId: { not: null } },
        select: { id: true },
      });
      if (!game) return false;
      const report = { reason: "broken", note: null, changedAt: now } as const;
      await db.gameReport.upsert({
        where: { userId_gameId: { userId, gameId } },
        create: { userId, gameId, madeAt: now, ...report },
        update: report,
      });
      return true;
    },
  };
}

export function playedSessions(userId: string, gameId?: string) {
  return prisma().playSession.findMany({
    where: { userId, gameId, basis: { notIn: ["own_game", "staff"] } },
    select: { gameId: true, basis: true, startedAt: true, beats: { select: { receivedAt: true, attentive: true } } },
    orderBy: [{ startedAt: "desc" }, { id: "desc" }],
  });
}

/** A beat has its time before it has its number, and may wait for the database in between. It never waits this long, as a wait is over after 10 seconds. */
const LATE_MS = 60_000;

/**
 * How many people played each game between two times, for each game with `least` or more. A small number never leaves the database.
 * Someone with two pages open is one person, and one who looked away, staff, the maker and testers aren't counted. A tester's play of a
 * free game is saved as a free one, so a play that began before the game was out isn't counted either: nobody else could open it.
 *
 * It reads back from the newest beat, and beats are numbered as they come. So it costs what was played in the last minutes, never what was
 * played in the day, and it needs no index that isn't there. The number to stop at is asked for first, as the database then knows how
 * little it has to read. Each play that is open is one look-up, and its game is another.
 */
export async function peoplePlaying({ from, to }: { from: Date; to: Date }, least: number) {
  const [before] = await prisma().$queryRaw<{ id: bigint }[]>`
    SELECT id FROM "PlayBeat" WHERE "receivedAt" <= ${new Date(from.getTime() - LATE_MS)} ORDER BY id DESC LIMIT 1`;
  return prisma().$queryRaw<{ gameId: string; people: number }[]>`
    SELECT s."gameId", count(DISTINCT s."userId")::int AS people
    FROM (SELECT DISTINCT b."sessionId" FROM "PlayBeat" b
      WHERE b.id > ${before?.id ?? 0n} AND b."receivedAt" > ${from} AND b."receivedAt" <= ${to} AND b.attentive) here
    CROSS JOIN LATERAL (SELECT p."gameId", p."userId" FROM "PlaySession" p JOIN "Game" g ON g.id = p."gameId"
      WHERE p.id = here."sessionId" AND p.basis IN ('member', 'free_game') AND (g."releasedAt" IS NULL OR g."releasedAt" <= p."startedAt") LIMIT 1) s
    GROUP BY s."gameId" HAVING count(DISTINCT s."userId") >= ${least}::int`;
}

/** Whether a game's maker shows how many play it. */
export const pulseOn = async (gameId: string) =>
  (await prisma().gamePulse.findUnique({ where: { gameId }, select: { gameId: true } })) !== null;

/** Shows how many play a game, or stops. The same twice is the same as once. */
export async function setPulse(gameId: string, on: boolean, at: Date) {
  if (on) await prisma().gamePulse.createMany({ data: [{ gameId, at }], skipDuplicates: true });
  else await prisma().gamePulse.deleteMany({ where: { gameId } });
}
