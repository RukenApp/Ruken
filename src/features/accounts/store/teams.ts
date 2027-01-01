// The studios someone is on the team of.
import type { Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { roleOf, type Team, type TeamRole } from "../teams.ts";
import { type AccountDatabase, heldAt } from "./rows.ts";

/** The studios someone is on the team of that are up, the oldest first. Their names are read apart, by `named`: every signed-in page asks this, and few people are on a team. */
export const teamRows = (now: Date) =>
  ({
    where: { studio: { user: { status: "active", holds: { none: heldAt(now) } } } },
    orderBy: [{ joinedAt: "asc" }, { studioId: "asc" }],
    select: { studioId: true, role: true, edits: true, working: true },
  }) satisfies Prisma.User$studiosArgs;
export async function named(
  db: Pick<AccountDatabase, "user">,
  rows: Prisma.StudioMemberGetPayload<ReturnType<typeof teamRows>>[],
): Promise<Team[]> {
  if (!rows.length) return [];
  const studios = await db.user.findMany({
    where: { id: { in: rows.map(row => row.studioId) } },
    select: { id: true, name: true, makerPage: { select: { name: true, handle: true, listed: true, photoKey: true } } },
  });
  return rows.flatMap(({ studioId, role, edits, working }) => {
    const studio = studios.find(({ id }) => id === studioId);
    return studio
      ? [
          {
            id: studioId,
            name: studio.makerPage?.name ?? studio.name,
            handle: studio.makerPage?.handle ?? null,
            photo: studio.makerPage?.listed && studio.makerPage.photoKey ? "/media/" + studio.makerPage.photoKey : null,
            role: roleOf({ role, edits }),
            working,
          },
        ]
      : [];
  });
}
/** The same for someone whose session isn't read: the terminal's key names only them. */
export async function teamsOf(
  userId: string,
  clock: Clock,
  db: Pick<AccountDatabase, "studioMember" | "user"> = prisma(),
): Promise<Team[]> {
  const { where, ...rows } = teamRows(new Date(clock.epochMs()));
  return named(db, await db.studioMember.findMany({ ...rows, where: { userId, ...where } }));
}

/** What someone is for a maker now, their own games included. Null when they can't act for it. */
export async function roleFor(
  db: Parameters<typeof teamsOf>[2],
  clock: Clock,
  userId: string,
  makerId: string,
): Promise<TeamRole | null> {
  return makerId === userId
    ? "owner"
    : ((await teamsOf(userId, clock, db)).find(({ id }) => id === makerId)?.role ?? null);
}
