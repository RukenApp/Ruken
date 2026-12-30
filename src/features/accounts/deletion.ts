import { captureException } from "@sentry/sveltekit";
import { DELETION_WAIT_DAYS } from "../../lib/account-rules.ts";
import type { Clock } from "../../lib/clock.ts";
import type { FileStore } from "../../lib/files/store.ts";
import { deleteOrNote, lookGoesOn } from "../record/record.ts";
import type { AccountDatabase, AccountTx } from "./repository.ts";
import {
  beginDeletion,
  cancelDeletion,
  dueDeletions,
  accountFiles,
  finishDeletion,
  leaveGames,
  clearVersions,
  leftVersions,
  stalePreviewUsers,
  claimPreview,
  startPurge,
  unlessLocked,
} from "./repository.ts";

// "Delete my account".
//
// Asking starts a 14-day wait. During it the account is `pending_deletion`: every read treats it like a
// signed-out stranger (handle.ts) including the session that may still undo the request.
// Signing in again before `purgeAfter` undoes it (`restoreOnSignIn`, called when a session is made). After the
// 14 days the daily job (`purgeDueAccounts`) removes the person's details and leaves a tombstone.

/** How long a person has to change their mind. */
export { DELETION_WAIT_DAYS } from "../../lib/account-rules.ts";
const DAY_MS = 24 * 60 * 60 * 1000;

/** What deletion needs: a database and the time. */
export interface DeletionDeps {
  readonly prisma: AccountDatabase;
  readonly clock: Clock;
}

/** What the purge asks about someone's money. The money feature is above this one, so whoever runs the purge hands it in. */
export interface LeaverMoney {
  /** Whether nothing is owed to them or on its way. Asked before anything of theirs is deleted, and a yes is for good: it closes their money. */
  mayGo(userId: string): Promise<boolean>;
  /** Asks again with the books held, and deletes what is personal of their money. False undoes the end of the purge. */
  closeMoney(tx: AccountTx, userId: string): Promise<boolean>;
}

/**
 * What the daily job needs besides that: the bucket a person's files (their photo) are kept in, and the server's
 * secret, which a number's kept sign-ups are found by (they hold only keyed hashes).
 */
export interface PurgeDeps extends DeletionDeps {
  readonly files: Pick<FileStore, "delete" | "deleteAll" | "list" | "put">;
  readonly secret: string;
  readonly money: LeaverMoney;
  /** Supplied by the jobs that can have creator posts. Only unlocked clip folders come back. */
  readonly closeCreator?: (tx: AccountTx, userId: string, now: Date) => Promise<string[] | "waits">;
}

/**
 * Starts the wait for a person, or answers the date of the wait already running (asking twice changes
 * nothing). A person with a staff role gets "staff" and nothing changes: staff are removed by another staff
 * member, so access is never ended by accident.
 */
export async function requestDeletion(
  deps: DeletionDeps,
  userId: string,
  keepSessionId: string | null = null,
): Promise<{ purgeAfter: Date } | "staff"> {
  const { prisma, clock } = deps;

  const now = clock.epochMs();
  const purgeAfter = new Date(now + DELETION_WAIT_DAYS * DAY_MS);
  return beginDeletion(prisma, userId, keepSessionId, now, purgeAfter);
}

/**
 * Sign-in calls this for every new session. Within the 14 days it cancels the waiting deletion and makes the
 * account active again, and answers true so sign-in can say "Welcome back. Your account will not be deleted."
 * Otherwise (nothing waiting, or the 14 days are over and only the daily job is left) it changes nothing and
 * answers false; such an account stays signed out.
 */
export async function restoreOnSignIn(prisma: AccountDatabase, clock: Clock, userId: string): Promise<boolean> {
  const now = new Date(clock.epochMs());
  return cancelDeletion(prisma, userId, now);
}

/**
 * The daily job: finishes every deletion whose 14 days are over, and answers how many it finished.
 *
 * Each account is finished on its own: one that fails stays open for the next run, the others are still finished, and
 * the run then throws, naming how many failed. Each is finished in a transaction of its own. The request is
 * claimed first (only the run that marks it purged goes on), so two runs at once never both finish the same
 * account. The `User` row stays, as a tombstone with nothing of the person in it, so the payment rows that point
 * at it stay true. A later slice that stores more of a person adds its own removal here, with a test.
 *
 * One that waits for a case about harm to a child is no failure: the hourly job opens it within the hour. Nothing of theirs is deleted before.
 * More than a day late, counted from the ask, something is wrong. So each run says so, and never whose account it is. The Owner's
 * Desk says it too.
 */
export async function purgeDueAccounts(deps: PurgeDeps): Promise<number> {
  if (!deps.secret) throw new Error("Authentication unavailable");
  const { prisma, clock } = deps;
  const now = new Date(clock.epochMs());
  const due = await dueDeletions(prisma, now);
  let finished = 0;
  let failures = 0;
  for (const { id, userId, requestedAt } of due) {
    // One account that fails (the bucket, or the database) is left open for tomorrow's run and does not stop the rest.
    try {
      const done = await purgeOne(deps, id, userId, now);
      if (done === true) finished += 1;
      if (done === "waits" && +now - +requestedAt > (DELETION_WAIT_DAYS + 1) * DAY_MS)
        captureException(
          new Error("An account can't be deleted: something that could harm a child has had no case for over a day"),
        );
    } catch {
      console.error("An account purge failed. The next run will retry it.");
      failures++;
    }
  }
  // A version that someone still played when its maker's account went.
  let left = 0;
  for (const folder of await leftVersions(prisma, now))
    await deps.files.deleteAll(folder).catch(() => {
      left += 1;
    });
  // The run still fails loudly, so the daily job's address answers an error and Cloudflare shows the run as failed.
  if (failures > 0) throw new Error(`${String(failures)} account(s) could not be deleted; ${String(finished)} were.`);
  if (left > 0)
    throw new Error(`${String(left)} old version(s) of games could not be deleted. The next run will retry them.`);
  return finished;
}

