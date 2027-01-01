import { chicagoDayOf, systemClock, type Clock } from "../../lib/clock.ts";
import type { Looker } from "../../lib/server/looker.ts";
import { prisma } from "../../lib/server/db.ts";
import { Prisma as values } from "../../lib/server/generated/prisma/browser.ts";
import type { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import type { Act } from "./rules.ts";
import {
  closeStudio,
  heldAt,
  keptRole,
  mayOwn,
  moveEdits,
  moveSends,
  notForGood,
  roleOf,
  saidReason,
  stopUsing,
  unsign,
  RESERVED_HANDLES,
  validHandle,
  type TeamRole,
} from "../accounts/accounts.ts";
import { notApart } from "../people/people.ts";
import { appendRecord, wantLabelLook } from "../record/record.ts";
import {
  INVITES,
  STUDIOS_MOST,
  TEAM_CHANGES,
  TEAM_MOST,
  typedHandle,
  type HeldTeam,
  type Invitation,
  type MoveView,
  type Outcome,
  type Stays,
  type StudioRow,
  type TeamView,
} from "./rules.ts";

type Tx = Prisma.TransactionClient;
const CUSTODIAN = "ruken-custodian";
const at = (clock: Clock) => new Date(clock.epochMs());
const done = { done: true } as const,
  gone = { problem: "gone" } as const;
const isKey = (error: unknown) => error instanceof Error && "code" in error && error.code === "P2002";

/** Whether this person may press once more this hour, or send one more invite today. Asked before the press's own transaction. */
export const mayPress = async (userId: string, kind: "change" | "invite" = "change", clock: Clock = systemClock) =>
  (
    await createRateLimiter(prisma(), clock).hit(
      `api:studios:${kind}:${userId}`,
      kind === "invite" ? INVITES : TEAM_CHANGES,
    )
  ).allowed;

const named = {
  name: true,
  makerPage: { select: { name: true, handle: true, photoKey: true, listed: true } },
} satisfies Prisma.UserSelect;
const face = {
  ...named,
  adultOn: true,
  status: true,
  holds: { select: { id: true }, take: 1 },
} satisfies Prisma.UserSelect;
type Named = Prisma.UserGetPayload<{ select: typeof named }>;
const nameOf = ({ name, makerPage }: Named) => makerPage?.name ?? name;
/** Only a grown-up's photo is shown, and only while their page is up. */
const grown = ({ adultOn }: { adultOn: Date | null }, now: Date) =>
  !!adultOn && adultOn <= new Date(chicagoDayOf(now.getTime()));
function photoOf({ makerPage, adultOn }: Named & { adultOn: Date | null }, now: Date) {
  return grown({ adultOn }, now) && makerPage?.listed && makerPage.photoKey ? "/media/" + makerPage.photoKey : null;
}
const up = (now: Date) =>
  ({ user: { status: "active", holds: { none: heldAt(now) } } }) satisfies Prisma.StudioWhereInput;

/**
 * Runs a change to one studio's team, one at a time: it holds the studio's account, and only then looks at who is on the team. Answers `gone`
 * for someone who isn't on it, or who isn't an Owner when only one may do this, so an Owner who was just made less can't finish a press.
 * Nothing changes on the team of a studio that Ruken paused, but `paused` lets a press through there: leaving it.
 */
function onTeam<T extends Outcome<object, string>>(
  userId: string,
  studioId: string,
  needs: TeamRole | null,
  clock: Clock,
  change: (tx: Tx, me: { role: TeamRole }, now: Date) => Promise<T>,
  paused = false,
) {
  const now = at(clock);
  return prisma().$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${studioId} FOR NO KEY UPDATE`;
    const me = await tx.studioMember.findFirst({
      where: { studioId, userId, studio: paused ? { user: { status: "active" } } : up(now) },
      select: { role: true, edits: true },
    });
    return me && (!needs || me.role === needs) ? change(tx, { role: roleOf(me) }, now) : gone;
  });
}
/** The one on this team with that address. */
const memberBy = (tx: Tx, studioId: string, handle: string) =>
  tx.studioMember.findFirst({
    where: { studioId, user: { makerPage: { handle } } },
    select: { userId: true, role: true, edits: true },
  });

/** Which of these studios made the game at this address, if one did. */
export async function madeBy(slug: string, studioIds: string[]): Promise<string | undefined> {
  const game = await prisma().game.findFirst({
    where: { slug, makerUserId: { in: studioIds }, state: { not: "thrown_away" } },
    select: { makerUserId: true },
  });
  return game?.makerUserId;
}

/** Starts a studio: its account, its page, and its first Owner, who works there from now on. Only someone 18 or over can. */
export async function startStudio(
  userId: string,
  typed: string,
  handle: string,
  looker: Pick<Looker, "name"> | undefined,
  clock: Clock = systemClock,
): Promise<Outcome<{ id: string }>> {
  const name = typed.trim().replace(/\s+/g, " "),
    now = at(clock);
  if (!name || [...name].length > 40) return { problem: "name" };
  if (!validHandle(handle)) return { problem: "handle" };
  if (RESERVED_HANDLES.has(handle)) return { problem: "taken" };
  try {
    return await prisma().$transaction(async tx => {
      // Two presses at once wait for each other here, so neither gets past the most one person can own.
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR NO KEY UPDATE`;
      const founder = await tx.user.findFirst({
        where: { id: userId, ...mayOwn(now), studio: null },
        select: { adultOn: true, countryCode: true, regionCode: true },
      });
      if (!founder) return { problem: "young" };
      if ((await tx.studioMember.count({ where: { userId, role: "owner" } })) >= STUDIOS_MOST)
        return { problem: "most" };
      // Nobody signs in to it: it has no password, and its address is one that can never be real (RFC 2606).
      const { id } = await tx.user.create({
        select: { id: true },
        data: {
          ...founder,
          name,
          email: `studio-${crypto.randomUUID()}@studio.invalid`,
          makerPage: { create: { name, handle, listed: true } },
          studio: { create: { startedAt: now } },
        },
      });
      await tx.studioMember.updateMany({ where: { userId, working: true }, data: { working: false } });
      await tx.studioMember.create({ data: { studioId: id, userId, role: "owner", joinedAt: now, working: true } });
      for (const kind of ["name", "handle"] as const) await wantLabelLook(tx, looker, { kind, personId: id, at: now });
      return { ...done, id };
    });
  } catch (error) {
    if (isKey(error)) return { problem: "taken" };
    throw error;
  }
}

