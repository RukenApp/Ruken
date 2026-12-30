import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { appendRecord, type Press } from "../../record/record.ts";
import type { TeamRefusal } from "../repository.ts";

// How we do it: one page for each room. A page has no row until someone changes it, and reads as it was first written.

type Tx = Prisma.TransactionClient;

/** The pages someone has changed, each with the oldest suggestion that still waits. */
export async function changedPages() {
  const db = prisma(),
    rows = await db.staffHowTo.findMany({
      select: {
        slug: true,
        body: true,
        changedAt: true,
        changedById: true,
        suggestions: {
          where: { state: "open" },
          orderBy: [{ at: "asc" }, { id: "asc" }],
          take: 1,
          select: { id: true, body: true },
        },
      },
    });
  const people = await db.user.findMany({
    where: { id: { in: rows.map(({ changedById }) => changedById) }, status: { not: "deleted" } },
    select: { id: true, name: true },
  });
  return rows.map(({ slug, body, changedAt, changedById, suggestions }) => ({
    slug,
    body,
    changedAt,
    by: people.find(({ id }) => id === changedById)?.name ?? null,
    suggestion: suggestions[0] ?? null,
  }));
}

/** `since` is when the page on the screen was last changed, or null for one as it was first written. */
export type HowChange =
  | { do: "edit"; body: string; since: Date | null }
  | { do: "take"; suggestion: string; since: Date }
  | { do: "leave"; suggestion: string };

/** Makes one change to a page, with its line. The page on the screen must be the page as it is, or nothing changes. */
export async function changeHow(
  tx: Tx,
  at: Date,
  by: Press,
  page: { slug: string; room: string; title: string },
  change: HowChange,
): Promise<TeamRefusal | null> {
  const { slug } = page,
    changed = { changedById: by.actorId, changedAt: at };
  let body = change.do === "edit" ? change.body : null;
  if (change.do !== "edit") {
    const { count } = await tx.staffHowToSuggestion.updateMany({
      where: { id: change.suggestion, state: "open", page: { slug } },
      data: { state: change.do === "take" ? "taken" : "left", decidedById: by.actorId },
    });
    if (!count) return "changed";
    if (change.do === "take")
      ({ body } = await tx.staffHowToSuggestion.findUniqueOrThrow({
        where: { id: change.suggestion },
        select: { body: true },
      }));
  }
  if (change.do !== "leave") {
    // Of two people at once, the second waits for the first here and then matches nothing.
    const { count } = change.since
      ? await tx.staffHowTo.updateMany({ where: { slug, changedAt: change.since }, data: { body: body!, ...changed } })
      : await tx.staffHowTo.createMany({ skipDuplicates: true, data: { ...page, body: body!, ...changed } });
    if (!count) return "changed";
  }
  await appendRecord(tx, {
    actor: "person",
    ...by,
    at,
    action: "how." + change.do,
    room: "how",
    subjectKind: "how",
    subjectId: slug,
  });
  return null;
}
