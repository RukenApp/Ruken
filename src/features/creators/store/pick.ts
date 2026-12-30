import { systemClock, type Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { heldAt, type Viewer } from "../../accounts/accounts.ts";
import { ladderFolderOf, visibleAges } from "../../games/games.ts";
import { notApart } from "../../people/people.ts";
import type { ClipGame } from "../ports.ts";

/** The session alone doesn't tell an unknown birthday from somebody under 16. */
export async function mayPost(
  viewer: Pick<Viewer, "userId" | "ageBand">,
  young: boolean,
  clock: Clock = systemClock,
): Promise<"age" | "young" | null> {
  const person = await prisma().user.findFirst({
    where: { id: viewer.userId, status: "active", holds: { none: heldAt(new Date(clock.epochMs())) } },
    select: { adultOn: true },
  });
  if (!person?.adultOn) return "age";
  return viewer.ageBand !== "adult" && !young ? "young" : null;
}

/** Before a search, show recent games. A direct link and a replacement ask by slug. */
export async function gamesToPost(
  viewer: Viewer,
  query: string,
  slug?: string,
  clock: Clock = systemClock,
): Promise<ClipGame[]> {
  const db = prisma(),
    now = new Date(clock.epochMs());
  const recent =
    !slug && !query
      ? await db.playSession.findMany({
          where: { userId: viewer.userId },
          orderBy: { startedAt: "desc" },
          take: 60,
          select: { gameId: true },
        })
      : null;
  const ids = recent?.map(row => row.gameId);
  const games = await db.game.findMany({
    where: {
      state: "live",
      livePullId: { not: null },
      OR: [{ releasedAt: null }, { releasedAt: { lte: now } }],
      ageRating: { in: visibleAges(viewer) },
      maker: notApart(viewer.userId),
      ...(slug
        ? { slug }
        : ids
          ? { id: { in: ids } }
          : { name: { contains: query.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" as const } }),
    },
    select: {
      id: true,
      slug: true,
      name: true,
      maker: { select: { name: true, makerPage: { select: { name: true } } } },
      fanClipsOff: { select: { gameId: true } },
      clips: {
        where: { ladder: { isEmpty: false } },
        orderBy: [{ position: "asc" }, { shape: "asc" }],
        take: 1,
        select: { key: true },
      },
    },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    take: ids ? 60 : 20,
  });
  if (ids) games.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  return games.slice(0, 20).map(({ slug, name, maker, fanClipsOff, clips }) => ({
    slug,
    name,
    maker: maker.makerPage?.name ?? maker.name,
    off: !!fanClipsOff,
    poster: clips[0] ? "/media/" + ladderFolderOf(clips[0].key) + "poster.jpg" : null,
  }));
}