/** Works in this studio from now on, on every device. Null is their own. */
export function workIn(userId: string, studioId: string | null, clock: Clock = systemClock): Promise<Outcome> {
  return prisma().$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR NO KEY UPDATE`;
    if (studioId && !(await tx.studioMember.count({ where: { userId, studioId, studio: up(at(clock)) } }))) return gone;
    await tx.studioMember.updateMany({ where: { userId, working: true }, data: { working: false } });
    if (studioId) await tx.studioMember.updateMany({ where: { userId, studioId }, data: { working: true } });
    return done;
  });
}

/**
 * Uses Ruken as this studio from now on, on the phone or computer that is signed in with this session. Null is as themselves. Nobody else's
 * session, and none of their other ones, changes.
 */
export function useAs(
  { userId, sessionId }: { userId: string; sessionId: string },
  studioId: string | null,
  clock: Clock = systemClock,
): Promise<Outcome> {
  return prisma().$transaction(async tx => {
    // Every change to a team holds the studio's account first, so someone who is being let go can't get in behind it.
    if (studioId) {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${studioId} FOR NO KEY UPDATE`;
      const member = await tx.studioMember.findFirst({
        where: { userId, studioId, studio: up(at(clock)) },
        select: { role: true, edits: true },
      });
      if (!member || roleOf(member) === "numbers") return gone;
    }
    const { count } = await tx.session.updateMany({ where: { id: sessionId, userId }, data: { usingId: studioId } });
    return count ? done : gone;
  });
}

/** What the team did as the studio, the newest first: at most `most` after the one that is `before`, and whether there is more. */
export async function actsOf(
  studioId: string,
  me: string,
  most: number,
  before?: number,
  clock: Clock = systemClock,
): Promise<{ acts: Act[]; more: boolean }> {
  const now = at(clock);
  const rows = await prisma().studioAct.findMany({
    where: { studioId, ...(before !== undefined && { id: { lt: before } }) },
    orderBy: { id: "desc" },
    take: most + 1,
    select: {
      id: true,
      at: true,
      what: true,
      on: true,
      by: { select: { id: true, ...face } },
      maker: { select: { ...named, status: true } },
      game: { select: { name: true, slug: true, state: true } },
    },
  });
  return {
    more: rows.length > most,
    acts: rows.slice(0, most).map(({ id, at, what, on, by, maker, game }) => ({
      id,
      at,
      what,
      on,
      by: by && { name: nameOf(by), me: by.id === me, photo: photoOf(by, now) },
      about: game ? game.name : nameOf(maker!),
      href: game
        ? game.state === "live"
          ? "/g/" + game.slug
          : null
        : maker!.status === "active" && maker!.makerPage?.listed
          ? "/@" + maker!.makerPage.handle
          : null,
    })),
  };
}

