// Child safety (staff spec, section 5.5): what could harm a child is locked and kept, and the Owner reports it or says it
// isn't harm. The picture is always the plain one of tests/support/pictures.
import { expect, type Browser, type Locator, type Page, type TestInfo } from "@playwright/test";
import { POST_LOCK_SINCE } from "../../../src/lib/server/post-lock.ts";
import { test } from "../people/member-test.ts";
import { PAD, plugInPad, pressPad } from "../../support/pad.ts";
import { openApp, tabKey } from "../../support/phone.ts";
import { endOwner, passAsOwner } from "../../support/staff.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";
import { maker, staff } from "./held-people.ts";

async function check(page: Page) {
  // A card fades in on some layouts; half faded, its colours aren't the ones people read.
  await page
    .locator("dialog[open]")
    .evaluateAll(cards => Promise.all(cards.flatMap(card => card.getAnimations().map(({ finished }) => finished))));
  await page.evaluate(() => scrollTo(0, 0));
  await checkPage(page);
}
const press = (where: Page | Locator, name: string) => where.getByRole("button", { name, exact: true });
/** Tab until the control has the focus. */
async function reach(page: Page, target: Locator) {
  for (let i = 0; i < 60 && !(await target.evaluate(el => el === document.activeElement)); i++)
    await page.keyboard.press(tabKey(page));
  await expect(target).toBeFocused();
}

/** The Owner, in a browser of their own. */
async function ownerOf(browser: Browser, info: TestInfo, db: Parameters<typeof passAsOwner>[0]) {
  const context = await browser.newContext(info.project.use),
    session = crypto.randomUUID();
  await passAsOwner(db, context, session);
  return {
    page: await context.newPage(),
    async finish() {
      await endOwner(db, session);
      await context.close();
    },
  };
}

