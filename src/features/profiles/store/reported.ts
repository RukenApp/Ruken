// Pages people reported, and what staff decide about them.
import { createHash } from "node:crypto";
import { type Clock, systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { decided, type Decider, type Whose } from "../../actions/actions.ts";
import { appendRecord, blot, tell } from "../../record/record.ts";
import type { PageCall, PageResult } from "../ports.ts";
import { retired } from "./pictures.ts";
import { heldLinks, lockAnyPage, openTakedown, orderBy } from "./rows.ts";

const reportedSelect = {
  id: true,
  userId: true,
  handle: true,
  name: true,
  oneLine: true,
  photoKey: true,
  listed: true,
  extra: { select: { bannerKey: true } },
  links: { where: { hidden: false }, orderBy: [...orderBy], select: { id: true, title: true, url: true } },
  user: {
    select: {
      pageReportsReceived: {
        orderBy: [{ changedAt: "desc" }, { id: "asc" }],
        select: { userId: true, reason: true, note: true, madeAt: true, changedAt: true },
      },
    },
  },
} satisfies Prisma.MakerPageSelect;

/** A page's own words and its reports, as staff decide on them. `version` moves with either, and holds no id of a reporter. */
function reportedOf({
  user: { pageReportsReceived: reports },
  ...page
}: Prisma.MakerPageGetPayload<{ select: typeof reportedSelect }>) {
  const version = createHash("sha256")
    .update(
      JSON.stringify([
        { ...page, userId: undefined },
        reports.map(({ reason, note, changedAt }) => [reason, note, changedAt]),
      ]),
    )
    .digest("hex");
  return { ...page, version, reports };
}

/** Every page with a report nobody has decided. */
export async function reportedPages(db = prisma()) {
  const pages = await db.makerPage.findMany({
    where: { user: { pageReportsReceived: { some: {} } } },
    select: reportedSelect,
  });
  return pages.map(reportedOf);
}

/** Whose case a page is: its owner's, and everyone's who reported it. */
export async function whosePage(pageUserId: string, db: Prisma.TransactionClient = prisma()): Promise<Whose> {
  const reports = await db.pageReport.findMany({ where: { pageUserId }, select: { userId: true } });
  return { writer: pageUserId, reporters: reports.map(({ userId }) => userId) };
}

/** One page as its case shows it, with the links that are up. */
export async function reportedPage(handle: string, db = prisma()) {
  const found = await db.makerPage.findUnique({ where: { handle }, select: reportedSelect });
  if (!found) return null;
  const page = reportedOf(found),
    held = await heldLinks(
      db,
      page.links.map(({ id }) => id),
    );
  return {
    ...page,
    links: page.links.filter(({ id }) => !held.has(id)),
    takenDown: await openTakedown(db, page.userId),
  };
}

/**
 * One person's decision on a reported page: the page, its reports, the line and the notices, in one transaction. Nothing
 * told or kept names the page or who reported it.
 */
export function decidePage(
  handle: string,
  by: Decider,
  version: string,
  call: PageCall,
  clock: Clock = systemClock,
  db = prisma(),
) {
  return db.$transaction(async (tx): Promise<PageResult> => {
    const found = await tx.makerPage.findUnique({ where: { handle }, select: { userId: true } });
    // The page goes with its account, which can be deleted while this waits for the lock.
    if (!found || !(await lockAnyPage(tx, found.userId))) return "missing";
    const { userId: pageUserId } = found;
    await tx.$queryRaw`SELECT id FROM "PageReport" WHERE "pageUserId" = ${pageUserId} ORDER BY id FOR UPDATE`;
    const { reports, ...page } = reportedOf(
      await tx.makerPage.findUniqueOrThrow({ where: { userId: pageUserId }, select: reportedSelect }),
    );
    const press = await decided(tx, by, await whosePage(pageUserId, tx));
    if (!press) return "missing";
    if (!reports.length || page.version !== version) return "changed";
    const at = new Date(clock.epochMs()),
      down = call.do === "take-down",
      why = call.why ? blot(call.why, at) : undefined;
    if (down) {
      await tx.makerPage.update({ where: { userId: pageUserId }, data: { listed: false } });
      if (!(await openTakedown(tx, pageUserId)))
        await tx.pageTakedown.create({
          data: { pageUserId, reason: call.reason, note: why, byId: press.actorId, at, wasUp: page.listed },
        });
    }
    const reporters = await tx.user.findMany({
      where: { id: { in: reports.map(({ userId }) => userId), not: pageUserId }, status: "active" },
      select: { id: true },
      orderBy: { id: "asc" },
    });
    await tx.pageReport.deleteMany({ where: { pageUserId } });
    await appendRecord(tx, {
      actor: "person",
      ...press,
      at,
      action: down ? "report.page.take_down" : "report.page.leave_up",
      room: "reports",
      subjectKind: "page",
      subjectId: pageUserId,
      why,
      detail: { reports: reports.length, ...(down && { reason: call.reason }) },
    });
    for (const { id: userId } of reporters)
      await tell(tx, { userId, at, kind: down ? "page_report_taken_down" : "page_report_left_up" });
    if (down) await tell(tx, { userId: pageUserId, at, kind: "page_taken_down", reason: call.reason });
    return "done";
  });
}

/**
 * Lifts Ruken's take-down of a page, in the transaction of the second look. The page is as its owner had it: up again, or still
 * off if they had taken it off. False when it was lifted by then.
 */
export async function undoTakedown(tx: Prisma.TransactionClient, id: string, by: string, at: Date): Promise<boolean> {
  const { count } = await tx.pageTakedown.updateMany({
    where: { id, liftedAt: null },
    data: { liftedAt: at, liftedById: by },
  });
  if (count && (await tx.pageTakedown.count({ where: { id, OR: [{ wasUp: true }, { wasUp: null }] } })))
    await tx.makerPage.updateMany({ where: { user: { pageTakedowns: { some: { id } } } }, data: { listed: true } });
  return count > 0;
}

/**
 * Takes back a no to a picture, a banner or a link, in the transaction of the second look. A link shows. A picture's file went
 * with the no, so its row goes out of use and its owner picks the picture again. False when it was no longer refused.
 */
export async function undoRefusal(tx: Prisma.TransactionClient, id: string, by: string, at: Date): Promise<boolean> {
  const no = { id, state: "refused" as const, decidedById: { not: null } };
  const { count: links } = await tx.mediaCheck.updateMany({
    where: { ...no, kind: "link" },
    data: { state: "shown", why: null, decidedAt: at, decidedById: by },
  });
  if (links) return true;
  return (await tx.mediaCheck.updateMany({ where: no, data: { ...retired, decidedAt: null } })).count > 0;
}