/** Forgets what was done as a studio more than this many days ago. */
export async function sweepActs(now: Date, days: number) {
  const { count } = await prisma().studioAct.deleteMany({
    where: { at: { lt: new Date(now.getTime() - days * 86_400_000) } },
  });
  return count;
}

/**
 * Asks someone onto the team by their Ruken address. They can be anyone with a page who is here and not on hold, with no block between the
 * two. Someone under 18 can be asked only by a friend, and only to see numbers. Nobody is on a team before they say yes.
 */
export async function invite(
  byId: string,
  studioId: string,
  typed: string,
  role: TeamRole,
  clock: Clock = systemClock,
): Promise<Outcome<{ name: string }>> {
  const handle = typedHandle(typed);
  try {
    return await onTeam(byId, studioId, "owner", clock, async (tx, _, now): Promise<Outcome<{ name: string }>> => {
      const user =
        validHandle(handle) &&
        (await tx.user.findFirst({
          where: {
            id: { not: CUSTODIAN },
            status: "active",
            holds: { none: heldAt(now) },
            studio: null,
            makerPage: { handle, listed: true },
            ...notApart(byId),
          },
          select: {
            id: true,
            ...named,
            adultOn: true,
            followers: { where: { followerId: byId }, select: { id: true } },
            follows: { where: { makerId: byId }, select: { id: true } },
          },
        }));
      if (!user) return { problem: "person" };
      if (await tx.studioMember.count({ where: { studioId, userId: user.id } })) return { problem: "member" };
      const adult = !!user.adultOn && user.adultOn <= new Date(chicagoDayOf(now.getTime()));
      if (!adult && !(user.followers.length && user.follows.length)) return { problem: "person" };
      if (!adult && role !== "numbers") return { problem: role === "owner" ? "notOwner" : "notEditor" };
      if (await tx.studioInvite.count({ where: { studioId, userId: user.id } })) return { problem: "asked" };
      if (
        (await tx.studioMember.count({ where: { studioId } })) +
          (await tx.studioInvite.count({ where: { studioId } })) >=
        TEAM_MOST
      )
        return { problem: "full" };
      await tx.studioInvite.create({ data: { studioId, userId: user.id, ...keptRole(role), byId, at: now } });
      return { ...done, name: nameOf(user) };
    });
  } catch (error) {
    if (isKey(error)) return { problem: "asked" };
    throw error;
  }
}

export const takeInviteBack = (byId: string, studioId: string, handle: string, clock: Clock = systemClock) =>
  onTeam(byId, studioId, "owner", clock, async (tx): Promise<Outcome> =>
    (await tx.studioInvite.deleteMany({ where: { studioId, user: { makerPage: { handle } } } })).count ? done : gone,
  );

/**
 * An invite counts while the studio is up, and while who sent it is an Owner there who is here and not on hold, with no block between the two.
 * For someone under 18 they must be friends still. The inbox asks the same in its own query (`studio_invite`).
 */
const open = (userId: string, studioId: string, now: Date) =>
  ({
    userId,
    studioId,
    studio: up(now),
    by: {
      status: "active",
      holds: { none: heldAt(now) },
      studios: { some: { studioId, role: "owner" } },
      ...notApart(userId),
    },
    OR: [
      { user: { adultOn: { lte: new Date(chicagoDayOf(now.getTime())) } } },
      { by: { followers: { some: { followerId: userId } }, follows: { some: { makerId: userId } } } },
    ],
  }) satisfies Prisma.StudioInviteWhereInput;

