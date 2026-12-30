import { MEMBERS } from "../../../../scripts/seed-preview.ts";
import { reportedPage } from "../../../../src/features/profiles/profiles.ts";
import type { Drive, Whose } from "./drive.ts";

type Db = Parameters<Drive["make"]>[0];
let made = 0;
/** A page with two reports. Its owner is somebody new, or the person named, whose own page it then is. */
async function page(db: Db, { writer, reporter = MEMBERS[0].id }: Whose) {
  const handle = "pressed-page-" + ++made,
    at = new Date();
  const pageUserId = writer ?? (await db.user.create({ data: { name: "Fern", email: handle + "@example.test" } })).id;
  // A person has one page, so a second press on their own finds it, up again and with a new address.
  await db.pageTakedown.deleteMany({ where: { pageUserId } });
  await db.makerPage.upsert({
    where: { userId: pageUserId },
    create: { userId: pageUserId, handle, name: "Fern" },
    update: { handle, listed: true },
  });
  await db.pageReport.createMany({
    data: [reporter, MEMBERS[1].id].map(userId => ({
      userId,
      pageUserId,
      reason: "copied" as const,
      madeAt: at,
      changedAt: at,
    })),
    skipDuplicates: true,
  });
  return { handle, subject: { kind: "page", id: pageUserId } };
}

const onPage = (down: boolean): Drive => ({
  press: "POST /api/staff/reports/page/[handle]",
  action: down ? "report.page.take_down" : "report.page.leave_up",
  own: ["writer", "reporter"],
  make: async (db, whose) => {
    const { handle, subject } = await page(db, whose),
      { version } = (await reportedPage(handle, db))!;
    const order = down
      ? { do: "take-down", reason: "copied", why: " Same logo. Ask sam@example.test " }
      : { do: "leave-up" };
    return {
      params: { handle },
      body: { ...order, version },
      stale: { ...order, version: "old" },
      subject,
      detail: { reports: 2, ...(down && { reason: "copied" }) },
      ...(down && { why: "Same logo. Ask •••" }),
    };
  },
});

/** Taking a report is a press whose line is all it writes. */
const taken: Drive = {
  press: "POST /api/staff/reports",
  action: "report.take",
  own: ["writer", "reporter"],
  again: true,
  alone: true,
  make: async (db, whose) => {
    const { handle: id, subject } = await page(db, whose);
    return { params: {}, body: { kind: "page", id }, subject };
  },
};

/** Unit E's presses. */
export const drives: Drive[] = [onPage(false), onPage(true), taken];