/**
 * Finishes one person's deletion. Answers false when another run claimed it first, the person came back just before, or money has to be paid first, and
 * "waits" when a later run has to, as something of theirs may have to go to the Owner first (`finishDeletion`).
 */
async function purgeOne(deps: PurgeDeps, id: string, userId: string, now: Date): Promise<boolean | "waits"> {
  const { prisma, files, money } = deps;
  if (!(await money.mayGo(userId))) return false;
  // Nothing is deleted before this ends, and nobody can undo the request after it.
  // A picture can be locked as a danger to a child, and then its file must stay. So each is first refused,
  // up or not, under the lock that press takes: one locked before this isn't among the keys below, and none is after.
  const games = await prisma.$transaction(
    async tx => {
      if (!(await startPurge(tx, id, now))) return null;
      let folders: string[] = [];
      if (deps.closeCreator) {
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR NO KEY UPDATE`;
        const result = await deps.closeCreator(tx, userId, now);
        if (result === "waits") return result;
        folders = result;
      }
      await tx.$queryRaw`SELECT id FROM "MakerPage" WHERE "userId" = ${userId} FOR UPDATE`;
      // What our AI still looks at, or found possible harm to a child in, keeps its file until the Owner has it.
      if (await lookGoesOn(tx, userId, now)) return "waits" as const;
      const page = await tx.makerPage.findUnique({
        where: { userId },
        select: { photoKey: true, extra: { select: { bannerKey: true } } },
      });
      const up = [
        { kind: "photo" as const, key: page?.photoKey },
        { kind: "banner" as const, key: page?.extra?.bannerKey },
      ];
      await tx.mediaCheck.createMany({
        skipDuplicates: true,
        data: up.flatMap(({ kind, key }) =>
          key ? { ownerId: userId, kind, key, state: "refused" as const, at: now } : [],
        ),
      });
      await tx.mediaCheck.updateMany({
        where: { ownerId: userId, kind: { in: ["photo", "banner"] } },
        data: { state: "refused" },
      });
      return { ...(await leaveGames(tx, userId, now)), folders };
    },
    { timeout: 60_000 },
  );
  if (!games) return false;
  if (games === "waits") return games;
  const { removed, live, folders, copies } = games;
  for (const folder of folders) await files.deleteAll(folder);
  // Delete these files while the request is open. Until a file is gone its row still holds its key, so the next run finishes one that fails.
  // A retry can safely delete a missing file.
  const { checkedKeys, photoKey, bannerKey, held } = await accountFiles(prisma, userId);
  for (const key of checkedKeys) await files.delete(key);
  if (photoKey) await files.delete(photoKey);
  if (bannerKey) await files.delete(bannerKey);
  // Their live games stay, so any of these can still be locked. Then its file stays until that has moved.
  for (const one of held)
    await unlessLocked(prisma, one, async () => {
      await files.delete(one.key);
      // Its smaller sizes, and the pieces an older clip was once cut into.
      if (one.key.startsWith("clips/"))
        for (const made of ["mp4", "hls"]) await files.deleteAll(one.key.replace(/\/([^/]+)\.\w+$/, `/${made}/$1/`));
    });
  // Every other version of a live game: older ones, one that waits, one never sent, and what is left of a copy that stopped halfway, which
  // no row names. So the bucket is asked what is there.
  for (const game of live) {
    const folder = `files/${game.publicId}/`;
    await clearVersions(prisma, game, now, async keep => {
      const versions = new Set(
        (await files.list(folder)).map(key => key.slice(0, key.indexOf("/", folder.length) + 1)),
      );
      for (const version of versions) if (!keep.has(version)) await files.deleteAll(version);
    });
    await files.deleteAll(`uploads/${game.publicId}/`);
  }
  // `leaveGames` took these out of their games, so none is locked from here on. One that was before keeps its file until that has moved, and the hourly job deletes what is left of it.
  for (const publicId of removed) {
    await files.deleteAll(`files/${publicId}/`);
    await files.deleteAll(`uploads/${publicId}/`);
    for (const mark of await files.list(`clips/${publicId}/hls/`)) {
      if (mark.endsWith("/ready")) await files.delete(mark);
    }
    await deleteOrNote(files, [`clips/${publicId}/`, `pictures/${publicId}/`], now, prisma);
  }

  return finishDeletion(prisma, id, userId, now, deps.secret, removed, money.closeMoney, copies);
}

// The seed has already checked every account. Restrict each claim again, so unrelated
// requests on a shared preview can never be swept up by this job.
export async function purgePreviewAccounts(deps: PurgeDeps) {
  if (!deps.secret) throw new Error("Authentication unavailable");
  const { prisma, clock } = deps;
  const now = new Date(clock.epochMs());
  const cutoff = new Date(+now - 7 * DAY_MS);
  for (const { id: userId } of await stalePreviewUsers(prisma, cutoff)) {
    const request = await claimPreview(prisma, userId, now, cutoff);
    if (request) await purgeOne(deps, request.id, userId, now);
  }
}