/** The invite as the person it is for reads it. Null once it was taken back. */
export async function invitationTo(
  userId: string,
  studioId: string,
  clock: Clock = systemClock,
): Promise<Invitation | null> {
  const now = at(clock);
  const row = await prisma().studioInvite.findFirst({
    where: open(userId, studioId, now),
    select: {
      role: true,
      edits: true,
      user: { select: { adultOn: true } },
      by: { select: named },
      studio: {
        select: {
          user: { select: named },
          members: {
            where: { shown: true },
            orderBy: { joinedAt: "asc" },
            take: 3,
            select: { user: { select: face } },
          },
        },
      },
    },
  });
  return (
    row && {
      id: studioId,
      studio: nameOf(row.studio.user),
      by: nameOf(row.by),
      role: roleOf(row),
      young: !grown(row.user, now),
      people: row.studio.members.map(({ user }) => ({ name: nameOf(user), photo: photoOf(user, now) })),
    }
  );
}

/** Every invite someone can answer now, the newest first, for the terminal. The site has each in the inbox. */
export async function invitationsTo(
  userId: string,
  clock: Clock = systemClock,
): Promise<(Invitation & { handle: string })[]> {
  const rows = await prisma().studioInvite.findMany({
    where: { userId },
    orderBy: { at: "desc" },
    take: TEAM_MOST,
    select: { studioId: true, studio: { select: { user: { select: named } } } },
  });
  const found = await Promise.all(
    rows.map(async ({ studioId, studio }) => {
      const invitation = await invitationTo(userId, studioId, clock);
      return invitation && { ...invitation, handle: studio.user.makerPage?.handle ?? "" };
    }),
  );
  return found.filter(invitation => invitation !== null);
}

/** Says yes, and works there from now on, or no. Either ends the invite. */
export function answerInvite(
  userId: string,
  studioId: string,
  yes: boolean,
  clock: Clock = systemClock,
): Promise<Outcome> {
  const now = at(clock);
  return prisma().$transaction(async tx => {
    // They themselves first, as deleting an account does: two yeses at once would both make their studio the one they work in.
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR NO KEY UPDATE`;
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${studioId} FOR NO KEY UPDATE`;
    const asked = await tx.studioInvite.findFirst({
      where: open(userId, studioId, now),
      select: { id: true, role: true, edits: true },
    });
    if (!asked) return gone;
    if (yes && roleOf(asked) !== "numbers" && !(await tx.user.count({ where: { id: userId, ...mayOwn(now) } })))
      return { problem: "young" };
    await tx.studioInvite.delete({ where: { id: asked.id } });
    if (!yes) return done;
    await tx.studioMember.updateMany({ where: { userId, working: true }, data: { working: false } });
    await tx.studioMember.create({
      data: { studioId, userId, role: asked.role, edits: asked.edits, joinedAt: now, working: true },
    });
    return done;
  });
}

/** An Owner changes what someone else can do. Someone who is made an Owner is told. */
export const setRole = (byId: string, studioId: string, handle: string, role: TeamRole, clock: Clock = systemClock) =>
  onTeam(byId, studioId, "owner", clock, async (tx, _, now): Promise<Outcome> => {
    const member = await memberBy(tx, studioId, handle);
    // Their own role isn't theirs to change: an Owner who has had enough leaves, or asks another one.
    if (!member || member.userId === byId) return gone;
    if (roleOf(member) === role) return done;
    if (role !== "numbers" && !(await tx.user.count({ where: { id: member.userId, ...mayOwn(now) } })))
      return { problem: role === "owner" ? "notOwner" : "notEditor" };
    await tx.studioMember.update({
      where: { studioId_userId: { studioId, userId: member.userId } },
      data: { ...keptRole(role), handedAt: role === "owner" ? now : null },
    });
    if (role !== "owner") await tx.studioInvite.deleteMany({ where: { studioId, byId: member.userId } });
    if (role === "numbers") await stopUsing(tx, studioId, member.userId);
    return done;
  });

export const removeMember = (byId: string, studioId: string, handle: string, clock: Clock = systemClock) =>
  onTeam(byId, studioId, "owner", clock, async (tx): Promise<Outcome> => {
    const member = await memberBy(tx, studioId, handle);
    if (!member || member.userId === byId) return gone;
    await tx.studioInvite.deleteMany({ where: { studioId, byId: member.userId } });
    await tx.studioMember.delete({ where: { studioId_userId: { studioId, userId: member.userId } } });
    await unsign(tx, studioId, member.userId);
    return done;
  });

/** Whether they are shown on the studio's page. Each says that for themselves. */
export const showMember = (userId: string, studioId: string, shown: boolean, clock: Clock = systemClock) =>
  onTeam(userId, studioId, null, clock, async (tx): Promise<Outcome> => {
    await tx.studioMember.update({ where: { studioId_userId: { studioId, userId } }, data: { shown } });
    return done;
  });

