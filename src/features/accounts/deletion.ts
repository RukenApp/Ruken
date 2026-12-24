import { captureException } from "@sentry/sveltekit";
import { DELETION_WAIT_DAYS } from "../../lib/account-rules.ts";
import type { Clock } from "../../lib/clock.ts";
import type { FileStore } from "../../lib/files/store.ts";
import type { AccountDatabase } from "./repository.ts";
import {
  beginDeletion, cancelDeletion, dueDeletions, accountFiles, finishDeletion, stalePreviewUsers, claimPreview,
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

/**
 * What the daily job needs besides that: the bucket a person's files (their photo) are kept in, and the server's
 * secret, which a number's kept sign-ups are found by (they hold only keyed hashes).
 */
export interface PurgeDeps extends DeletionDeps {
  readonly files: Pick<FileStore, "delete" | "deleteAll" | "list">;
  readonly secret: string;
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
 * One that waits for a case about harm to a child (`finishDeletion`) is no failure: the hourly job opens it within the hour.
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
        captureException(new Error("An account can't be deleted: something that could harm a child has had no case for over a day"));
    } catch {
      console.error("An account purge failed. The next run will retry it.");
      failures++;
    }
  }
  // The run still fails loudly, so the daily job's address answers an error and Cloudflare shows the run as failed.
  if (failures > 0)
    throw new Error(
      `${String(failures)} account(s) could not be deleted; ${String(finished)} were.`,
    );
  return finished;
}

/** Finishes one person's deletion. Answers false when another run claimed it first, and "waits" when a later one has to (`finishDeletion`). */
async function purgeOne(deps: PurgeDeps, id: string, userId: string, now: Date): Promise<boolean | "waits"> {
  const { prisma, files } = deps;
  // A picture can be locked as a danger to a child, and then its file must stay. So each is first refused,
  // up or not, under the lock that press takes: one locked before this isn't among the keys below, and none is after.
  await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "MakerPage" WHERE "userId" = ${userId} FOR UPDATE`;
    const page = await tx.makerPage.findUnique({ where: { userId }, select: { photoKey: true, extra: { select: { bannerKey: true } } } });
    const up = [{ kind: "photo" as const, key: page?.photoKey }, { kind: "banner" as const, key: page?.extra?.bannerKey }];
    await tx.mediaCheck.createMany({ skipDuplicates: true,
      data: up.flatMap(({ kind, key }) => key ? { ownerId: userId, kind, key, state: "refused" as const, at: now } : []) });
    await tx.mediaCheck.updateMany({ where: { ownerId: userId, kind: { in: ["photo", "banner"] } }, data: { state: "refused" } });
  });
  // Delete these files while the rows still hold their keys. A retry can safely delete a missing file.
  const { checkedKeys, photoKey, bannerKey, games, orphanedKeys } = await accountFiles(prisma, userId);
  for (const key of checkedKeys) await files.delete(key);
  if (photoKey) await files.delete(photoKey);
  if (bannerKey) await files.delete(bannerKey);
  for (const { publicId } of games) {
    await files.deleteAll(`files/${publicId}/`);
    for (const mark of await files.list(`clips/${publicId}/hls/`)) {
      if (mark.endsWith("/ready")) await files.delete(mark);
    }
    await files.deleteAll(`clips/${publicId}/`);
    await files.deleteAll(`pictures/${publicId}/`);
  }

  const finished = await finishDeletion(prisma, id, userId, now, deps.secret);
  if (finished === true) {
    for (const key of await orphanedKeys()) {
      await files.delete(key);
      if (key.startsWith("clips/")) await files.deleteAll(key.replace(/\/([^/]+)\.\w+$/, "/mp4/$1/"));
    }
  }
  return finished;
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
