import { systemClock } from "../../../lib/clock.ts";
import { prisma, type PrismaClient } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { heldAt } from "../../accounts/accounts.ts";
import { receipted } from "../../actions/actions.ts";
import { appendRecord, blot, recordLines, type Detail, type Press, type StaffJob } from "../../record/record.ts";
import { inJob, rolesOf, TICK_ROOMS, type Tick } from "../jobs.ts";
import type { CodeProblem } from "../rooms/asks.browser.ts";
import {
  accessRows,
  endStaffSessions,
  freshCode,
  resetCodeApp,
  stillOnStaff,
  type Presser,
  type TypedCode,
} from "./access.ts";

// Who is on staff, and every change to it. A person's job and the roles the features below staff read are written together.

type Tx = Prisma.TransactionClient;
const person = {
  id: true,
  name: true,
  staffMember: true,
  staffCodeApp: { select: { confirmedAt: true, lostAskedAt: true } },
  staffTicks: { select: { room: true } },
} satisfies Prisma.UserSelect;
type Row = Prisma.UserGetPayload<{ select: typeof person }>;

/**
 * Someone on staff now or before, or null. A role from before the staff pages opens them at set-up, so whoever holds one and
 * has no `StaffMember` row is on staff too, with the job that role becomes.
 */
async function standingOf(db: Tx, { id, name, staffMember, staffCodeApp, staffTicks }: Row) {
  const job = staffMember?.job ?? (await accessRows(systemClock, db as PrismaClient).standing(id, ""))?.job;
  if (!job) return null;
  const ticks = TICK_ROOMS.filter(tick => staffTicks.some(({ room }) => room === tick)),
    setUp = !!staffCodeApp?.confirmedAt;
  const { addedAt = null, aloneAt = null, pausedAt = null, endedAt = null, endedWhy = null } = staffMember ?? {};
  return {
    id,
    name,
    job,
    ticks,
    setUp,
    asked: setUp && !!staffCodeApp?.lostAskedAt,
    firstWeek: !!staffMember && !aloneAt,
    addedAt,
    pausedAt,
    endedAt,
    endedWhy,
    /** What the screen showed. A press about anything else is refused, so the same one never counts twice. */
    version: [
      job,
      ...ticks,
      setUp && staffCodeApp!.confirmedAt!.getTime(),
      pausedAt?.getTime(),
      endedAt?.getTime(),
      aloneAt?.getTime(),
    ]
      .map(part => part || "-")
      .join("."),
  };
}
export type Standing = NonNullable<Awaited<ReturnType<typeof standingOf>>>;

/** Everyone on staff now or before, by name. */
export async function team(): Promise<Standing[]> {
  const db = prisma();
  const rows = await db.user.findMany({
    select: person,
    orderBy: [{ name: "asc" }, { id: "asc" }],
    where: { status: { not: "deleted" }, OR: [{ staffMember: { isNot: null } }, { staffAssignments: { some: {} } }] },
  });
  return (await Promise.all(rows.map(row => standingOf(db, row)))).filter(one => one !== null);
}

const readPerson = async (db: Tx, id: string) => {
  const row = await db.user.findUnique({ where: { id, status: { not: "deleted" } }, select: person });
  return row && standingOf(db, row);
};
export const teamMember = (id: string) => readPerson(prisma(), id);

/** What only one person's page shows: who ticked what, who took them off, and when they were last in the staff pages. */
export async function teamDetails(id: string) {
  const db = prisma();
  const ticks = await db.staffTick.findMany({
    where: { userId: id },
    select: { room: true, givenById: true, givenAt: true },
  });
  const people = await db.user.findMany({
    where: { id: { in: ticks.map(({ givenById }) => givenById) }, status: { not: "deleted" } },
    select: { id: true, name: true },
  });
  const last = await db.staffSession.findFirst({
    where: { userId: id },
    orderBy: { seenAt: "desc" },
    select: { seenAt: true },
  });
  const off = await recordLines({ see: "every", about: { kind: "account", id }, any: { actions: ["staff.end"] } });
  return {
    ticks: ticks.map(({ room, givenById, givenAt }) => ({
      room,
      by: people.find(({ id }) => id === givenById)?.name ?? null,
      at: givenAt,
    })),
    lastHere: last?.seenAt ?? null,
    offBy: off?.lines[0]?.actorName ?? null,
  };
}