test("a picture that could harm a child is locked, reported and kept", async ({ page, browser }, info) => {
  const fern = await maker(browser, info, "216"),
    checker = await staff(page, info, "217"),
    { db } = checker;
  const owner = await ownerOf(browser, info, db),
    visitor = await browser.newContext(info.project.use);
  try {
    const held = await fern.photo("unsure");
    await checker.open();
    await press(checker.card(held), "Lock it: it could harm a child").click();
    const sure = page.getByRole("dialog", { name: "Could it harm a child?" });
    await expect(sure).toContainText("It isn't deleted, and we don't tell the account.");
    await check(page);
    await press(sure, "Yes, lock it").click();
    await checker.said("Locked. It's first in the owner's list. Tell them now.");
    await expect(checker.card(held)).toHaveCount(0);
    expect(await checker.line(held)).toEqual([{ action: "child_safety.lock", actorId: checker.id }]);
    expect(await fern.notices()).toEqual([]);

    // Nobody can open it at its old address or its new one, and nobody but the Owner has the room.
    const { id, lockedKey } = await db.childSafetyCase.findFirstOrThrow({ where: { key: held.key } });
    const room = "/staff/child-safety",
      api = "/api/staff/child-safety/" + id;
    for (const who of [page, fern.page, owner.page, await visitor.newPage()])
      for (const key of [held.key, lockedKey]) expect((await who.request.get("/media/" + key)).status(), key).toBe(404);
    const headers = { origin: info.project.use.baseURL! };
    for (const who of [page, fern.page]) {
      for (const path of [room, room + "/" + id]) expect((await who.request.get(path)).status(), path).toBe(404);
      expect((await who.request.post(api, { headers, data: { do: "show" } })).status()).toBe(404);
    }
    // Their own page says nothing about it.
    await openApp(fern.page, fern.path);
    await expect(fern.page.locator("[data-check]")).toHaveCount(0);

    // It is the first thing the Owner sees.
    await openApp(owner.page, "/staff/desk");
    const first = owner.page.locator('[data-staff-room="desk"]').getByRole("link").first();
    await expect(first).toContainText("Child safety");
    await expect(first).toContainText("to report");
    await check(owner.page);
    await first.click();
    await owner.page.locator(`a[href$="${id}"]`).click();
    const shown = owner.page.locator('[data-staff-room="child_safety"]'),
      picture = shown.getByRole("img", { name: "The locked picture" });
    await waitForState(shown, "ready");
    await expect(shown).toContainText(fern.name);
    await expect(shown).toContainText(fern.id);
    await expect(picture).toHaveCount(0);
    await expect(shown.getByRole("link", { name: "Report it to the national tip line" })).toHaveAttribute(
      "href",
      "https://report.cybertip.org/",
    );
    await expect(shown.getByRole("link", { name: "Or call the national tip line: 1-800-843-5678" })).toHaveAttribute(
      "href",
      "tel:+18008435678",
    );
    await check(owner.page);
    const answered = owner.page.waitForResponse(response => response.url().endsWith(api));
    await press(shown, "Show the picture").click();
    expect((await answered).headers()["cache-control"]).toBe("private, no-store");
    await expect.poll(() => picture.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
    await press(shown, "Hide it").click();
    await expect(picture).toHaveCount(0);

    // The rest by keys alone.
    const number = shown.getByRole("textbox", { name: "The report number they give you" }),
      done = press(shown, "Reported");
    await expect(done).toBeDisabled();
    await number.focus();
    await owner.page.keyboard.type("none");
    await reach(owner.page, done);
    await owner.page.keyboard.press("Enter");
    await expect(shown).toContainText("Type the number as they gave it");
    await number.fill("");
    await owner.page.keyboard.type("123456789");
    await reach(owner.page, done);
    await owner.page.keyboard.press("Enter");
    const right = owner.page.getByRole("dialog", { name: "Is 123456789 right?" });
    await expect(right).toBeVisible();
    await check(owner.page);
    await reach(owner.page, press(right, "Reported"));
    await owner.page.keyboard.press("Enter");
    await waitForState(shown, "reported");
    await expect(shown).toContainText("Reported by you");
    await expect(press(shown, "This isn't harm")).toHaveCount(0);
    await check(owner.page);
    expect((await owner.page.request.post(api, { headers, data: { do: "not-harm", gone: false } })).status()).toBe(409);
    const lines = await db.staffRecord.findMany({ where: { subjectId: id }, select: { action: true } });
    expect(new Set(lines.map(({ action }) => action))).toEqual(
      new Set(["child_safety.open", "child_safety.show", "child_safety.report"]),
    );
    await openApp(owner.page, room + "/" + id);
    await expect(shown).toContainText("Report number 123456789");
  } finally {
    await owner.finish();
    await visitor.close();
    await fern.finish();
    await checker.finish();
  }
});

// Only one of these two can be true at a time. The live Privacy page decides which.
if (POST_LOCK_SINCE === null)
  test("while nobody can lock a post, staff hide one that could harm a child, and nothing more is kept of it", async ({
    page,
    browser,
  }, info) => {
    const fern = await maker(browser, info, "229"),
      checker = await staff(page, info, "230"),
      { db } = checker,
      owner = await ownerOf(browser, info, db),
      stranger = await browser.newContext(info.project.use);
    try {
      const talk = await fern.talk("Meet me after school"),
        path = "/g/test-orbit-hop/talks/" + talk,
        post = checker.room.locator(`[data-flagged-post="${talk}"]`);
      await checker.open();
      await expect(press(post, "Take it down")).toHaveAccessibleDescription(
        "Could it harm a child? Copy its address, take it down, then tell the owner now.",
      );
      await expect(post.locator("code")).toHaveText("/staff/reports/post/talk/" + talk);
      await expect(press(post, "Lock it: it could harm a child")).toHaveCount(0);
      await check(page);
      const { changedAt } = await db.talk.findUniqueOrThrow({ where: { id: talk } }),
        headers = { origin: info.project.use.baseURL! };
      for (const room of ["held", "reports"])
        expect(
          (
            await page.request.post("/api/staff/child-safety", {
              headers,
              data: { room, kind: "talk", id: talk, version: changedAt.toISOString() },
            })
          ).status(),
        ).toBe(404);
      expect((await stranger.request.get(path)).status()).toBe(200);
      await press(post, "Take it down").click();
      const why = page.getByRole("dialog"),
        go = press(why, "Take it down");
      await expect(go).toHaveAccessibleDescription(
        "Could it harm a child? Copy its address, take it down, then tell the owner now.",
      );
      await why.getByRole("radio").last().click();
      await go.click();
      await waitForState(post, "down");
      expect((await stranger.request.get(path)).status()).toBe(404);
      // Its address now opens for the owner alone, and nothing keeps a copy of the page.
      const address = "/staff/reports/post/talk/" + talk;
      expect((await page.request.get(address)).status()).toBe(404);
      expect((await stranger.request.get(address)).status()).toBe(404);
      const read = await owner.page.goto(address);
      expect([read!.status(), read!.headers()["cache-control"]]).toEqual([200, "private, no-store"]);
      await expect(owner.page.getByText("Meet me after school")).toBeVisible();
      await expect(press(owner.page, "Take it down")).toHaveCount(0);
      expect(await db.childSafetyCase.count({ where: { subjectId: talk } })).toBe(0);
      expect(await db.staffRecord.count({ where: { subjectId: talk, action: "child_safety.lock" } })).toBe(0);
    } finally {
      await stranger.close();
      await fern.finish();
      await checker.finish();
      await owner.finish();
    }
  });
else
  test("a post that could harm a child is locked, and the owner reads its words", async ({ page, browser }, info) => {
    const fern = await maker(browser, info, "229"),
      checker = await staff(page, info, "230"),
      { db } = checker,
      owner = await ownerOf(browser, info, db);
    try {
      const talk = await fern.talk("Meet me after school"),
        path = "/g/test-orbit-hop/talks/" + talk,
        post = checker.room.locator(`[data-flagged-post="${talk}"]`);
      expect((await owner.page.request.get(path)).status()).toBe(200);
      await plugInPad(page);
      await checker.open();
      const lock = press(post, "Lock it: it could harm a child"),
        sure = page.getByRole("dialog", { name: "Could it harm a child?" }),
        yes = press(sure, "Yes, lock it");
      await lock.focus();
      await pressPad(page, PAD.a);
      await expect(sure).toContainText("nobody but the owner of Ruken can read it");
      await check(page);
      await pressPad(page, PAD.b);
      await expect(lock).toBeFocused();
      await pressPad(page, PAD.a);
      for (let i = 0; i < 6 && !(await yes.evaluate(el => el === document.activeElement)); i++)
        await pressPad(page, PAD.down);
      await pressPad(page, PAD.a);
      await waitForState(post, "locked");
      await expect(post.getByRole("status")).toHaveText("Locked. It's first in the owner's list. Tell them now.");
      await expect(post.getByRole("status")).toBeFocused();
      await check(page);

      // Nobody else reads it any more, and its writer hears no reason.
      for (const who of [page, owner.page]) expect((await who.request.get(path)).status()).toBe(404);
      expect(await fern.notices()).toEqual([{ kind: "post_hidden", reason: null }]);
      // Nothing else may be waiting by now.
      await openApp(page, "/staff/held");
      await expect(checker.room).toHaveAttribute("data-state", /^(ready|empty)$/);
      await expect(post).toHaveCount(0);

      const { id } = await db.childSafetyCase.findFirstOrThrow({ where: { subjectId: talk } });
      expect(
        await db.staffRecord.findMany({
          where: { subjectId: talk },
          select: { action: true, actorId: true, room: true, detail: true },
        }),
      ).toEqual([{ action: "child_safety.lock", actorId: checker.id, room: "held", detail: { case: id } }]);
      await openApp(owner.page, "/staff/child-safety");
      await owner.page.locator(`a[href$="${id}"]`).click();
      const shown = owner.page.locator('[data-staff-room="child_safety"]');
      await waitForState(shown, "ready");
      await expect(shown).toContainText("This is hidden. Nobody else can see it now.");
      await press(shown, "Show the words").click();
      await expect(shown).toContainText("Meet me after school");
      await expect(shown).toContainText("Send me your password.");
      await check(owner.page);
      await press(shown, "This isn't harm").click();
      await press(owner.page.getByRole("dialog", { name: "Not harm?" }), "Put it back up").click();
      await waitForState(shown, "closed");
      expect((await owner.page.request.get(path)).status()).toBe(200);
    } finally {
      await owner.finish();
      await fern.finish();
      await checker.finish();
    }
  });

test("a picture on someone's page is locked from their account", async ({ page, browser }, info) => {
  const fern = await maker(browser, info, "219"),
    checker = await staff(page, info, "218"),
    { db } = checker;
  const visitor = await browser.newContext(info.project.use),
    headers = { origin: info.project.use.baseURL! };
  try {
    const held = await fern.photo("unsure"),
      stranger = await visitor.newPage(),
      up = stranger.locator(`img[src="/media/${held.key}"]`);
    expect((await page.request.post("/api/staff/held/" + held.id, { headers, data: { do: "show" } })).status()).toBe(
      204,
    );
    await openApp(stranger, fern.path);
    await expect(up).toBeVisible();

    const account = "/staff/accounts/" + fern.id,
      tile = page.locator("[data-put-up]"),
      lock = press(tile, "Lock it: it could harm a child");
    await plugInPad(page);
    await openApp(page, account);
    await expect(tile).toContainText(fern.name);
    await expect(tile.locator("[data-blur=on]")).toHaveCount(1);
    await tile.locator("img").scrollIntoViewIfNeeded();
    await expect
      .poll(() => tile.locator("img").evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth))
      .toBeGreaterThan(0);
    await check(page);
    // To the button by keys, and through the card by the pad.
    await reach(page, lock);
    await pressPad(page, PAD.a);
    const sure = page.getByRole("dialog", { name: "Could it harm a child?" }),
      yes = press(sure, "Yes, lock it");
    await expect(sure).toContainText("It isn't deleted, and we don't tell the account.");
    await check(page);
    await pressPad(page, PAD.b);
    await expect(lock).toBeFocused();
    await pressPad(page, PAD.a);
    for (let i = 0; i < 6 && !(await yes.evaluate(el => el === document.activeElement)); i++)
      await pressPad(page, PAD.down);
    await pressPad(page, PAD.a);
    await expect(tile.locator("[data-locked=photo]")).toContainText(
      "Locked. It's first in the owner's list. Tell them now.",
    );
    await expect(tile.locator("[data-locked=photo]")).toBeFocused();
    await check(page);

    // It is off their page and served to nobody, and the account has nothing left to lock.
    await openApp(stranger, fern.path);
    await expect(up).toHaveCount(0);
    for (const who of [page, fern.page, stranger])
      expect((await who.request.get("/media/" + held.key)).status()).toBe(404);
    await openApp(page, account);
    await expect(page.locator("[data-why-gate]")).toBeVisible();
    await expect(tile).toHaveCount(0);
    const { wasUp } = await db.childSafetyCase.findFirstOrThrow({ where: { key: held.key } });
    const line = await db.staffRecord.findFirstOrThrow({ where: { subjectId: held.id, action: "child_safety.lock" } });
    expect([wasUp, line.room, line.actorId]).toEqual([true, "find", checker.id]);
    // Help opens the same page and is never shown a picture to lock.
    await checker.as("help", "support");
    await openApp(page, account);
    await expect(page.locator("[data-why-gate]")).toBeVisible();
    await expect(tile).toHaveCount(0);
  } finally {
    await visitor.close();
    await fern.finish();
    await checker.finish();
  }
});

