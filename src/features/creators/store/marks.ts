import { createHmac } from "node:crypto";
import { systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { createRateLimiter, placeOf } from "../../../lib/server/rate-limit.ts";
import { actionLimit, type Mark } from "../../actions/actions.ts";

export const markLimit = (userId: string, clock = systemClock) =>
  actionLimit(createRateLimiter(prisma(), clock), userId);

/** A separate bucket so watching the feed can't spend the viewer's allowance for deliberate actions. */
export function watchLimit(
  userId: string | undefined,
  address: () => string,
  secret: string,
  size: number,
  clock = systemClock,
) {
  const key = userId
    ? "user:" + userId
    : "address:" + createHmac("sha256", secret).update(placeOf(address())).digest("hex");
  return createRateLimiter(prisma(), clock).hit("api:creator-watches:" + key, { max: 120, windowMs: 60_000 }, size);
}

export const marksBy = (userId: string, kind: Mark) =>
  prisma().creatorMark.findMany({
    where: { userId, kind },
    select: { postId: true, at: true },
    orderBy: [{ at: "desc" }, { postId: "asc" }],
  });

export async function setMark(userId: string, postId: string, kind: Mark, on: boolean, at: Date) {
  const key = { userId, postId, kind };
  return prisma().$transaction(async tx => {
    if (on) await tx.creatorMark.createMany({ data: [{ ...key, at }], skipDuplicates: true });
    else await tx.creatorMark.deleteMany({ where: key });
    return { on, count: await tx.creatorMark.count({ where: { postId, kind } }) };
  });
}