/** Why someone can't be on staff, or why a press about them came too late. */
export type TeamRefusal = "missing" | "held" | "leaving" | "already" | "was" | "changed";

/**
 * Runs one press in a transaction, once for each key. `about` is the account it changes, if it changes one. `refuse` answers or throws what a refusal says, and nothing is
 * kept. Someone who lost their place while the press came in gets the 404 of a missing address.
 */
export const pressOnce = <No extends string>(
  receipt: Parameters<typeof receipted>[0],
  by: Presser,
  about: string | undefined,
  refuse: (no: No) => 404,
  run: (tx: Tx, at: Date) => Promise<No | null>,
) =>
  receipted(receipt, async (tx, at) => {
    if (!(await stillOnStaff(tx, by, about))) return 404;
    const no = await run(tx, at);
    return no ? refuse(no) : { result: { on: true } };
  });

/**
 * Runs a press that gives someone more on the staff pages, with the six numbers from the presser's own code app. They are asked last, so a
 * press refused for anything else uses none up.
 * Numbers that didn't count are counted on their own after it, since everything a refused press did is taken back.
 */
export async function pressWithCode(
  receipt: Parameters<typeof receipted>[0],
  by: Presser,
  about: string,
  refuse: (no: TeamRefusal) => 404,
  code: TypedCode,
  run: (tx: Tx, at: Date) => Promise<TeamRefusal | null>,
) {
  let no: Awaited<ReturnType<typeof freshCode>> = null;
  const answer = await pressOnce(receipt, by, about, refuse, async (tx, at) => {
    const refused = await run(tx, at);
    if (refused) return refused;
    no = await freshCode(tx, by, code);
    return no && "missing";
  });
  const problem = no as CodeProblem | "missing" | null;
  if (!problem || problem === "missing") return { answer };
  const counted = await prisma().$transaction(async tx =>
    (await stillOnStaff(tx, by)) ? await freshCode(tx, by, code) : "missing",
  );
  return { answer, problem: counted === "missing" ? undefined : (counted ?? problem) };
}

/** Asked again before an answer that shows the team. A press whose key was used before runs no transaction. */
export const stillHere = (by: Presser) => stillOnStaff(prisma(), by);

/**
 * Locks the account, then reads it. Suspending someone locks the same row first, so of the two presses at once the second
 * sees the first, and nobody is ever both on staff and suspended. A sign-in under way holds this person's staff rows and still
 * has a session to add under the account. This lock lets it, so neither waits for the other for ever.
 */