const otherOwner = (tx: Pick<Tx, "studioMember">, studioId: string, userId: string) =>
  tx.studioMember.count({
    where: { studioId, role: "owner", userId: { not: userId }, user: { status: "active", ...notForGood } },
  });

/**
 * Leaves a team. The only Owner says what happens to the studio first: who on the team is its Owner from now on (`to`), or that it closes, with
 * its games kept up by Ruken (`keep`) or taken off (`off`). Closing can't be undone. While Ruken has the studio paused its only Owner stays.
 */
export const leaveStudio = (
  userId: string,
  studioId: string,
  next: { to: string } | "keep" | "off" | null,
  clock: Clock = systemClock,
) =>
  onTeam(
    userId,
    studioId,
    null,
    clock,
    async (tx, me, now): Promise<Outcome> => {
      if (me.role === "owner" && !(await otherOwner(tx, studioId, userId))) {
        if (!next) return { problem: "last" };
        if (!(await tx.studio.count({ where: { userId: studioId, ...up(now) } }))) return gone;
        if (next === "keep" || next === "off") {
          if (next === "off")
            await tx.game.updateMany({
              where: { makerUserId: studioId, state: "live" },
              data: {
                state: "taken_off",
                stateReason: null,
                playtestAsking: false,
                // What waited for a check goes, as it does when an Owner takes one game off.
                heldAnswers: values.DbNull,
                heldBannerKey: null,
                heldAgeRating: null,
                heldContentMarks: [],
                pendingSince: null,
                pendingPullId: null,
                toFix: [],
                changedAt: null,
              },
            });
          await closeStudio(tx, studioId, now);
          return done;
        }
        const heir = await memberBy(tx, studioId, next.to);
        if (!heir || heir.userId === userId) return gone;
        if (!(await tx.user.count({ where: { id: heir.userId, ...mayOwn(now) } }))) return { problem: "notOwner" };
        await tx.studioMember.update({
          where: { studioId_userId: { studioId, userId: heir.userId } },
          data: { ...keptRole("owner"), handedAt: now },
        });
      }
      await tx.studioInvite.deleteMany({ where: { studioId, byId: userId } });
      await tx.studioMember.delete({ where: { studioId_userId: { studioId, userId } } });
      await unsign(tx, studioId, userId);
      return done;
    },
    true,
  );

/** A studio Ruken paused, as someone on its team sees it. Why is only for its Owners. Null while it isn't paused, and for anyone else. */
export async function heldTeam(userId: string, studioId: string, clock: Clock = systemClock): Promise<HeldTeam | null> {
  const now = at(clock),
    db = prisma();
  const row = await db.studioMember.findFirst({
    where: { userId, studioId, studio: { user: { status: "active", holds: { some: heldAt(now) } } } },
    select: {
      role: true,
      studio: {
        select: {
          user: {
            select: {
              ...named,
              holds: { where: heldAt(now), orderBy: { until: "desc" }, take: 1, select: { reason: true, until: true } },
            },
          },
        },
      },
    },
  });
  const hold = row?.studio.user.holds[0];
  if (!row || !hold) return null;
  const owner = row.role === "owner";
  return {
    id: studioId,
    name: nameOf(row.studio.user),
    until: hold.until,
    reason: owner ? saidReason(hold.reason) : null,
    last: owner && !(await otherOwner(db, studioId, userId)),
  };
}
/** Whether they are an Owner of this studio while Ruken has it paused, so they can ask for another look. */
export const ownsPaused = async (userId: string, studioId: string, clock: Clock = systemClock) =>
  !!(await heldTeam(userId, studioId, clock))?.reason;

