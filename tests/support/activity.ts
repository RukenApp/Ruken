import type { PrismaClient } from "./generated/prisma/client.ts";

export async function played(db: PrismaClient, userId: string, gameId: string, startedAt: Date, receivedAt?: Date) {
  const game = await db.game.findUniqueOrThrow({ where: { id: gameId } });
  const data = { gameId, userId, pullId: game.livePullId! };
  const passId = crypto.randomUUID().replaceAll("-", "").slice(0, 22);
  await db.playPass.create({
    data: { ...data, id: passId, madeAt: startedAt, expiresAt: new Date(+startedAt + 3600000) },
  });
  await db.playSession.create({
    data: {
      ...data,
      id: crypto.randomUUID(),
      passId,
      startedAt,
      basis: "member",
      tokenHash: "0".repeat(64),
      beats: receivedAt ? { create: { receivedAt, attentive: true } } : undefined,
    },
  });
}
