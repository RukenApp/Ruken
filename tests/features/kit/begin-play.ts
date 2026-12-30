import { createHash } from "node:crypto";
import type { PlayBasis } from "../../../src/features/play/play.ts";
import type { PrismaClient } from "../../../src/lib/server/db.ts";

export const token = "the-play-token";

/** A play that has begun, with the token above. */
export async function beginPlay(
  prisma: PrismaClient,
  owner: { userId: string; gameId: string; pullId: string },
  basis: PlayBasis,
  startedAt: Date,
) {
  const id = crypto.randomUUID(),
    passId = id.replaceAll("-", "").slice(0, 22);
  await prisma.playPass.create({
    data: { ...owner, id: passId, madeAt: startedAt, expiresAt: new Date(+startedAt + 3600_000) },
  });
  await prisma.playSession.create({
    data: { ...owner, id, passId, basis, startedAt, tokenHash: createHash("sha256").update(token).digest("hex") },
  });
  return id;
}
