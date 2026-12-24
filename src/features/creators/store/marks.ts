import { prisma } from "../../../lib/server/db.ts";
import type { Mark } from "../../actions/actions.ts";

export const marksBy = (userId: string, kind: Mark) => prisma().creatorMark.findMany({
  where: { userId, kind }, select: { postId: true, at: true }, orderBy: [{ at: "desc" }, { postId: "asc" }],
});

export async function setMark(userId: string, postId: string, kind: Mark, on: boolean, at: Date) {
  const key = { userId, postId, kind };
  return prisma().$transaction(async tx => {
    if (on) await tx.creatorMark.createMany({ data: [{ ...key, at }], skipDuplicates: true });
    else await tx.creatorMark.deleteMany({ where: key });
    return { on, count: await tx.creatorMark.count({ where: { postId, kind } }) };
  });
}
