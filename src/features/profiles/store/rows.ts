// What more than one of these files reads of a page.
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { heldBack } from "../checks.ts";
import type { Section } from "../sections.ts";

// Prisma list fields collapse SQL NULL into []. Keep the standing order distinct from hiding everything.
export async function extras(db: Prisma.TransactionClient, pageId: string) {
  const [row] = await db.$queryRaw<{ bannerKey: string | null; sections: Section[] | null }[]>`
    SELECT "bannerKey", sections::text[] AS sections FROM "PageExtra" WHERE "pageId" = ${pageId}`;
  return row ?? { bannerKey: null, sections: null };
}

export type PictureKind = "photo" | "banner";

export async function lockAnyPage(tx: Prisma.TransactionClient, userId: string) {
  const [page] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "MakerPage" WHERE "userId" = ${userId} FOR UPDATE`;
  return page?.id;
}

/** Every change to what a page shows takes this lock first, so two at once go one after the other. */
export async function lockPage(tx: Prisma.TransactionClient, userId: string) {
  const id = await lockAnyPage(tx, userId);
  if (!id) throw new Error("Missing page");
  return id;
}

/** The links among these that aren't up. A link's row has the link's own id as its key. */
export async function heldLinks(db: Prisma.TransactionClient, ids: string[]) {
  const rows = ids.length
    ? await db.mediaCheck.findMany({
        where: { kind: "link", key: { in: ids }, state: { not: "shown" } },
        select: { key: true, state: true, why: true },
      })
    : [];
  return new Map(rows.map(row => [row.key, heldBack(row)]));
}
export const orderBy = [{ position: "asc" }, { id: "asc" }] as const;

/** Why Ruken took this page down, or null when it didn't or put it back since. */
export async function openTakedown(db: Prisma.TransactionClient, pageUserId: string) {
  const row = await db.pageTakedown.findFirst({ where: { pageUserId, liftedAt: null }, select: { reason: true } });
  return row?.reason ?? null;
}