export async function lockStanding(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${id} FOR NO KEY UPDATE`;
  return readPerson(tx, id);
}
/** Why an account can't come onto staff. Call it with the account locked. */
async function barred(tx: Tx, id: string, at: Date): Promise<TeamRefusal | null> {
  const user = await tx.user.findUnique({
    where: { id },
    select: { status: true, holds: { where: heldAt(at), select: { id: true }, take: 1 } },
  });
  // Ruken's own account keeps the games of makers who left. It is nobody's.
  if (!user || user.status === "deleted" || id === "ruken-custodian") return "missing";
  return user.status !== "active" ? "leaving" : user.holds.length ? "held" : null;
}

/** Writes the roles the features below staff read, in place of the ones the account had. */
async function setRoles(tx: Tx, userId: string, roles: ReturnType<typeof rolesOf>) {
  await tx.staffAssignment.deleteMany({ where: { userId } });
  await tx.staffAssignment.createMany({ data: roles.map(role => ({ userId, role })) });
}

const line = (tx: Tx, by: Press, at: Date, subjectId: string, action: string, detail?: Detail) =>
  appendRecord(tx, { actor: "person", ...by, at, action, room: "people", subjectKind: "account", subjectId, detail });

/** Puts a member on staff. They start in a first week, and set up a code app before anything opens. */
export async function addPerson(
  tx: Tx,
  at: Date,
  by: Press,
  userId: string,
  job: StaffJob,
): Promise<TeamRefusal | null> {
  const before = await lockStanding(tx, userId),
    no = await barred(tx, userId, at);
  if (no) return no;
  if (before) return before.endedAt ? "was" : "already";
  await tx.staffMember.create({ data: { userId, job, addedAt: at, addedById: by.actorId } });
  await setRoles(tx, userId, rolesOf(job));
  await line(tx, by, at, userId, "staff.add", { job });
  return null;
}

export type TeamChange = { version: string } & (
  | { do: "job"; job: StaffJob }
  | { do: "tick"; tick: Tick; on: boolean }
  | { do: "reset" | "let-back" | "put-back" | "alone" }
  | { do: "pause"; why: string }
  /** `code` is the reason that was picked, and `why` is how it reads. */
  | { do: "end"; code: string; why: string }
);

/** Makes one change to someone on staff, with its line. `touch` says whether the presser may touch someone with a job. */
export async function changePerson(
  tx: Tx,
  at: Date,
  by: Press,
  userId: string,
  change: TeamChange,
  touch: (job: StaffJob) => boolean,
): Promise<TeamRefusal | null> {
  const now = await lockStanding(tx, userId);
  // A Lead the Owner made since the page was read is out of another Lead's reach too.
  if (!now || !touch(now.job)) return "missing";
  if (now.version !== change.version) return "changed";
  const { job, ticks, pausedAt, endedAt } = now;
  if (!!endedAt !== (change.do === "put-back")) return "changed";
  const wrote = (action: string, detail?: Detail, why?: string) => line(tx, { ...by, why }, at, userId, action, detail);
  // Someone with a role from before the staff pages gets their row with the first change. They have been working alone.
  const set = (data: Prisma.StaffMemberUncheckedUpdateInput) =>
    tx.staffMember.upsert({
      where: { userId },
      update: data,
      create: { userId, job, addedAt: at, addedById: by.actorId, aloneAt: at, ...(data as object) },
    });

  // Someone paused has no roles, so no page anywhere takes them for staff. Their job and ticks stay for when they are let back.
  const give = (job: StaffJob, ticks: Tick[] = []) => setRoles(tx, userId, pausedAt ? [] : rolesOf(job, ticks));

  if (change.do === "job") {
    if (change.job === job) return "changed";
    await set({ job: change.job });
    await tx.staffTick.deleteMany({ where: { userId } });
    await give(change.job);
    await wrote("staff.job", { job: change.job, was: job });
  } else if (change.do === "tick") {
    const { tick, on } = change;
    if (inJob(job, tick) || ticks.includes(tick) === on) return "changed";
    await set({});
    if (on) await tx.staffTick.create({ data: { userId, room: tick, givenById: by.actorId, givenAt: at } });
    else await tx.staffTick.deleteMany({ where: { userId, room: tick } });
    await give(job, on ? [...ticks, tick] : ticks.filter(one => one !== tick));
    await wrote(on ? "staff.tick" : "staff.untick", { tick });
  } else if (change.do === "reset") {
    if (!now.setUp) return "changed";
    await resetCodeApp(tx, userId);
    await wrote("staff.reset");
  } else if (change.do === "alone") {
    if (!now.firstWeek) return "changed";
    await set({ aloneAt: at });
    await wrote("staff.alone");
  } else if (change.do === "pause") {
    if (pausedAt) return "changed";
    await set({ pausedAt: at });
    await setRoles(tx, userId, []);
    await endStaffSessions(tx, userId);
    await wrote("staff.pause", undefined, change.why);
  } else if (change.do === "end") {
    await set({ endedAt: at, endedWhy: blot(change.why, at), pausedAt: null });
    await tx.staffTick.deleteMany({ where: { userId } });
    await setRoles(tx, userId, []);
    await resetCodeApp(tx, userId);
    await wrote("staff.end", { why: change.code }, change.why);
  } else {
    if (change.do === "let-back" && !pausedAt) return "changed";
    const no = await barred(tx, userId, at);
    if (no) return no;
    if (change.do === "let-back") {
      await set({ pausedAt: null });
      await setRoles(tx, userId, rolesOf(job, ticks));
      await wrote("staff.let_back");
    } else {
      await set({ endedAt: null, endedWhy: null });
      await setRoles(tx, userId, rolesOf(job));
      await wrote("staff.put_back");
    }
  }
  return null;
}
