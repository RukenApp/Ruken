import { prisma } from "../../../lib/server/db.ts";
import { chicagoDay } from "../../record/record.ts";
import type { LeftChannel, LeftClip } from "../ports.ts";
import { PLACES } from "../states.ts";

// What the Creator studio reads of a person's own, by their id.

/** What a creator hears of a clip of theirs beside its card. */
export interface OwnFacts {
  why: string | null;
  failed: string | null;
  /** Its sizes and its poster are there. */
  encoded: boolean;
  sentAt: Date | null;
  /** The game's. `handle` is null when their page isn't there for others. */
  maker: { name: string; handle: string | null };
  watched: number;
  played: number;
}
/** Those of a person's own clips, once `canSee()` said of each that it is there for them. */
export async function ownFacts(userId: string, ids: readonly string[]): Promise<ReadonlyMap<string, OwnFacts>> {
  if (!ids.length) return new Map();
  const [posts, days] = await Promise.all([
    prisma().creatorPost.findMany({
      where: { id: { in: [...ids] }, creatorUserId: userId, kind: "clip" },
      select: {
        id: true,
        why: true,
        sentAt: true,
        clip: { select: { failed: true, encodedAt: true } },
        game: {
          select: {
            maker: { select: { name: true, makerPage: { select: { name: true, handle: true, listed: true } } } },
          },
        },
      },
    }),
    prisma().postDay.groupBy({
      by: ["postId"],
      where: { postId: { in: [...ids] } },
      _sum: { watched: true, played: true },
    }),
  ]);
  const sums = new Map(days.map(({ postId, _sum }) => [postId, _sum]));
  return new Map(
    posts.map(
      ({
        id,
        why,
        sentAt,
        clip,
        game: {
          maker: { name, makerPage: page },
        },
      }) => [
        id,
        {
          why,
          sentAt,
          failed: clip?.failed ?? null,
          encoded: !!clip?.encodedAt,
          maker: { name: page?.name ?? name, handle: page?.listed ? page.handle : null },
          watched: sums.get(id)?.watched ?? 0,
          played: sums.get(id)?.played ?? 0,
        },
      ],
    ),
  );
}

/** The clips somebody still has: none that they deleted, also while it was locked. */
const kept = (userId: string) =>
  ({ creatorUserId: userId, kind: "clip", state: { not: "deleted" }, deletedWhileLocked: { is: null } }) as const;
export const countClips = (userId: string) => prisma().creatorPost.count({ where: kept(userId) });
export const countWaiting = (userId: string) =>
  prisma().creatorPost.count({ where: { creatorUserId: userId, kind: "clip", state: "waiting" } });

/** What of a person's clips shows while their gate is shut: enough to know which one to delete. */
export async function clipsLeft(userId: string): Promise<LeftClip[]> {
  const posts = await prisma().creatorPost.findMany({
    where: kept(userId),
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    select: { id: true, createdAt: true, game: { select: { name: true } } },
  });
  return posts.map(({ id, createdAt, game }) => ({ id, game: game.name, day: chicagoDay(createdAt).day }));
}

/** The channels a person has linked, one of each place at most. */
export async function channelsOf(userId: string): Promise<LeftChannel[]> {
  const linked = await prisma().creatorChannel.findMany({
    where: { userId, unlinkedAt: null },
    select: { place: true, name: true },
  });
  return PLACES.flatMap(place => linked.filter(one => one.place === place).map(({ name }) => ({ place, name })));
}