test("a picture on a reported page is locked from its report", async ({ page, browser }, info) => {
  const fern = await maker(browser, info, "220"),
    checker = await staff(page, info, "221"),
    { db } = checker;
  const reporter = await db.user.create({ data: { name: "Moss", email: crypto.randomUUID() + "@test.ruken.invalid" } });
  const headers = { origin: info.project.use.baseURL! };
  try {
    const held = await fern.photo("unsure"),
      at = new Date();
    expect((await page.request.post("/api/staff/held/" + held.id, { headers, data: { do: "show" } })).status()).toBe(
      204,
    );
    await db.pageReport.create({
      data: { userId: reporter.id, pageUserId: fern.id, reason: "sexual", madeAt: at, changedAt: at },
    });
    const report = "/staff/reports/page/" + fern.path.slice(2),
      room = page.locator('[data-staff-room="reports"]'),
      tile = page.locator("[data-put-up]");
    await openApp(page, report);
    await waitForState(room, "rest");
    await expect(tile).toContainText("Fern");
    // It opens the account of whose page it is, and never says who reported it.
    await expect(room.getByRole("link", { name: "Open their account" })).toHaveAttribute(
      "href",
      "/staff/accounts/" + fern.id,
    );
    expect(await page.content()).not.toContain(reporter.id);
    await check(page);
    await press(tile, "Lock it: it could harm a child").click();
    const sure = page.getByRole("dialog", { name: "Could it harm a child?" });
    await check(page);
    await press(sure, "Yes, lock it").click();
    await expect(tile.locator("[data-locked=photo]")).toBeFocused();
    await waitForState(room, "changed");
    await check(page);
    for (const who of [page, fern.page]) expect((await who.request.get("/media/" + held.key)).status()).toBe(404);
    const { room: from, actorId } = await db.staffRecord.findFirstOrThrow({
      where: { subjectId: held.id, action: "child_safety.lock" },
    });
    expect([from, actorId]).toEqual(["reports", checker.id]);
    // Opened again, the page has no picture left to lock.
    await press(room, "Open it again").click();
    await waitForState(room, "rest");
    await expect(room.getByRole("heading", { name: "@" + fern.path.slice(2) })).toBeVisible();
    await expect(tile).toHaveCount(0);
  } finally {
    await db.pageReport.deleteMany({ where: { pageUserId: fern.id } });
    await db.user.delete({ where: { id: reporter.id } });
    await fern.finish();
    await checker.finish();
  }
});

