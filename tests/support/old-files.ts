import { newFiles } from "../../src/features/games/games.ts";
import type { TestDatabase } from "../features/accounts/database.ts";

/** Makes what is in every game older than what our AI looks at each hour, so a test counts only what it adds itself. */
export async function oldFiles(db: TestDatabase["prisma"]) {
  const old = new Date("2026-01-01T00:00:00Z"),
    change = { updatedAt: old },
    has = { not: null };
  await db.gamePicture.updateMany({ data: { createdAt: old } });
  await db.gameHeldPicture.updateMany({ data: { createdAt: old } });
  for (const clips of [db.gameClip, db.gameHeldClip] as { updateMany(all: object): Promise<unknown> }[])
    await clips.updateMany({ where: { encodedAt: has }, data: { encodedAt: old } });
  await db.gameUpdate.updateMany({ data: change });
  await db.gameExtra.updateMany({ data: { acceptedAt: old } });
  await db.extraDraft.updateMany({ data: change });
  // A banner counts as new again with each change of its game.
  await db.game.updateMany({ data: { ...change, bannerKey: null, heldBannerKey: null } });
  const left = (await newFiles(new Date("2026-06-01T00:00:00Z"), db as never)).filter(({ ready }) => ready);
  if (left.length) throw new Error("The seed has a file that our AI still looks at: " + left[0]!.key);
}
