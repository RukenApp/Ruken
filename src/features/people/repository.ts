import { systemClock } from "../../lib/clock.ts";
import { prisma } from "../../lib/server/db.ts";
import { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import { isAdultOn } from "../accounts/accounts.ts";
import type { Apart, LimitKind, Relation } from "./ports.ts";
import { LIMIT_PER_KIND } from "./rules.ts";

type Target = { otherId: string } | { handle: string };
type Write = Target & { userId: string; kind: LimitKind; on: boolean; now: Date };

export async function setLimit(tx: Prisma.TransactionClient, input: Write) {
  const { userId, kind, on, now } = input;
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR NO KEY UPDATE`;
  // Removing an existing limit must not disclose a later block or depend on the page still being up.
  if (!on) {
    const held = await tx.personLimit.findFirst({
      where: {
        userId,
        kind,
        ...("handle" in input ? { other: { makerPage: { handle: input.handle } } } : { otherId: input.otherId }),
      },
      select: { otherId: true },
    });
    if (held) {
      const { otherId } = held;
      await tx.personLimit.delete({ where: { userId_otherId_kind: { userId, otherId, kind } } });
      return { otherId, changed: true };
    }
  }
  const page = await tx.makerPage.findFirst({
    where: {
      ...("handle" in input ? { handle: input.handle } : { userId: input.otherId }),
      // Asked by its address, a page that is down answers as one that was never there.
      listed: on || "handle" in input ? true : undefined,
      user: {
        status: "active",
        id: { notIn: [userId, "ruken-custodian"] },
        limitsGiven: { none: { otherId: userId, kind: "block" } },
      },
    },
    select: { userId: true },
  });
  if (!page) return 404;
  const otherId = page.userId;
  if (!on) return { otherId, changed: false };
  const where = { userId, otherId, kind };
  const held = await tx.personLimit.findUnique({ where: { userId_otherId_kind: where } });
  if (!held) {
    if ((await tx.personLimit.count({ where: { userId, kind } })) >= LIMIT_PER_KIND) return 409;
    await tx.personLimit.create({ data: { ...where, madeAt: now } });
  }
  if (kind === "block") {
    await tx.personLimit.deleteMany({ where: { userId, otherId, kind: { in: ["mute", "restrict"] } } });
    await tx.makerFollow.deleteMany({
      where: {
        OR: [
          { followerId: userId, makerId: otherId },
          { followerId: otherId, makerId: userId },
        ],
      },
    });
    const pair = {
      OR: [
        { fromId: userId, toId: otherId },
        { fromId: otherId, toId: userId },
      ],
    };
    await tx.gameSend.deleteMany({ where: pair });
    await tx.talkSend.deleteMany({ where: pair });
  }
  return { otherId, changed: !held };
}

/** Whose blocks and mutes hold: a person's, nobody's, or those of both a studio and whoever uses Ruken as it. */
export type Askers = string | null | readonly string[];
/** A studio and the person who uses it. A block of either one holds for both, so nobody gets round it by being a studio. */
export const askersOf = (viewer: { userId: string; personId?: string } | null): Askers =>
  viewer && (viewer.personId ? [viewer.userId, viewer.personId] : viewer.userId);

export function notApart(viewerId: Askers): Prisma.UserWhereInput {
  if (viewerId !== null && typeof viewerId !== "string") return { AND: viewerId.map(notApart) };
  return viewerId === null
    ? {}
    : {
        limitsGiven: { none: { otherId: viewerId, kind: "block" } },
        limitsReceived: { none: { userId: viewerId, kind: "block" } },
      };
}

export function restrictedSql(ownerColumn: Prisma.Sql, writerColumn: Prisma.Sql) {
  // A scalar primary-key probe keeps PostgreSQL from hashing all restrictions for an OR branch.
  return Prisma.sql`((SELECT true FROM "PersonLimit" restriction
    WHERE restriction."userId" = ${ownerColumn} AND restriction."otherId" = ${writerColumn}
      AND restriction.kind = 'restrict') IS TRUE)`;
}

/** That neither of the two blocked the other. The first is a person's id, or a column too. */
export function apartSql(viewerId: Askers | Prisma.Sql, column: Prisma.Sql, hideMuted = false): Prisma.Sql {
  if (Array.isArray(viewerId))
    return Prisma.sql`(${Prisma.join(
      viewerId.map((one: string) => apartSql(one, column, hideMuted)),
      " AND ",
    )})`;
  return viewerId === null
    ? Prisma.sql`TRUE`
    : Prisma.sql`NOT EXISTS (
    SELECT 1 FROM "PersonLimit" pl WHERE ${hideMuted ? Prisma.sql`(pl.kind = 'mute' AND pl."userId" = ${viewerId} AND pl."otherId" = ${column}) OR` : Prisma.empty}
      (pl.kind = 'block' AND
      ((pl."userId" = ${viewerId} AND pl."otherId" = ${column})
      OR (pl."otherId" = ${viewerId} AND pl."userId" = ${column})))
  )`;
}

export async function relationTo(viewerId: string | null, otherId: string): Promise<Relation> {
  const rows =
    viewerId === null
      ? []
      : await prisma().personLimit.findMany({
          where: {
            OR: [
              { userId: viewerId, otherId },
              { userId: otherId, otherId: viewerId, kind: "block" },
            ],
          },
          select: { userId: true, kind: true },
        });
  const mine = (kind: LimitKind) => rows.some(row => row.userId === viewerId && row.kind === kind);
  return {
    blocked: mine("block"),
    blockedMe: rows.some(row => row.userId !== viewerId),
    muted: mine("mute"),
    restricted: mine("restrict"),
  };
}

export async function apartOf(viewerId: Askers): Promise<Apart> {
  const sets = { apart: new Set<string>(), muted: new Set<string>(), restrictedBy: new Set<string>() };
  if (viewerId !== null && typeof viewerId !== "string") {
    for (const each of await Promise.all(viewerId.map(apartOf)))
      for (const bucket of ["apart", "muted", "restrictedBy"] as const)
        for (const id of each[bucket]) sets[bucket].add(id);
    return sets;
  }
  if (viewerId === null) return sets;
  // Bound the incoming scan before deduplicating mutual blocks. Keep the viewer's own blocks first.
  const rows = await prisma().$queryRaw<{ bucket: keyof Apart; id: string }[]>`
    (SELECT 'apart' AS bucket, id FROM (
       (SELECT "otherId" AS id, 0 AS priority FROM "PersonLimit" WHERE "userId" = ${viewerId} AND kind = 'block' LIMIT 5000)
       UNION ALL
       (SELECT "userId", 1 FROM "PersonLimit" WHERE "otherId" = ${viewerId} AND kind = 'block' LIMIT 5000)
     ) blocks GROUP BY id ORDER BY min(priority), id LIMIT 5000)
    UNION ALL
    (SELECT 'muted', "otherId" FROM "PersonLimit" WHERE "userId" = ${viewerId} AND kind = 'mute' LIMIT 5000)
    UNION ALL
    (SELECT 'restrictedBy', "userId" FROM "PersonLimit" WHERE "otherId" = ${viewerId} AND kind = 'restrict' LIMIT 5000)`;
  for (const { bucket, id } of rows) sets[bucket].add(id);
  return sets;
}

// A person can be both muted and restricted. Count their page once.
export async function peopleCount(userId: string) {
  const [row] = await prisma().$queryRaw<{ total: number }[]>`
    SELECT count(DISTINCT l."otherId")::int AS total FROM "PersonLimit" l
    JOIN "MakerPage" p ON p."userId" = l."otherId" WHERE l."userId" = ${userId}`;
  return row!.total;
}

const listRule = { max: 120, windowMs: 60_000 };
export function listLimit(userId: string, clock = systemClock) {
  return createRateLimiter(prisma(), clock).hit("api:people:list:" + userId, listRule);
}

function encode(row: { madeAt: Date; otherId: string }) {
  return btoa(row.madeAt.toISOString() + "/" + row.otherId)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

function decode(cursor: string) {
  if (!/^[a-zA-Z0-9_-]{1,256}$/.test(cursor)) return null;
  try {
    const [date, otherId] = atob(cursor.replaceAll("-", "+").replaceAll("_", "/")).split("/");
    if (!date || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(date) || date.startsWith("0000")) return null;
    if (!otherId || !/^[a-zA-Z0-9_-]+$/.test(otherId)) return null;
    const row = { madeAt: new Date(date), otherId };
    return encode(row) === cursor ? row : null;
  } catch {
    return null;
  }
}

export async function limitsOf(userId: string, kind: LimitKind, cursor: string | null, clock = systemClock) {
  const after = cursor === null ? null : decode(cursor);
  if (cursor !== null && !after) return null;
  const rows = await prisma().personLimit.findMany({
    where: {
      userId,
      kind,
      other: { makerPage: { isNot: null } },
      OR: after
        ? [{ madeAt: { lt: after.madeAt } }, { madeAt: after.madeAt, otherId: { lt: after.otherId } }]
        : undefined,
    },
    orderBy: [{ madeAt: "desc" }, { otherId: "desc" }],
    take: 21,
    select: {
      madeAt: true,
      otherId: true,
      other: {
        select: {
          status: true,
          adultOn: true,
          makerPage: { select: { handle: true, name: true, listed: true, photoKey: true } },
        },
      },
    },
  });
  const people = rows.slice(0, 20).map(({ other }) => {
    const { handle, name, listed, photoKey } = other.makerPage!;
    const photo =
      listed && other.status === "active" && isAdultOn(other.adultOn, clock) && photoKey ? "/media/" + photoKey : null;
    return { handle, name, photo };
  });
  return { people, next: rows.length > 20 ? encode(rows[19]!) : null };
}

/** Whether they still have someone restricted, from when they could. */
export const restrictsAny = async (userId: string) =>
  !!(await prisma().personLimit.findFirst({ where: { userId, kind: "restrict" }, select: { userId: true } }));

export async function friendsSee(userId: string) {
  const row = await prisma().friendSettings.findUnique({ where: { userId } });
  return { playing: row?.showPlaying ?? true, played: row?.showPlayed ?? true, earned: row?.showEarned ?? true };
}

const columns = { playing: "showPlaying", played: "showPlayed", earned: "showEarned" } as const;

export async function setFriendsSee(
  tx: Prisma.TransactionClient,
  userId: string,
  key: keyof typeof columns,
  on: boolean,
  now: Date,
) {
  const update = { [columns[key]]: on, changedAt: now };
  await tx.friendSettings.upsert({ where: { userId }, create: { userId, ...update }, update });
  return { result: { on } };
}
