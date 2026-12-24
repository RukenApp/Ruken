import type { Decider } from "../../src/features/actions/actions.ts";
import type { StaffJob, Tick } from "../../src/features/staff/jobs.ts";
import type { TestDatabase } from "../features/accounts/database.ts";

/** A staff press by someone, for a test about what the press does. */
export const pressBy = (actorId: string): Decider => ({ actorId, job: "checker", doneAlone: false, still: async () => true, alone: async () => false });

/**
 * Says that people opened something to play it, as a yes to it needs: a game, or an extra or an achievement in one that is out.
 * Everyone on staff did when nobody is named.
 */
export async function played(db: TestDatabase["prisma"], subject: { kind: "game" | "extra" | "achievement"; id: string }, people?: string[], at = new Date()) {
  const who = people ?? (await db.staffMember.findMany({ select: { userId: true } })).map(({ userId }) => userId);
  await db.staffRecord.createMany({ data: who.map(actorId => ({ at, actor: "person" as const, actorId, job: "checker" as const,
    action: subject.kind === "game" ? "game.look" : "listing.look", room: "games", subjectKind: subject.kind, subjectId: subject.id })) });
}

/** Puts an account on staff with a live staff session under a member session of its own, and answers what its requests carry in `locals.staff`. */
export async function atWork(db: TestDatabase["prisma"], userId: string, job: StaffJob, ticks: Tick[] = []) {
  const sessionId = userId + "-staff", at = new Date(), hour = new Date(at.getTime() + 3600_000);
  await db.staffMember.upsert({ where: { userId }, update: { job, pausedAt: null, endedAt: null }, create: { userId, job, addedAt: at, addedById: userId } });
  await db.staffTick.deleteMany({ where: { userId } });
  await db.staffTick.createMany({ data: ticks.map(room => ({ userId, room, givenById: userId, givenAt: at })) });
  // No row is read back, because account.pg.ts guards what a session holds.
  const memberSessionId = userId + "-member";
  await db.session.deleteMany({ where: { id: memberSessionId } });
  await db.session.createMany({ data: [{ id: memberSessionId, userId, token: memberSessionId, expiresAt: hour }] });
  const session = { memberSessionId, madeAt: at, seenAt: at, expiresAt: hour, endedAt: null };
  await db.staffSession.upsert({ where: { id: sessionId }, update: session, create: { ...session, id: sessionId, userId, tokenHash: sessionId } });
  return { userId, sessionId, job, ticks, firstWeek: false, solo: false };
}
