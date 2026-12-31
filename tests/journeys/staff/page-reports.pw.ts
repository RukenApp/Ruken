// Reports: a reported page, and many reports at once (staff spec, sections 7.5 and 7.8). Notices are read from their rows here.
import { expect, type Locator, type Page, type TestInfo } from "@playwright/test";
import { test } from "../people/member-test.ts";
import { PAD, padTo, plugInPad, pressPad } from "../../support/pad.ts";
import { openApp, tabKey } from "../../support/phone.ts";
import { settingsFixture } from "../../support/settings.ts";
import { passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

/** At the top of the page, where the row of buttons isn't over what has scrolled under it. */
async function check(page: Page) {
  await page.evaluate(() => scrollTo(0, 0));
  await checkPage(page);
}
/** The two short sideways phones, which no layout here is. */
async function checkShort(page: Page, card: Locator) {
  const size = page.viewportSize()!;
  for (const short of [
    { width: 844, height: 320 },
    { width: 667, height: 330 },
  ]) {
    await page.setViewportSize(short);
    await expect(card.getByRole("button", { name: "Take it down", exact: true })).toBeInViewport({ ratio: 1 });
    // Turned from upright, a phone fades the card in again.
    await pageHasSettled(page, "dialog[open]");
    await checkPage(page);
  }
  await page.setViewportSize(size);
}
const isFocused = (target: Locator) => target.evaluate(el => el === document.activeElement);

/** A page and the person who reported it. Their ids are the database's own: the record refuses one that looks like a phone number. */
async function reported(db: Awaited<ReturnType<typeof settingsFixture>>["db"], reason: "copied" | "scam" = "copied") {
  const tag = crypto.randomUUID().slice(0, 8),
    handle = "moss-" + tag,
    name = "Moss " + tag;
  const person = (who: string) =>
    db.user.create({ data: { name: who + " " + tag, email: who.toLowerCase() + "-" + tag + "@test.ruken.invalid" } });
  const reporter = await person("Reporter"),
    { id } = await person("Moss");
  // Reported long ago, as other journeys share the queue, and the longest wait comes first among as many reports.
  const at = new Date("2001-02-03T04:05:06Z");
  await db.makerPage.create({
    data: {
      userId: id,
      name,
      handle,
      oneLine: "Hi, I'm Moss.",
      listed: true,
      links: { create: { kind: "link", title: "Free gems", url: "https://free-gems.example/" + tag, position: 0 } },
    },
  });
  await db.pageReport.create({
    data: { userId: reporter.id, pageUserId: id, reason, note: "Please check " + tag, madeAt: at, changedAt: at },
  });
  const told = (userId: string) =>
    db.moderationNotice.findMany({ where: { userId }, select: { kind: true, reason: true } });
  return {
    id,
    name,
    handle,
    path: "/@" + handle,
    note: "Please check " + tag,
    secrets: [reporter.id, reporter.name!, reporter.email],
    heard: () => told(reporter.id),
    told: () => told(id),
    change: () => db.makerPage.update({ where: { userId: id }, data: { oneLine: "Something new." } }),
    lines: () =>
      db.staffRecord.findMany({
        where: { subjectId: id },
        orderBy: { at: "asc" },
        select: { action: true, actorId: true },
      }),
    async finish() {
      const both = { in: [id, reporter.id] };
      await db.moderationNotice.deleteMany({ where: { userId: both } });
      await db.pageTakedown.deleteMany({ where: { pageUserId: id } });
      await db.pageReport.deleteMany({ where: { pageUserId: id } });
      await db.makerPage.deleteMany({ where: { userId: id } });
      await db.user.deleteMany({ where: { id: both } });
    },
  };
}
type Reported = Awaited<ReturnType<typeof reported>>;

async function staff(page: Page, info: TestInfo, area: string) {
  const account = await settingsFixture(page, info, area),
    { db, id, sessionId } = account;
  await db.staffAssignment.create({ data: { userId: id, role: "moderator" } });
  await passStaffDoor(db, page.context(), id, { id: sessionId });
  const room = page.locator('[data-staff-room="reports"]');
  return {
    ...account,
    room,
    row: ({ handle }: Reported) => room.locator(`[data-report-row="page/${handle}"]`),
    said: (text: string) => expect(page.getByText(text, { exact: true })).toBeVisible(),
    async open(path = "/staff/reports") {
      await openApp(page, path);
      await waitForState(room, path === "/staff/reports" ? "ready" : "rest");
    },
    async finish() {
      await takeOffStaff(db, id);
      await account.finish();
    },
  };
}

test("a reported page is taken down and the reporter hears", async ({ page, browser }, info) => {
  const { db, id, row, open, room, finish } = await staff(page, info, "886"),
    moss = await reported(db);
  const visitor = await browser.newContext({
    ...info.project.use,
    extraHTTPHeaders: { "cf-connecting-ip": "192.0.2.62" },
  });
  try {
    // All but the address asked for, and the number each answer is traced by.
    const see = async (path: string) => {
      const answer = await visitor.request.get(path),
        { "cache-control": kept, "content-type": type } = answer.headers();
      return {
        status: answer.status(),
        kept,
        type,
        html: (await answer.text())
          .replaceAll(path.slice(2), "")
          .replace(/<meta name="(sentry-trace|baggage)"[^>]*>/g, "")
          // New for each answer, whatever the page.
          .replace(/ nonce="[^"]+"/g, ""),
      };
    };
    expect((await see(moss.path)).status).toBe(200);
    await open();
    await row(moss)
      .getByRole("button", { name: new RegExp(moss.name) })
      .click();
    await expect(page).toHaveURL("/staff/reports/page/" + moss.handle);
    await waitForState(room, "rest");
    for (const text of [moss.name, "Hi, I'm Moss.", "Reported by 1 person", moss.note])
      await expect(room).toContainText(text);
    // The address is there to read, never to follow.
    await expect(room.getByText("https://free-gems.example/")).toBeVisible();
    await expect(room.locator('a[href*="free-gems"]')).toHaveCount(0);
    await expect(room.getByRole("link", { name: "Open their account" })).toHaveAttribute(
      "href",
      "/staff/accounts/" + moss.id,
    );
    for (const secret of moss.secrets) expect(await page.content()).not.toContain(secret);
    await check(page);
    await page.getByRole("button", { name: "Take it down", exact: true }).click();
    const card = page.getByRole("dialog", { name: "Take this page down?" }),
      go = card.getByRole("button", { name: "Take it down", exact: true });
    await expect(card).toContainText("Its owner sees your reason. Everyone who reported it hears that it's down.");
    await expect(card).not.toContainText("look again");
    await expect(go).toBeDisabled();
    // From a tablet up the card fades in, and its words have their full contrast only once it has.
    await pageHasSettled(page, "dialog[open]");
    await checkPage(page);
    await checkShort(page, card);
    await card.getByRole("radio", { name: "It's pretending to be someone else" }).click();
    await card.getByRole("textbox").fill("Same logo. sam@example.test told us.");
    await go.click();
    await waitForState(room, "done");
    await expect(room.getByRole("status")).toBeFocused();
    await expect(room.getByRole("status")).toHaveText("Taken down. We told its owner and the people who reported it.");
    await check(page);
    expect(await moss.lines()).toEqual([{ action: "report.page.take_down", actorId: id }]);
    expect(await moss.heard()).toEqual([{ kind: "page_report_taken_down", reason: null }]);
    expect(await moss.told()).toEqual([{ kind: "page_taken_down", reason: "copied" }]);
    // A visitor can't tell it from a page that never was.
    expect(await see(moss.path)).toEqual(await see("/@" + moss.handle.replace("moss", "miss")));
    await open();
    await expect(row(moss)).toHaveCount(0);
  } finally {
    await visitor.close();
    await moss.finish();
    await finish();
  }
});

test("a page left up tells the reporter", async ({ page }, info) => {
  const { db, id, open, room, finish } = await staff(page, info, "887"),
    moss = await reported(db);
  try {
    const path = "/staff/reports/page/" + moss.handle;
    await open(path);
    // Back and Language stand over the ends of the page's two columns.
    if (page.viewportSize()!.width >= 1100) {
      const [back, first, side, language] = await Promise.all(
        [
          page.getByRole("button", { name: "Back", exact: true }),
          room.getByRole("heading", { level: 1 }),
          room.locator("aside"),
          room.getByRole("button", { name: "Language" }),
        ].map(async one => (await one.boundingBox())!),
      );
      expect(Math.abs(back!.x - first!.x)).toBeLessThan(2);
      expect(Math.abs(language!.x + language!.width - side!.x - side!.width)).toBeLessThan(2);
    }
    // Changed since it was opened, it isn't decided on what they read then.
    await moss.change();
    const card = page.getByRole("dialog", { name: "Leave this page up?" });
    const leave = async () => {
      await page.getByRole("button", { name: "Leave it up", exact: true }).click();
      await card.getByRole("button", { name: "Leave it up", exact: true }).click();
    };
    await leave();
    await waitForState(room, "changed");
    await expect(room.getByRole("status")).toBeFocused();
    expect(await moss.lines()).toEqual([]);
    await page.getByRole("button", { name: "Open it again" }).click();
    await expect(room).toContainText("Something new.");
    await waitForState(room, "rest");
    await page.route("**/api/staff/reports/page/*", route => route.abort(), { times: 1 });
    await leave();
    await expect(card.getByRole("alert")).toBeVisible();
    await pageHasSettled(page, "dialog[open]");
    await checkPage(page);
    await card.getByRole("button", { name: "Leave it up", exact: true }).click();
    await waitForState(room, "done");
    await expect(room.getByRole("status")).toHaveText(
      "It doesn't break our rules. We told the people who reported it.",
    );
    expect(await moss.lines()).toEqual([{ action: "report.page.leave_up", actorId: id }]);
    expect(await moss.heard()).toEqual([{ kind: "page_report_left_up", reason: null }]);
    expect(await moss.told()).toEqual([]);
    expect((await page.request.get(moss.path)).status()).toBe(200);
  } finally {
    await moss.finish();
    await finish();
  }
});

test("many reports are decided at once", async ({ page }, info) => {
  const { db, id, row, open, room, said, finish } = await staff(page, info, "888");
  const all = [await reported(db), await reported(db, "scam"), await reported(db)];
  try {
    await plugInPad(page);
    await open();
    const pick = (i: number) => row(all[i]!).getByRole("button", { name: "Pick", exact: true });
    const keys = async (target: Locator) => {
      for (let i = 0; i < 160 && !(await isFocused(target)); i++) await page.keyboard.press(tabKey(page));
      await expect(target).toBeFocused();
    };
    await keys(pick(0));
    await page.keyboard.press("Space");
    for (const i of [1, 2]) {
      await padTo(page, pick(i));
      await pressPad(page, PAD.a);
    }
    for (const i of [0, 1, 2]) await expect(pick(i)).toHaveAttribute("aria-pressed", "true");
    await check(page);

    // Taken first, they are under Yours, for this person and nobody else.
    await room.getByRole("button", { name: /^I'll look at (this|these)$/ }).click();
    await said("3 are yours.");
    await room.getByRole("radio", { name: "Yours" }).click();
    await expect(room.locator("[data-report-row]")).toHaveCount(3);
    await expect(row(all[0]!)).toContainText("It's yours.");
    await check(page);

    // One of them changes, and that loses no other's answer.
    for (const i of [0, 1, 2]) await pick(i).click();
    await all[1]!.change();
    const down = room.getByRole("button", { name: "Take them all down" }),
      why = page.getByRole("dialog", { name: "Why take it down?" });
    await keys(down);
    await page.keyboard.press("Enter");
    for (const line of ["A page's owner sees your reason.", "Each one gets its own line in the record."])
      await expect(why).toContainText(line);
    await pressPad(page, PAD.b);
    await expect(why).toHaveCount(0);
    await expect(down).toBeFocused();
    await pressPad(page, PAD.a);
    await pageHasSettled(page, "dialog[open]");
    await checkPage(page);
    await why.getByRole("radio", { name: "It's pretending to be someone else" }).click();
    await why.getByRole("button", { name: "Take them all down" }).click();
    await said("2 taken down. 1 didn't go through. It's still in the list.");
    for (const i of [0, 2]) {
      await expect(row(all[i]!)).toHaveCount(0);
      expect(await all[i]!.lines()).toEqual([
        { action: "report.take", actorId: id },
        { action: "report.page.take_down", actorId: id },
      ]);
      expect(await all[i]!.told()).toEqual([{ kind: "page_taken_down", reason: "copied" }]);
      expect(await all[i]!.heard()).toEqual([{ kind: "page_report_taken_down", reason: null }]);
    }
    await expect(row(all[1]!).getByRole("alert")).toHaveText("This one changed. Open it to see what's new.");
    expect(await all[1]!.lines()).toEqual([{ action: "report.take", actorId: id }]);
    expect(await all[1]!.told()).toEqual([]);
    expect(await room.evaluate(el => el.contains(document.activeElement))).toBe(true);
  } finally {
    for (const one of all) await one.finish();
    await finish();
  }
});
