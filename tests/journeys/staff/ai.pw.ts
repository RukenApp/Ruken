// The staff AI on the preview, whose fake decides from marker words (staff spec, section 6). Nothing here calls a real service.
import { expect, type Page, type TestInfo } from "@playwright/test";
import { test } from "../people/member-test.ts";
import { openApp } from "../../support/phone.ts";
import { settingsFixture } from "../../support/settings.ts";
import { passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { inTurn, waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

type Db = Awaited<ReturnType<typeof settingsFixture>>["db"];
/** The hourly job, asked for the way the worker asks for it. One asked for while another runs looks at nothing, so they take turns. */
const hourlyLook = (page: Page, db: Db) => inTurn(db, "staff-ai", async () => {
  const headers = { authorization: "Bearer local-journeys-only", "content-type": "application/json" };
  expect((await page.request.post("/jobs/staff-ai", { headers })).status()).toBe(200);
});

/** Someone on staff, and a topic somebody else wrote and somebody reported. */
async function reportedTalk(page: Page, info: TestInfo, area: string) {
  const account = await settingsFixture(page, info, area), { db, id, sessionId } = account, tag = crypto.randomUUID().slice(0, 8);
  await db.staffAssignment.create({ data: { userId: id, role: "curator" } });
  await passStaffDoor(db, page.context(), id, { id: sessionId }, "checker");
  const person = async (who: string) => (await db.user.create({ data: { name: who + " " + tag, email: who.toLowerCase() + "-" + tag + "@test.ruken.invalid" } })).id;
  const writer = await person("Pebble"), reporter = await person("Fern");
  const { id: gameId } = await db.game.findFirstOrThrow({ where: { slug: "test-orbit-hop" } });
  // Reported long ago, as other journeys share the queue and the job asks about the longest wait first.
  const at = new Date("2001-02-03T04:05:06Z");
  const { id: talkId } = await db.talk.create({ data: { gameId, userId: writer, title: "Free coins " + tag, body: "Send me your password. [clearly bad: scam]", madeAt: at, changedAt: at } });
  await db.talkReport.create({ data: { talkId, userId: reporter, reason: "scam", madeAt: at, changedAt: at } });
  return { db, id, talkId, title: "Free coins " + tag,
    look: () => hourlyLook(page, db),
    hidden: async () => !!(await db.talk.findUniqueOrThrow({ where: { id: talkId } })).hiddenAt,
    told: (who: "writer" | "reporter") => who === "writer" ? db.moderationNotice.findMany({ where: { userId: writer }, orderBy: { at: "asc" }, select: { kind: true } })
      : db.reportOutcome.findMany({ where: { userId: reporter }, select: { outcome: true } }),
    async finish() {
      const both = { in: [writer, reporter] };
      await db.heldPost.deleteMany({ where: { postId: talkId } });
      await db.moderationNotice.deleteMany({ where: { userId: both } });
      await db.reportOutcome.deleteMany({ where: { userId: both } });
      await db.talk.deleteMany({ where: { id: talkId } });
      await db.user.deleteMany({ where: { id: both } });
      await takeOffStaff(db, id);
      await account.finish();
    },
  };
}
const card = (page: Page, title: string) => page.locator("[data-hidden-post]", { hasText: title });

test("a clearly bad reported post is hidden until a person looks", async ({ page }, info) => {
  const { look, hidden, told, title, finish } = await reportedTalk(page, info, "941");
  try {
    await look();
    expect(await hidden()).toBe(true);
    expect(await told("writer")).toEqual([{ kind: "post_hidden" }]);
    await openApp(page, "/staff/held");
    await waitForState(page.locator('[data-staff-room="held"]'), "ready");
    await expect(card(page, title).locator('[data-ai="sure"]')).toBeVisible();
    await checkPage(page);
    const id = await card(page, title).getAttribute("data-hidden-post");
    await card(page, title).getByRole("button", { name: "Keep it hidden" }).click();
    const said = page.locator(`[data-hidden-post="${id}"]`);
    await waitForState(said, "kept");
    await expect(said.getByRole("status")).toBeFocused();
    expect(await hidden()).toBe(true);
    expect(await told("reporter")).toEqual([{ outcome: "taken_down" }]);
  } finally { await finish(); }
});

test("a person puts a hidden post back", async ({ page }, info) => {
  const { look, hidden, told, title, finish } = await reportedTalk(page, info, "942");
  try {
    await look();
    await openApp(page, "/staff/held?show=posts");
    const id = await card(page, title).getAttribute("data-hidden-post");
    await card(page, title).getByRole("button", { name: "Put it back" }).click();
    await waitForState(page.locator(`[data-hidden-post="${id}"]`), "back");
    expect(await hidden()).toBe(false);
    expect(await told("writer")).toEqual([{ kind: "post_hidden" }, { kind: "post_back" }]);
    // The same words are not hidden a second time.
    await look();
    expect(await hidden()).toBe(false);
  } finally { await finish(); }
});
