import { createHmac } from "node:crypto";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { secret } from "../../support/accounts.ts";
import { PAD, padReachesEverything, plugInPad, pressPad, walkTo } from "../../support/pad.ts";
import { openApp, pageRoot, presetConsent } from "../../support/phone.ts";
import { settingsFixture } from "../../support/settings.ts";
import { cardGivesFocusBack, passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { words as settingsWords } from "../../../src/lib/words/settings/en.ts";
import { checkPage } from "../inbox/check-page.ts";

const call = (page: Page) => page.locator("[data-account-call]");
const strikes = (page: Page) => page.locator(".tile", { hasText: "Strikes and suspensions" });
const day = (at: Date) => new Intl.DateTimeFormat("en", { timeZone: "America/Chicago", dateStyle: "long" }).format(at);
const DAY = 86400_000;

/** Someone on staff, and a signed-in member with a page of their own to decide about. */
async function decider(page: Page, info: TestInfo, area: string, job: "lead" | "checker") {
  const staff = await settingsFixture(page, info, area),
    { db, id } = staff;
  await passStaffDoor(db, page.context(), id, { id: staff.sessionId }, job);
  const member = "b" + crypto.randomUUID().replaceAll("-", "").slice(0, 23),
    token = crypto.randomUUID();
  await db.user.create({
    data: {
      id: member,
      name: "Robin",
      email: member + "@test.ruken.invalid",
      adultOn: new Date("2020-01-01"),
      sessions: { create: { token, expiresAt: new Date(Date.now() + 3600_000) } },
    },
  });
  return {
    db,
    id,
    member,
    /** The member's own browser. */
    async theirs() {
      const context = await page
        .context()
        .browser()!
        .newContext({ baseURL: info.project.use.baseURL, viewport: page.viewportSize() });
      await context.addCookies([
        {
          name: "rk_session",
          url: info.project.use.baseURL!,
          value: encodeURIComponent(token + "." + createHmac("sha256", secret).update(token).digest("base64")),
        },
      ]);
      return context.newPage();
    },
    async finish() {
      await forget(db, member);
      await db.user.deleteMany({ where: { id: member } });
      await takeOffStaff(db, id);
      await staff.finish();
    },
  };
}

/** A hold and a strike hold on to their account, so they go before it does. */
async function forget(db: Awaited<ReturnType<typeof settingsFixture>>["db"], userId: string) {
  await db.moderationNotice.deleteMany({ where: { userId } });
  await db.inboxState.deleteMany({ where: { userId } });
  await db.accountHold.deleteMany({ where: { userId } });
  await db.accountStrike.deleteMany({ where: { userId } });
}

test("a second strike pauses the account", async ({ page }, info) => {
  const { db, member, theirs, finish } = await decider(page, info, "215", "checker");
  const card = page.getByRole("dialog", { name: "Give Robin a strike?" }),
    give = card.getByRole("button", { name: "Give a strike" });
  try {
    await plugInPad(page);
    await openApp(page, "/staff/accounts/" + member);
    await expect(strikes(page)).toContainText("No strikes");
    await pageHasSettled(page);
    await padReachesEverything(page);
    await cardGivesFocusBack(page, "Give a strike");

    // Keys alone, and it asks for a reason first.
    await page.keyboard.press("Enter");
    await waitForState(call(page), "asking");
    await pageHasSettled(page, "dialog[open]");
    await expect(card.locator("[aria-current=step]")).toContainText("Warning");
    await checkPage(page);
    await give.focus();
    await page.keyboard.press("Enter");
    await expect(card.getByRole("alert")).toHaveText("Pick a reason first.");
    await expect(card.getByRole("radio", { name: "Mean or hateful" })).toBeInViewport();
    // Harming a child, fraud and threats close an account, which one person can't do.
    await expect(card.getByRole("radio", { name: "Harming a child" })).toHaveCount(0);
    await card.getByRole("radio", { name: "Mean or hateful" }).focus();
    await page.keyboard.press("Space");
    await expect(card.getByRole("alert")).toHaveCount(0);
    // The strike arrives and its answer is lost: pressing again is still one strike.
    await page.route(
      "**/standing",
      async route => {
        await route.fetch();
        await route.abort();
      },
      { times: 1 },
    );
    await give.focus();
    await page.keyboard.press("Enter");
    await waitForState(call(page), "failed");
    await page.keyboard.press("Enter");
    await waitForState(call(page), "done");
    await expect(page.getByText("They got a warning. We told them why.")).toBeVisible();
    await expect(call(page).getByRole("button", { name: "Give a strike" })).toBeFocused();
    await expect(strikes(page)).toContainText("1 strike");
    expect(await db.accountStrike.count({ where: { userId: member } })).toBe(1);
    expect(await db.accountHold.count({ where: { userId: member } })).toBe(0);
    expect(await db.staffRecord.count({ where: { subjectId: member, action: "account.strike" } })).toBe(1);
    const them = await theirs();
    await them.goto("/inbox");
    await expect(them.getByText("You got a warning")).toBeVisible();
    await expect(them.getByText("Why: being mean or hateful.")).toBeVisible();

    // The pad alone, and the second one pauses the account.
    await pressPad(page, PAD.a);
    await waitForState(call(page), "asking");
    await pageHasSettled(page, "dialog[open]");
    await expect(card.locator("[aria-current=step]")).toContainText("7 days off");
    await walkTo(page, card.getByRole("radio", { name: "Going after someone" }));
    await pressPad(page, PAD.a);
    await walkTo(page, give);
    await pressPad(page, PAD.a);
    await waitForState(call(page), "done");
    const { until } = await db.accountHold.findFirstOrThrow({ where: { userId: member } });
    await expect(strikes(page)).toContainText("2 strikes");
    await expect(strikes(page)).toContainText("Suspended until " + day(until!));
    // Suspend went, since they are suspended now. Lifting is for a Lead or the owner.
    await expect(call(page).getByRole("button", { name: "Suspend" })).toHaveCount(0);
    await expect(call(page)).toContainText("Only a Lead or the owner can lift a suspension.");
    await expect(call(page).getByRole("button", { name: "Give a strike" })).toBeFocused();
    await page.evaluate(() => scrollTo(0, 0));
    await checkPage(page);

    await them.goto("/feed");
    await expect(them).toHaveURL("/held");
    await expect(them.locator("[data-held]")).toContainText(`Until ${day(until!)}.`);
    await expect(them.locator("[data-held]")).toContainText("Going after someone");
    await them.context().close();
  } finally {
    await finish();
  }
});

test("a paused member sees only the paused page", async ({ page }, info) => {
  const { db, id, sessionId, finish } = await settingsFixture(page, info, "204");
  const held = page.locator("[data-held]"),
    until = new Date(Date.now() + 7 * DAY);
  try {
    await db.accountHold.create({
      data: {
        id: crypto.randomUUID(),
        userId: id,
        kind: "days",
        reason: "copied",
        fromAt: new Date(),
        until,
        madeById: id,
      },
    });
    await plugInPad(page);
    await presetConsent(page);
    for (const path of ["/feed", "/me", "/settings", "/inbox", "/make", "/staff", "/g/test-orbit-hop"]) {
      await page.goto(path);
      await expect(page).toHaveURL("/held");
    }
    await waitForState(held, "ready");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your account is paused");
    await expect(held).toContainText(`Until ${day(until)}.`);
    await expect(held).toContainText("Copying someone else's work");
    await pageHasSettled(page);
    await checkPage(page);
    await padReachesEverything(page);
    // What the pages ask for behind the scenes is shut too.
    expect((await page.request.get("/api/inbox")).status()).toBe(401);

    // Get help opens, and leaving it lands back here.
    await walkTo(page, page.getByRole("button", { name: "Get help" }));
    await pressPad(page, PAD.a);
    await expect(page).toHaveURL("/help");
    // So do the legal pages.
    for (const address of ["/help", "/terms", "/privacy", "/cookies", "/legal/maker-agreement"]) {
      await page.goto(address);
      await expect(page).toHaveURL(address);
    }
    await page.goto("/feed");
    await expect(page).toHaveURL("/held");

    // It ends by itself, and they are still signed in.
    await db.accountHold.updateMany({ where: { userId: id }, data: { until: new Date(Date.now() - 1000) } });
    await page.goto("/held");
    await expect(page).toHaveURL("/feed");
    expect(await db.session.count({ where: { id: sessionId } })).toBe(1);

    // Signing out works while paused, and then the feed opens. The open feed would go to the paused page by itself.
    await page.goto("about:blank");
    await db.accountHold.updateMany({ where: { userId: id }, data: { until } });
    await page.goto("/feed");
    await expect(page).toHaveURL("/held");
    await waitForState(pageRoot(page), "ready");
    await page.getByRole("button", { name: "Sign out" }).focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL("/feed");
    expect(await db.session.count({ where: { id: sessionId } })).toBe(0);
  } finally {
    await forget(db, id);
    await finish();
  }
});

test("a paused member deletes their account, and keeping it leaves the pause as it was", async ({ page }, info) => {
  const { db, id, sessionId, finish } = await settingsFixture(page, info, "206"),
    w = settingsWords;
  const card = page.getByRole("dialog", { name: w.question }),
    ask = page.locator("[data-held]").getByRole("button", { name: w.delete });
  const status = async () => (await db.user.findUniqueOrThrow({ where: { id } })).status;
  try {
    await db.accountHold.create({
      data: {
        id: crypto.randomUUID(),
        userId: id,
        kind: "days",
        reason: "copied",
        fromAt: new Date(),
        until: new Date(Date.now() + 7 * DAY),
        madeById: id,
      },
    });
    await presetConsent(page);
    await page.goto("/held");
    await waitForState(pageRoot(page), "ready");
    // It asks first, and leaving the question sends nothing.
    await ask.focus();
    await page.keyboard.press("Enter");
    await pageHasSettled(page, "dialog[open]");
    await expect(card).toContainText("Your account goes away on");
    await checkPage(page);
    await card.getByRole("button", { name: w.keep }).click();
    await expect(card).toHaveCount(0);
    await expect(ask).toBeFocused();
    expect(await status()).toBe("active");

    await ask.click();
    await card.getByRole("button", { name: w.delete }).click();
    await expect(page).toHaveURL("/settings");
    const settings = page.locator('[data-settings="settings"]');
    await waitForState(settings, "deleting");
    await expect(settings).toContainText("Your account goes away on");
    expect([await status(), await db.session.count({ where: { id: sessionId } })]).toEqual(["pending_deletion", 1]);

    await page.getByRole("button", { name: w.keep }).click();
    await expect(page).toHaveURL("/held");
    await expect(page.locator("[data-held]")).toContainText("Copying someone else's work");
    expect([await status(), await db.accountHold.count({ where: { userId: id, liftedAt: null } })]).toEqual([
      "active",
      1,
    ]);
  } finally {
    await forget(db, id);
    await finish();
  }
});

test("a page open since before the pause goes to the paused page when it is saved", async ({ page }, info) => {
  const { db, id, finish } = await settingsFixture(page, info, "207"),
    editor = page.locator("[data-editor]");
  const pause = () =>
    db.accountHold.create({
      data: {
        id: crypto.randomUUID(),
        userId: id,
        kind: "days",
        reason: "copied",
        fromAt: new Date(),
        until: new Date(Date.now() + 7 * DAY),
        madeById: id,
      },
    });
  try {
    await db.makerPage.upsert({
      where: { userId: id },
      update: {},
      create: { userId: id, name: "Fern", handle: "fern-" + id.slice(0, 8) },
    });
    await openApp(page, "/make/page/about");
    await waitForState(editor, "rest");
    await editor.getByRole("textbox").fill("Not while paused.");
    await pause();
    await editor.getByRole("button", { name: "Save" }).click();
    await expect(page).toHaveURL("/held");
    // Its styles come too, from a page two addresses deeper.
    await expect(page.locator("[data-held] section")).toHaveCSS("display", "grid");
    expect(await db.makerPage.count({ where: { userId: id, oneLine: "Not while paused." } })).toBe(0);

    // A banner is sent another way, and ends up at the same place.
    await db.accountHold.deleteMany({ where: { userId: id } });
    await openApp(page, "/make/page/banner");
    await waitForState(editor, "rest");
    await editor.locator('input[type="file"]').setInputFiles("tests/support/sample-game/0.jpg");
    await expect(editor.locator(".crop")).toBeVisible();
    await pause();
    await editor.getByRole("button", { name: "Use this" }).click();
    await expect(page).toHaveURL("/held");
  } finally {
    await forget(db, id);
    await finish();
  }
});

test("a card left open shows what someone else did, and the next press is about that", async ({ page }, info) => {
  const { db, id, member, finish } = await decider(page, info, "205", "lead");
  const strike = page.getByRole("dialog", { name: "Give Robin a strike?" }),
    give = strike.getByRole("button", { name: "Give a strike" });
  const changed = "Someone changed this while you had it open.";
  try {
    await openApp(page, "/staff/accounts/" + member);
    await call(page).getByRole("button", { name: "Give a strike" }).click();
    await expect(strike.locator("[aria-current=step]")).toContainText("Warning");
    await strike.getByRole("radio", { name: "Mean or hateful" }).click();
    await db.accountStrike.create({
      data: {
        id: crypto.randomUUID(),
        userId: member,
        reason: "scam",
        givenAt: new Date(),
        fadesAt: new Date(Date.now() + 365 * DAY),
        givenById: id,
      },
    });
    await give.click();
    await expect(strike.getByRole("alert")).toContainText(changed);
    await expect(strike.locator("[aria-current=step]")).toContainText("7 days off");
    expect(await db.accountHold.count({ where: { userId: member } })).toBe(0);
    await give.click();
    await waitForState(call(page), "done");
    await expect(strikes(page)).toContainText("2 strikes");

    // A second suspension arrives while the card asks about one.
    await call(page).getByRole("button", { name: "Lift it" }).click();
    const one = page.getByRole("dialog", { name: "Lift this suspension?" }),
      both = page.getByRole("dialog", { name: "Lift 2 suspensions?" });
    await one.getByRole("textbox").fill("A mix-up.");
    await db.accountHold.create({
      data: {
        id: crypto.randomUUID(),
        userId: member,
        kind: "days",
        reason: "copied",
        fromAt: new Date(),
        until: new Date(Date.now() + 30 * DAY),
        madeById: id,
      },
    });
    await one.getByRole("button", { name: "Lift it" }).click();
    await expect(both.getByRole("alert")).toContainText(changed);
    await expect(both).toContainText("Copied from someone else");
    await pageHasSettled(page, "dialog[open]");
    await checkPage(page);
    expect(await db.accountHold.count({ where: { userId: member, liftedAt: { not: null } } })).toBe(0);
    await both.getByRole("button", { name: "Lift them all" }).click();
    await waitForState(call(page), "done");
    expect(await db.accountHold.count({ where: { userId: member, liftedAt: null } })).toBe(0);
  } finally {
    await finish();
  }
});

test("a press holds while the line about the last one arrives", async ({ page }, info) => {
  const { member, finish } = await decider(page, info, "868", "lead");
  const suspending = page.getByRole("dialog", { name: "Suspend Robin?" }),
    lift = call(page).getByRole("button", { name: "Lift it" });
  // Its tile, because a button shrinks a little while it is held.
  const inPage = () => call(page).evaluate(tile => Math.round(tile.getBoundingClientRect().top + scrollY));
  let arrive = () => {};
  const pressed = new Promise<void>(done => {
    arrive = done;
  });
  try {
    await page.route("**/happened", async route => {
      await pressed;
      await route.continue();
    });
    await openApp(page, "/staff/accounts/" + member);
    await call(page).getByRole("button", { name: "Suspend" }).click();
    await suspending.getByRole("radio", { name: "Mean or hateful" }).click();
    await suspending.getByRole("button", { name: "Suspend" }).click();
    await waitForState(call(page), "done");
    await lift.scrollIntoViewIfNeeded();
    const before = await inPage(),
      at = (await lift.boundingBox())!;
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
    await page.mouse.down();
    arrive();
    await expect(page.locator(".tile", { hasText: "What happened" })).toContainText("suspended Robin");
    // Some browsers scroll a moved button back, a moment too late for a finger that is just coming up.
    expect(await inPage()).toBe(before);
    await page.mouse.up();
    await expect(page.getByRole("dialog", { name: "Lift this suspension?" })).toBeVisible();
  } finally {
    arrive();
    await finish();
  }
});

test("a hold is lifted", async ({ page }, info) => {
  const { db, member, theirs, finish } = await decider(page, info, "860", "lead");
  try {
    await plugInPad(page);
    await openApp(page, "/staff/accounts/" + member);
    await pageHasSettled(page);
    // The pad suspends for 30 days.
    await walkTo(page, call(page).getByRole("button", { name: "Suspend" }));
    await pressPad(page, PAD.a);
    const suspending = page.getByRole("dialog", { name: "Suspend Robin?" });
    await pageHasSettled(page, "dialog[open]");
    await checkPage(page);
    await expect(suspending.getByRole("radio", { name: "7 days" })).toBeChecked();
    await walkTo(page, suspending.getByRole("radio", { name: "30 days" }));
    await pressPad(page, PAD.a);
    await walkTo(page, suspending.getByRole("radio", { name: "Threats" }));
    await pressPad(page, PAD.a);
    await walkTo(page, suspending.getByRole("button", { name: "Suspend" }));
    await pressPad(page, PAD.a);
    await waitForState(call(page), "done");
    const hold = await db.accountHold.findFirstOrThrow({ where: { userId: member } });
    expect(hold.until!.getTime() - hold.fromAt.getTime()).toBe(30 * DAY);
    // Suspend went as it was pressed, so the focus is on the first button left.
    await expect(call(page).getByRole("button", { name: "Lift it" })).toBeFocused();
    const them = await theirs();
    await them.goto("/feed");
    await expect(them).toHaveURL("/held");

    // Keys lift it, and it asks for a why first.
    await cardGivesFocusBack(page, "Lift it");
    await page.keyboard.press("Enter");
    const lifting = page.getByRole("dialog", { name: "Lift this suspension?" }),
      lift = lifting.getByRole("button", { name: "Lift it" });
    await pageHasSettled(page, "dialog[open]");
    await checkPage(page);
    await lift.focus();
    await page.keyboard.press("Enter");
    await expect(lifting.getByRole("alert")).toBeVisible();
    // The pad alone from here, with Ruken's own keyboard.
    const why = lifting.getByRole("textbox"),
      keys = page.getByRole("group", { name: "Keyboard" });
    await walkTo(page, why);
    await pressPad(page, PAD.a);
    await expect(keys.getByRole("button", { name: "e", exact: true })).toBeFocused();
    await pressPad(page, PAD.left);
    await pressPad(page, PAD.a);
    await pressPad(page, PAD.right);
    await pressPad(page, PAD.a);
    await expect(why).toHaveValue("we");
    await expect(why).toBeInViewport({ ratio: 1 });
    await pressPad(page, PAD.menu);
    await expect(keys).toHaveCount(0);
    await expect(lift).toBeFocused();
    await pressPad(page, PAD.a);
    await waitForState(call(page), "done");
    await expect(page.getByText("Lifted. We told them.")).toBeVisible();
    await expect(call(page).getByRole("button", { name: "Give a strike" })).toBeFocused();
    await expect(call(page).getByRole("button", { name: "Suspend" })).toBeVisible();
    await expect(strikes(page)).toContainText("Lifted");
    expect(
      await db.staffRecord.findMany({ where: { subjectId: member, action: "account.lift" }, select: { why: true } }),
    ).toEqual([{ why: "we" }]);

    // The member never signed in again: the same session opens the feed.
    await them.goto("/feed");
    await expect(them).toHaveURL("/feed");
    await them.context().close();
    await openApp(page, "/staff/accounts/" + member);
    await expect(page.locator(".tile", { hasText: "What happened" })).toContainText("lifted");
  } finally {
    await finish();
  }
});
