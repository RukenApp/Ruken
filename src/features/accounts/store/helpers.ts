// Keys with a role (helper-keys.ts), and what was sent with one.
import { KEY_UNUSED_DAYS } from "../../../lib/account-rules.ts";
import type { Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { GamePart } from "../../../lib/server/generated/prisma/enums.ts";
import type { AnswerResult } from "../computer-keys.ts";
import { type HelperKeyRow, MAX_HELPER_KEYS, mayGive, type Scope } from "../helper-keys.ts";
import { keptRole, roleOf, type TeamRole } from "../teams.ts";
import { type AccountDatabase, type AccountTx, heldAt, lockComputers } from "./rows.ts";
import { roleFor } from "./teams.ts";

/** A Yes that lets a computer in for one maker with a role. Only the first answer to a code counts, as for the other Yes. */
export function saveHelperAnswer(
  db: AccountDatabase,
  clock: Clock,
  id: string,
  { userId, makerId, role }: { userId: string; makerId: string; role: TeamRole },
) {
  return db.$transaction(async (tx): Promise<AnswerResult> => {
    await lockComputers(tx, userId);
    const now = new Date(clock.epochMs());
    if (!(await tx.user.count({ where: { id: userId, status: "active", holds: { none: heldAt(now) } } })))
      return "wrong";
    if (!mayGive(await roleFor(tx, clock, userId, makerId), role)) return "no_role";
    const coming = await tx.computerSignIn.count({ where: { helperOfId: userId, expiresAt: { gt: now } } });
    if (coming + (await tx.helperKey.count({ where: { userId } })) >= MAX_HELPER_KEYS) return "too_many_keys";
    const { count } = await tx.computerSignIn.updateMany({
      where: { id, answer: null, expiresAt: { gt: now } },
      data: { answer: "role", helperOfId: userId, makerId, ...keptRole(role) },
    });
    return count ? "yes" : "answered";
  });
}
/** Collects the key of such a Yes, once. */
export function exchangeHelperKey(
  db: AccountDatabase,
  clock: Clock,
  row: { id: string; name: string; helperOfId: string; makerId: string; role: "owner" | "numbers"; edits: boolean },
  keyHash: string,
) {
  return db.$transaction(async tx => {
    await lockComputers(tx, row.helperOfId);
    const { count } = await tx.computerSignIn.deleteMany({
      where: { id: row.id, helperOfId: row.helperOfId, answer: "role", expiresAt: { gt: new Date(clock.epochMs()) } },
    });
    return count
      ? saveHelperKey(tx, clock, {
          userId: row.helperOfId,
          makerId: row.makerId,
          role: roleOf(row),
          name: row.name,
          keyHash,
        })
      : ("gone" as const);
  });
}

/** Keeps one key, inside the lock of its person's computers. The studio's row is held too, so nobody is taken off its team in between. */
export async function saveHelperKey(
  tx: AccountTx,
  clock: Clock,
  {
    userId,
    makerId,
    role,
    name,
    keyHash,
  }: { userId: string; makerId: string; role: TeamRole; name: string; keyHash: string },
): Promise<"saved" | "full" | "gone"> {
  const now = new Date(clock.epochMs());
  if (makerId !== userId) await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${makerId} FOR SHARE`;
  if (!(await tx.user.count({ where: { id: userId, status: "active", holds: { none: heldAt(now) } } }))) return "gone";
  if (!mayGive(await roleFor(tx, clock, userId, makerId), role)) return "gone";
  if ((await tx.helperKey.count({ where: { userId } })) >= MAX_HELPER_KEYS) return "full";
  await tx.helperKey.create({ data: { userId, makerId, name, keyHash, ...keptRole(role), createdAt: now } });
  return "saved";
}

const unusedSince = (clock: Clock) => clock.epochMs() - KEY_UNUSED_DAYS * 86_400_000;
/** Someone's own keys for one maker, the newest first. Nobody sees another's, an Owner included. */
export async function helperKeysOf(
  db: AccountDatabase,
  clock: Clock,
  userId: string,
  makerId: string,
): Promise<HelperKeyRow[]> {
  const rows = await db.helperKey.findMany({
    where: { userId, makerId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { id: true, name: true, role: true, edits: true, createdAt: true, lastUsedAt: true },
  });
  return rows.map(({ id, name, createdAt, lastUsedAt, ...role }) => ({
    id,
    name,
    createdAt,
    lastUsedAt,
    role: roleOf(role),
    stopped: +(lastUsedAt ?? createdAt) < unusedSince(clock),
  }));
}
export const removeHelperKey = async (db: AccountDatabase, userId: string, id: string) =>
  (await db.helperKey.deleteMany({ where: { id, userId } })).count > 0;

/** The key with this hash, when it works: its person is here and not on hold, and it was used in the last 90 days. */
export async function helperByHash(db: AccountDatabase, clock: Clock, keyHash: string) {
  const now = new Date(clock.epochMs());
  const row = await db.helperKey.findFirst({
    where: { keyHash, user: { status: "active", holds: { none: heldAt(now) } } },
    select: {
      id: true,
      userId: true,
      makerId: true,
      name: true,
      role: true,
      edits: true,
      createdAt: true,
      lastUsedAt: true,
    },
  });
  if (!row || +(row.lastUsedAt ?? row.createdAt) < unusedSince(clock)) return null;
  // Written at most once an hour, as for a computer.
  if (!row.lastUsedAt || +now - +row.lastUsedAt > 3_600_000)
    await db.helperKey.updateMany({ where: { id: row.id }, data: { lastUsedAt: now } });
  return {
    userId: row.userId,
    keyId: row.id,
    letInAt: row.createdAt,
    scope: { makerId: row.makerId, role: roleOf(row), name: row.name } satisfies Scope,
  };
}

/** All of someone's keys and the ones on their way, wherever their computers go too. */
export async function dropHelperKeys(
  tx: Pick<AccountTx, "helperKey" | "computerSignIn">,
  userId: string,
  makerId?: string,
) {
  await tx.helperKey.deleteMany({ where: { userId, makerId } });
  await tx.computerSignIn.deleteMany({ where: { helperOfId: userId, makerId } });
}

/** Turns off sending from GitHub for these makers, and forgets what was seen there. The setting goes first: whoever notes what they saw holds it. */
export async function stopSends(tx: Pick<AccountTx, "gitHubSend" | "gitHubSeen">, where: Prisma.GitHubSendWhereInput) {
  const makers = (await tx.gitHubSend.findMany({ where, select: { makerId: true } })).map(({ makerId }) => makerId);
  if (!makers.length) return;
  await tx.gitHubSend.deleteMany({ where: { AND: [where, { makerId: { in: makers } }] } });
  await tx.gitHubSeen.deleteMany({ where: { game: { makerUserId: { in: makers } } } });
}
/** A game moves to a studio: what was seen for whoever had it is forgotten, and only files from after the move are sent for the studio by themselves. */
export async function moveSends(
  tx: Pick<AccountTx, "gitHubSend" | "gitHubSeen">,
  gameId: string,
  studioId: string,
  at: Date,
) {
  await tx.gitHubSeen.deleteMany({ where: { gameId } });
  if (await tx.gitHubSend.count({ where: { makerId: studioId } }))
    await tx.gitHubSeen.create({ data: { gameId, commitSha: "", at, movedAt: at } });
}
/** News, or a change to it, that players don't have yet. */
export const NEWS_WAITS = {
  OR: [{ waiting: true }, { heldTitle: { not: null } }, { heldBody: { not: null } }, { heldPictureKey: { not: null } }],
};
/** The parts of a live game that hold something players don't have yet. Null for one that isn't live, where nothing is held apart. */
export async function heldParts(tx: Pick<AccountTx, "game">, gameId: string): Promise<GamePart[] | null> {
  const game = await tx.game.findUniqueOrThrow({
    where: { id: gameId },
    select: {
      state: true,
      heldAnswers: true,
      heldAgeRating: true,
      heldBannerKey: true,
      heldClips: { select: { shape: true } },
      heldPictures: { select: { id: true }, take: 1 },
      updates: { where: NEWS_WAITS, select: { id: true }, take: 1 },
    },
  });
  return game.state !== "live"
    ? null
    : [
        ...new Set([
          ...(Object.keys(game.heldAnswers ?? {}) as GamePart[]),
          ...(game.heldAgeRating ? ["age_rating" as const] : []),
          ...(game.heldBannerKey ? ["page_look" as const] : []),
          ...(game.heldPictures.length ? ["pictures" as const] : []),
          ...(game.updates.length ? ["updates" as const] : []),
          ...game.heldClips.map(({ shape }) =>
            shape === "wide" ? ("wide_video" as const) : ("upright_video" as const),
          ),
        ]),
      ];
}
/** A game moves to a studio: what waits in it is its maker's, so another Owner looks at it before they send it. Of one that isn't live, that is all of it, but
 *  for one that was only taken off: nothing in it is new. */
export async function moveEdits(tx: Pick<AccountTx, "game" | "gameEdit">, gameId: string, byId: string, at: Date) {
  if (await tx.game.count({ where: { id: gameId, state: "taken_off", livePullId: { not: null }, changedAt: null } }))
    return;
  const parts = (await heldParts(tx, gameId)) ?? Object.values(GamePart);
  await tx.gameEdit.createMany({ data: parts.map(part => ({ gameId, part, byId, at })), skipDuplicates: true });
}
/** Whether someone's say still sends new files for a maker: never once they are no Owner, and not now while either is on hold. */
export async function maySendFor(
  clock: Clock,
  userId: string,
  makerId: string,
  db: Pick<AccountDatabase, "user" | "studioMember"> = prisma(),
): Promise<"yes" | "later" | "never"> {
  if (userId !== makerId && !(await db.studioMember.count({ where: { studioId: makerId, userId, role: "owner" } })))
    return "never";
  const both = [...new Set([userId, makerId])];
  return (await db.user.count({
    where: { id: { in: both }, status: "active", holds: { none: heldAt(new Date(clock.epochMs())) } },
  })) === both.length
    ? "yes"
    : "later";
}