/** Locks a picture that is up, calls it a mistake, and lets it show again. One with no check is as they all were before checks. */
async function wrongCall(page: Page, browser: Browser, info: TestInfo, checked: boolean, areas: [string, string]) {
  const fern = await maker(browser, info, areas[0]),
    checker = await staff(page, info, areas[1]),
    { db } = checker;
  const owner = await ownerOf(browser, info, db),
    headers = { origin: info.project.use.baseURL! };
  try {
    // This one was already up.
    const held = await fern.photo("unsure"),
      up = fern.page.locator(`img[src="/media/${held.key}"]`);
    expect((await page.request.post("/api/staff/held/" + held.id, { headers, data: { do: "show" } })).status()).toBe(
      204,
    );
    if (!checked) await db.mediaCheck.delete({ where: { id: held.id } });
    await openApp(fern.page, fern.path);
    await expect(up).toBeVisible();
    const seen = { account: fern.id, kind: "photo", key: held.key, room: "find" };
    expect((await page.request.post("/api/staff/child-safety", { headers, data: seen })).status()).toBe(204);
    await openApp(fern.page, fern.path);
    await expect(up).toHaveCount(0);
    expect((await fern.page.request.get("/media/" + held.key)).status()).toBe(404);
    const { id, subjectId } = await db.childSafetyCase.findFirstOrThrow({ where: { key: held.key } });
    await plugInPad(owner.page);
    await openApp(owner.page, "/staff/child-safety/" + id);
    const shown = owner.page.locator('[data-staff-room="child_safety"]'),
      wrong = press(shown, "This isn't harm");
    await waitForState(shown, "ready");
    await expect(shown.locator("dl div", { hasText: "Was it up before" }).locator("dd")).toHaveText("Yes");
    // Nobody says what a picture is that they haven't seen, and the server refuses it too.
    await expect(wrong).toHaveCount(0);
    const early = await owner.page.request.post("/api/staff/child-safety/" + id, {
      headers,
      data: { do: "not-harm", gone: false },
    });
    expect([early.status(), await early.json()]).toEqual([409, { result: "unseen" }]);
    await press(shown, "Show the picture").click();
    // The card opens and closes by the pad, and gives its button the focus back.
    await wrong.focus();
    await pressPad(owner.page, PAD.a);
    const sure = owner.page.getByRole("dialog", { name: "Not harm?" });
    await expect(sure).toBeVisible();
    await check(owner.page);
    await pressPad(owner.page, PAD.b);
    await expect(wrong).toBeFocused();
    await pressPad(owner.page, PAD.a);
    const yes = press(sure, "This isn't harm");
    for (let i = 0; i < 6 && !(await yes.evaluate(el => el === document.activeElement)); i++)
      await pressPad(owner.page, PAD.down);
    await pressPad(owner.page, PAD.a);
    await waitForState(shown, "closed");
    await expect(shown).toContainText("It's back in Held.");
    // Nothing about the person is cleared for 7 days, and the number of a report still has its box.
    await expect(shown).toContainText("7 days after you said it isn't harm we clear who they are");
    await expect(shown.getByRole("textbox", { name: "The report number they give you" })).toBeVisible();
    const { facts, notHarmAt, clearsAt } = await db.childSafetyCase.findUniqueOrThrow({ where: { id } });
    expect([facts, clearsAt!.getTime() - notHarmAt!.getTime()]).toEqual([
      expect.objectContaining({ name: fern.name }),
      7 * 86400_000,
    ]);
    await check(owner.page);

    // A normal decision follows, and the picture is itself again.
    const back = await db.mediaCheck.findFirstOrThrow({ where: { ownerId: fern.id, kind: "photo", state: "held" } });
    await db.mediaCheck.update({ where: { id: back.id }, data: { at: new Date("2001-02-03T04:05:06Z") } });
    expect([back.key, back.id]).toEqual([held.key, subjectId]);
    await checker.open();
    await checker.card(back).locator("[data-blur=on]").click();
    await press(checker.card(back), "Let it show").click();
    await checker.said("It's showing. We told them.");
    await openApp(fern.page, fern.path);
    await expect(up).toBeVisible();
  } finally {
    await owner.finish();
    await fern.finish();
    await checker.finish();
  }
}
test("a wrong call goes back to Held", ({ page, browser }, info) =>
  wrongCall(page, browser, info, true, ["222", "223"]));
test("a wrong call about a picture with no check goes back to Held", ({ page, browser }, info) =>
  wrongCall(page, browser, info, false, ["224", "225"]));