/** The team as someone on it sees it. Null for anyone else. */
export async function teamView(userId: string, studioId: string, clock: Clock = systemClock): Promise<TeamView | null> {
  const now = at(clock);
  const studio = await prisma().studio.findFirst({
    where: { userId: studioId, ...up(now), members: { some: { userId } } },
    select: {
      user: { select: named },
      members: {
        orderBy: [{ joinedAt: "asc" }, { userId: "asc" }],
        select: {
          userId: true,
          role: true,
          edits: true,
          shown: true,
          user: { select: { ...face, holds: { where: heldAt(now), select: { until: true } } } },
        },
      },
      invites: { orderBy: { at: "asc" }, select: { role: true, edits: true, user: { select: face } } },
    },
  });
  const me = studio?.members.find(member => member.userId === userId);
  if (!studio || !me) return null;
  const people = studio.members.map(({ userId: id, role, edits, shown, user }) => ({
    handle: user.makerPage?.handle ?? "",
    name: nameOf(user),
    photo: photoOf(user, now),
    role: roleOf({ role, edits }),
    you: id === userId,
    // Someone under 18 is never on the page. The team reads only that they aren't there, as with anyone who hid themselves.
    shown: shown && grown(user, now),
    ...(id === userId && !grown(user, now) && { young: true }),
    // Someone's age or a hold on them is nobody else's to know, so only an Owner, who picks what each may do, hears of it, and not which it is.
    ...(me.role === "owner" && { mayOwn: user.status === "active" && !user.holds.length && grown(user, now) }),
  }));
  return {
    id: studioId,
    name: nameOf(studio.user),
    handle: studio.user.makerPage?.handle ?? "",
    role: roleOf(me),
    // Who looks comes first.
    people: people.sort((a, b) => Number(b.you) - Number(a.you)),
    asked:
      me.role === "owner"
        ? studio.invites.map(({ role, edits, user }) => ({
            handle: user.makerPage?.handle ?? "",
            name: nameOf(user),
            photo: photoOf(user, now),
            role: roleOf({ role, edits }),
          }))
        : [],
    last:
      me.role === "owner" &&
      !studio.members.some(
        ({ userId: id, role, user }) =>
          id !== userId && role === "owner" && user.status === "active" && user.holds.every(hold => hold.until),
      ),
  };
}

/**
 * Who is on the team, on the studio's page: who shows themselves there, is 18 or over and has a page of their own that is up. Nobody whom a block
 * keeps apart from who looks, and nobody for a page that is no studio's or that Ruken paused.
 */
export async function peopleOn(studioHandle: string, viewerId: string | null, clock: Clock = systemClock) {
  const now = at(clock);
  const rows = await prisma().studioMember.findMany({
    orderBy: [{ joinedAt: "asc" }, { userId: "asc" }],
    select: { user: { select: { ...named, adultOn: true } } },
    where: {
      shown: true,
      studio: { user: { ...up(now).user, makerPage: { handle: studioHandle } } },
      user: { ...mayOwn(now), makerPage: { listed: true }, ...notApart(viewerId) },
    },
  });
  return rows.map(({ user }) => ({ handle: user.makerPage!.handle, name: nameOf(user), photo: photoOf(user, now) }));
}

/** Every studio someone can work in: their own, then those they are on the team of. One that Ruken paused is there too, and can't be worked in. */
export async function studiosOf(
  userId: string,
  clock: Clock = systemClock,
  /** The one they use on this phone or computer, which comes before the one they work in everywhere. */ usingId:
    string | null = null,
): Promise<StudioRow[]> {
  const now = at(clock);
  const [me, teams] = await Promise.all([
    prisma().user.findUniqueOrThrow({ where: { id: userId }, select: face }),
    prisma().studioMember.findMany({
      where: { userId, studio: { user: { status: "active" } } },
      orderBy: [{ joinedAt: "asc" }, { studioId: "asc" }],
      select: {
        studioId: true,
        role: true,
        edits: true,
        working: true,
        studio: {
          select: { user: { select: { ...face, holds: { where: heldAt(now), select: { id: true }, take: 1 } } } },
        },
      },
    }),
  ]);
  const counts = await prisma().game.groupBy({
    by: ["makerUserId"],
    where: { makerUserId: { in: [userId, ...teams.map(team => team.studioId)] }, state: { not: "thrown_away" } },
    _count: true,
  });
  const games = (id: string) => counts.find(row => row.makerUserId === id)?._count ?? 0;
  return [
    {
      id: null,
      handle: me.makerPage?.handle ?? null,
      name: nameOf(me),
      photo: photoOf(me, now),
      listed: !!me.makerPage?.listed,
      role: null,
      games: games(userId),
      now: !usingId && !teams.some(team => team.working && !team.studio.user.holds.length),
      paused: false,
    },
    ...teams.map(({ studioId: id, role, edits, working, studio: { user } }) => ({
      id,
      handle: user.makerPage?.handle ?? null,
      name: nameOf(user),
      photo: photoOf(user, now),
      listed: !!user.makerPage?.listed,
      role: roleOf({ role, edits }),
      games: games(id),
      now: usingId ? id === usingId : working && !user.holds.length,
      paused: !!user.holds.length,
    })),
  ];
}

