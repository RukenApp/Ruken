import type { Decider } from "../../src/features/actions/actions.ts";
import type { StaffJob, Tick } from "../../src/features/staff/jobs.ts";
import type { TestDatabase } from "../features/accounts/database.ts";

/** A staff press by someone, for a test about what the press does. */
export const pressBy = (actorId: string): Decider => ({
  actorId,
  job: "checker",
  doneAlone: false,
  still: async () => true,
  alone: async () => false,
});

/**
 * Says that people opened something to play it, as a yes to it needs: a game, a version of one that players pick, or an extra or an achievement in one that is out.
 * Everyone on staff did when nobody is named.
 */
export async function played(
  db: TestDatabase["prisma"],
  subject: { kind: "game" | "extra" | "achievement" | "edition"; id: string },
  people?: string[],
  at = new Date(),
) {
  const who = people ?? (await db.staffMember.findMany({ select: { userId: true } })).map(({ userId }) => userId);
  await db.staffRecord.createMany({
    data: who.map(actorId => ({
      at,
      actor: "person" as const,
      actorId,
      job: "checker" as const,
      action: subject.kind === "game" ? "game.look" : "listing.look",
      room: "games",
      subjectKind: subject.kind,
      subjectId: subject.id,
    })),
  });
}

/** What a yes to an ask about money says once whoever asked for it can't any more. */
export const LEFT =
  "Whoever asked for this can't ask for it any more, so it doesn't count. Ask again if it's still right.";
/** Each way someone stops being able to ask for anything about money after they asked. With `tick` they could only because they had that. */
export const leaves: [
  what: string,
  tick: boolean,
  goes: (db: TestDatabase["prisma"], userId: string) => Promise<unknown>,
][] = [
  ["was ended", false, (db, userId) => db.staffMember.update({ where: { userId }, data: { endedAt: new Date() } })],
  ["was paused", false, (db, userId) => db.staffMember.update({ where: { userId }, data: { pausedAt: new Date() } })],
  ["has another job", false, (db, userId) => db.staffMember.update({ where: { userId }, data: { job: "help" } })],
  ["lost the tick", true, (db, userId) => db.staffTick.deleteMany({ where: { userId } })],
];

/** Puts an account on staff with a live staff session under a member session of its own, and answers what its requests carry in `locals.staff`. */
export async function atWork(db: TestDatabase["prisma"], userId: string, job: StaffJob, ticks: Tick[] = []) {
  const sessionId = userId + "-staff",
    at = new Date(),
    hour = new Date(at.getTime() + 3600_000);
  await db.staffMember.upsert({
    where: { userId },
    update: { job, pausedAt: null, endedAt: null },
    create: { userId, job, addedAt: at, addedById: userId },
  });
  await db.staffTick.deleteMany({ where: { userId } });
  await db.staffTick.createMany({ data: ticks.map(room => ({ userId, room, givenById: userId, givenAt: at })) });
  // No row is read back, because account.pg.ts guards what a session holds.
  const memberSessionId = userId + "-member";
  await db.session.deleteMany({ where: { id: memberSessionId } });
  await db.session.createMany({ data: [{ id: memberSessionId, userId, token: memberSessionId, expiresAt: hour }] });
  const session = { memberSessionId, madeAt: at, seenAt: at, expiresAt: hour, endedAt: null };
  await db.staffSession.upsert({
    where: { id: sessionId },
    update: session,
    create: { ...session, id: sessionId, userId, tokenHash: sessionId },
  });
  return { userId, sessionId, job, ticks, firstWeek: false, solo: false };
}
