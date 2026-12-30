import type { TestDatabase } from "../features/accounts/database.ts";

/** Its game waits for a check with its files copied, as after `ruken send`, which has a test of its own. So there is a version to play. */
export async function sendGame(db: TestDatabase["prisma"], id: string, at: Date, more: object = {}) {
  const pull = await db.gamePull.create({
    data: {
      id: crypto.randomUUID(),
      gameId: id,
      commitSha: "a".repeat(40),
      fileCount: 1,
      totalBytes: 10n,
      connectHosts: [],
      pulledAt: at,
    },
  });
  await db.game.update({
    where: { id },
    data: { state: "waiting", pendingSince: at, pendingPullId: pull.id, ...more },
  });
}