const some = { take: 1, select: { id: true } } as const;
/** All that says whether a game can move. Money stays with whoever made it, so a game that has any stays with it. */
const settled = {
  state: true,
  pendingSince: true,
  moneyIn: some,
  extraPurchases: some,
  statementLines: some,
  studioLines: some,
  moneyHolds: some,
  playDays: some,
  // A sale on its way, and member play that no day has counted yet.
  extras: { ...some, where: { checkouts: { some: { state: "paying" } } } },
  playSessions: { ...some, where: { basis: "member" } },
  poolShares: { ...some, where: { amountCents: { gt: 0 } } },
} satisfies Prisma.GameSelect;
type Settled = Prisma.GameGetPayload<{ select: typeof settled }>;

/**
 * Why a game stays where it is, if it does. While Ruken checks it, who made it is part of what is checked. With `pays`, members' play is shared
 * out at the end of a month to whoever has the game by then, so one that was played stays too.
 */
function staysFor(game: Settled, pays: boolean): Stays | null {
  if (game.state === "taken_down") return "down";
  if (game.state === "waiting" || game.pendingSince) return "waiting";
  const made = [
    game.moneyIn,
    game.extraPurchases,
    game.statementLines,
    game.studioLines,
    game.moneyHolds,
    game.poolShares,
    game.extras,
    ...(pays ? [game.playDays, game.playSessions] : []),
  ];
  return made.some(rows => rows.length) ? "money" : null;
}

/** Someone's own games, each with why it can't move, and the studios they are an Owner of. */
export async function movable(userId: string, pays: boolean, clock: Clock = systemClock): Promise<MoveView> {
  const [games, studios] = await Promise.all([
    prisma().game.findMany({
      where: { makerUserId: userId, state: { not: "thrown_away" } },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      select: { slug: true, name: true, ...settled },
    }),
    prisma().studioMember.findMany({
      where: { userId, role: "owner", studio: up(at(clock)) },
      orderBy: [{ joinedAt: "asc" }, { studioId: "asc" }],
      select: { studioId: true, working: true, studio: { select: { user: { select: named } } } },
    }),
  ]);
  return {
    games: games.map(({ slug, name, ...game }) => ({ slug, name, stays: staysFor(game, pays) })),
    studios: studios.map(({ studioId: id, working, studio: { user } }) => ({ id, name: nameOf(user), now: working })),
  };
}

/**
 * Moves one of someone's own games into a studio they are an Owner of, for good, and they work there from then on. Only who made it changes, so
 * its page, saves, reviews, versions and history stay. A key goes by who has a game, so keys for their own games stop opening it. It holds the studio and then the game, as every change to a team and its games does.
 */
export async function moveGame(
  userId: string,
  studioId: string,
  slug: string,
  pays: boolean,
  clock: Clock = systemClock,
): Promise<Outcome<object, Stays>> {
  const said = await onTeam(userId, studioId, "owner", clock, async (tx, _, now): Promise<Outcome<object, Stays>> => {
    // A sale holds the game too, so none can land between the look and the move.
    const [row] = await tx.$queryRaw<
      { id: string }[]
    >`SELECT id FROM "Game" WHERE slug = ${slug} AND "makerUserId" = ${userId} AND state <> 'thrown_away' FOR UPDATE`;
    if (!row) return { problem: "gone" };
    const stays = staysFor(await tx.game.findUniqueOrThrow({ where: { id: row.id }, select: settled }), pays);
    if (stays) return { problem: stays };
    await tx.game.update({ where: { id: row.id }, data: { makerUserId: studioId } });
    await moveSends(tx, row.id, studioId, now);
    await moveEdits(tx, row.id, userId, now);
    // The game names only who has it now, so this is all that says who had it before, for a case about something from then.
    await appendRecord(tx, {
      actor: "system",
      at: now,
      action: "game.move",
      room: "games",
      subjectKind: "game",
      subjectId: row.id,
      detail: { from: userId, to: studioId },
    });
    return { done: true };
  });
  // It has moved by now, so a failure here is no failure of the move. The page they go to names the studio itself.
  if ("done" in said) await workIn(userId, studioId, clock).catch(() => undefined);
  return said;
}
