// Ask us to look again (staff spec, sections 4.3 and 7.8): a paused person asks once, and someone else looks.
import { createHmac } from "node:crypto";
import { expect, test } from "@playwright/test";
import { secret } from "../../support/accounts.ts";
import { PAD, padReachesEverything, plugInPad, pressPad, walkTo } from "../../support/pad.ts";
import { openApp } from "../../support/phone.ts";
import { settingsFixture } from "../../support/settings.ts";
import { passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { completeGame, studio } from "../../support/studio.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";
import { MAKER_AGREEMENT_VERSION } from "../../../src/features/games/agreement.ts";

test("a different person looks again", async ({ page }, info) => {
  const staff = await settingsFixture(page, info, "914"),
    { db, id } = staff,
    base = info.project.use.baseURL!;
  const member = "b" + crypto.randomUUID().replaceAll("-", "").slice(0, 23),
    token = crypto.randomUUID(),
    fromAt = new Date();
  const until = new Date(fromAt.getTime() + 7 * 86400_000),
    context = await page.context().browser()!.newContext({ baseURL: base, viewport: page.viewportSize() });
  try {
    await passStaffDoor(db, page.context(), id, { id: staff.sessionId }, "lead");
    await db.user.create({
      data: {
        id: member,
        name: "Robin",
        email: member + "@test.ruken.invalid",
        adultOn: new Date("2020-01-01"),
        sessions: { create: { token, expiresAt: new Date(Date.now() + 3600_000) } },
      },
    });
    await db.accountHold.create({
      data: { userId: member, kind: "days", reason: "scam", fromAt, until, madeById: "seed-staff-one" },
    });
    await context.addCookies([
      {
        name: "rk_session",
        url: base,
        value: encodeURIComponent(token + "." + createHmac("sha256", secret).update(token).digest("base64")),
      },
    ]);

    // The paused page says until when, and the pad alone opens the ask.
    const them = await context.newPage(),
      held = them.locator("[data-held]"),
      ask = held.getByRole("button", { name: "Ask us to look again" });
    await plugInPad(them);
    await openApp(them, "/held");
    await expect(held).toContainText(
      `Until ${new Intl.DateTimeFormat("en", { timeZone: "America/Chicago", dateStyle: "long" }).format(until)}.`,
    );
    await expect(ask).toBeVisible();
    await pageHasSettled(them);
    await checkPage(them);
    await padReachesEverything(them);
    await walkTo(them, ask);
    await pressPad(them, PAD.a);
    const asking = them.getByRole("dialog", { name: "Ask us to look again" }),
      send = asking.getByRole("button", { name: "Send" });
    await waitForState(held, "asking");
    await pageHasSettled(them, "dialog[open]");
    await checkPage(them);
    await expect(send).toBeDisabled();
    await asking.getByRole("textbox").fill("I shared my own shop, not a scam.");
    await send.focus();
    await them.keyboard.press("Enter");
    await waitForState(held, "asked");
    await expect(held.getByRole("status")).toHaveText("We'll look again. We'll tell you soon.");
    await expect(held.getByRole("status")).toBeFocused();
    // Once, however often they open the page or send it.
    await openApp(them, "/held");
    await waitForState(held, "asked");
    await expect(ask).toHaveCount(0);
    const again = await them.request.post("/api/appeals", {
      headers: { origin: base },
      data: { kind: "hold", words: "Please." },
    });
    expect([again.status(), await db.appeal.count({ where: { userId: member } })]).toEqual([409, 1]);

    // A Lead who didn't make the first call finds it from Reports, with keys.
    const { id: appeal } = await db.appeal.findFirstOrThrow({ where: { userId: member } }),
      one = page.locator(`[data-look="${appeal}"]`);
    await openApp(page, "/staff/reports");
    await page.locator("[data-look-again-row]").getByRole("link", { name: "Look again" }).focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL("/staff/reports/look-again");
    await expect(one).toContainText("I shared my own shop, not a scam.");
    await expect(one).toContainText("so your answer is the last one.");
    await pageHasSettled(page);
    await checkPage(page);
    const opener = one.getByRole("button", { name: "Lift the suspension" }),
      card = page.getByRole("dialog", { name: "Change the first call?" });
    await opener.focus();
    await expect(opener).toBeInViewport({ ratio: 1 });
    await page.keyboard.press("Enter");
    await pageHasSettled(page, "dialog[open]");
    await checkPage(page);
    const change = card.getByRole("button", { name: "Lift the suspension" });
    await change.focus();
    await page.keyboard.press("Enter");
    await expect(card.getByRole("alert")).toHaveText("Say why first.");
    await card.getByRole("textbox").fill("The shop is their own.");
    await change.focus();
    await page.keyboard.press("Enter");
    await expect(one).toHaveCount(0);
    await expect(page.getByRole("status")).toHaveText("Changed. We told them.");
    await expect(page.getByRole("status")).toBeFocused();
    expect(
      await db.staffRecord.findMany({
        where: { subjectId: member },
        select: { action: true, actorId: true, why: true, doneAlone: true },
      }),
    ).toEqual([{ action: "appeal.change", actorId: id, why: "The shop is their own.", doneAlone: false }]);

    // Their account is back without signing in again, and their inbox says so.
    await openApp(them, "/inbox");
    await expect(them).toHaveURL("/inbox");
    await expect(them.getByText("We looked again and changed our call")).toBeVisible();
    // The page writes down that they saw it a moment later, and their account can't go before that.
    await expect.poll(() => db.inboxState.count({ where: { userId: member } })).toBe(1);
  } finally {
    await context.close();
    // Each of these holds on to its account, so it goes first.
    for (const rows of [db.appeal, db.accountHold, db.moderationNotice, db.inboxState])
      await (rows as typeof db.appeal).deleteMany({ where: { userId: member } });
    await db.user.deleteMany({ where: { id: member } });
    await takeOffStaff(db, id);
    await staff.finish();
  }
});

test("a maker asks once about a sent-back game", async ({ page }, info) => {
  const fixture = await studio(page, info, "915"),
    { db, id, slug, button } = fixture,
    base = info.project.use.baseURL!;
  const checker = "c" + crypto.randomUUID().replaceAll("-", "").slice(0, 23),
    token = crypto.randomUUID();
  const context = await page.context().browser()!.newContext({ baseURL: base, viewport: page.viewportSize() });
  try {
    const { base: home, pull } = await completeGame(page, fixture, false),
      where = { id: pull.gameId };
    await db.makerAgreement.create({ data: { userId: id, version: MAKER_AGREEMENT_VERSION, acceptedAt: new Date() } });
    // The page before a send is what writes down that the clip is ready.
    await openApp(page, home + "/check");
    await waitForState(page.locator("#check"), "ready");
    await db.gameReview.create({
      data: {
        gameId: pull.gameId,
        pullId: pull.id,
        staffUserId: "seed-staff-one",
        decision: "sent_back",
        decidedAt: new Date("2000-01-07"),
        parts: { create: { part: "about", reason: "something_else", note: "Say how to win." } },
      },
    });
    await db.game.update({ where, data: { state: "sent_back", toFix: ["about"] } });

    await openApp(page, home);
    await waitForState(page.locator("#sentback"), "to-fix");
    await pageHasSettled(page);
    await checkPage(page);
    await button("Ask us to look again").focus();
    await page.keyboard.press("Enter");
    const card = page.getByRole("dialog", { name: "Ask us to look again" });
    await pageHasSettled(page, "dialog[open]");
    await card.getByRole("textbox").fill("It says how to win in the first line.");
    await card.getByRole("button", { name: "Send" }).focus();
    await page.keyboard.press("Enter");
    // It waits again as it is, and there is nothing more to ask.
    await waitForState(page.locator("#live"), "waiting");
    await expect(page.locator('[data-look-again="asked"]').getByRole("status")).toHaveText(
      "We'll look again. We'll tell you in your inbox.",
    );
    await expect(button("Ask us to look again")).toHaveCount(0);
    expect(await db.game.findUnique({ where })).toMatchObject({
      state: "waiting",
      about: "Jump over the pond.",
      toFix: [],
    });
    const again = await page.request.post(`${home}/check?/look-again`, {
      headers: { origin: base, accept: "application/json", "x-sveltekit-action": "true" },
      form: { words: "Please." },
    });
    expect([(await again.json()).status, await db.appeal.count({ where: { userId: id } })]).toEqual([409, 1]);

    // A Checker reads the ask with the game, in To check.
    await db.user.create({
      data: {
        id: checker,
        name: "Rae",
        email: checker + "@test.ruken.invalid",
        adultOn: new Date("2020-01-01"),
        sessions: { create: { token, expiresAt: new Date(Date.now() + 3600_000) } },
      },
    });
    await context.addCookies([
      {
        name: "rk_session",
        url: base,
        value: encodeURIComponent(token + "." + createHmac("sha256", secret).update(token).digest("base64")),
      },
    ]);
    await passStaffDoor(db, context, checker, { token });
    const staff = await context.newPage();
    await openApp(staff, "/staff/games/" + slug);
    await expect(staff.locator("[data-asked]")).toContainText("The maker asked a person to look again");
    await expect(staff.locator("[data-asked]")).toContainText("It says how to win in the first line.");
    await expect(staff.getByRole("button", { name: "Send it back" })).toBeVisible();
    await pageHasSettled(staff);
    await checkPage(staff);
  } finally {
    await context.close();
    await db.appeal.deleteMany({ where: { userId: id } });
    await db.game.updateMany({
      where: { slug },
      data: { state: "thrown_away", pendingSince: null, pendingPullId: null },
    });
    await takeOffStaff(db, checker);
    await db.user.deleteMany({ where: { id: checker } });
    await fixture.finish();
  }
});

test("a second look keeps the first call, and the person hears that it stands", async ({ page }, info) => {
  const staff = await settingsFixture(page, info, "246"),
    { db, id } = staff,
    base = info.project.use.baseURL!,
    member = "k" + crypto.randomUUID().replaceAll("-", "").slice(0, 23),
    token = crypto.randomUUID();
  const context = await page.context().browser()!.newContext({ baseURL: base, viewport: page.viewportSize() });
  try {
    await passStaffDoor(db, page.context(), id, { id: staff.sessionId }, "lead");
    await db.user.create({
      data: {
        id: member,
        name: "Robin",
        email: member + "@test.ruken.invalid",
        adultOn: new Date("2020-01-01"),
        sessions: { create: { token, expiresAt: new Date(Date.now() + 3600_000) } },
      },
    });
    const fromAt = new Date(),
      until = new Date(fromAt.getTime() + 7 * 86400_000);
    await db.accountHold.create({
      data: { userId: member, kind: "days", reason: "scam", fromAt, until, madeById: "seed-staff-one" },
    });
    await context.addCookies([
      {
        name: "rk_session",
        url: base,
        value: encodeURIComponent(token + "." + createHmac("sha256", secret).update(token).digest("base64")),
      },
    ]);
    const them = await context.newPage(),
      held = them.locator("[data-held]");
    await openApp(them, "/held");
    await held.getByRole("button", { name: "Ask us to look again" }).click();
    const asking = them.getByRole("dialog", { name: "Ask us to look again" });
    await asking.getByRole("textbox").fill("It was my brother.");
    await asking.getByRole("button", { name: "Send" }).click();
    await waitForState(held, "asked");

    const { id: appeal } = await db.appeal.findFirstOrThrow({ where: { userId: member } }),
      one = page.locator(`[data-look="${appeal}"]`),
      card = page.getByRole("dialog", { name: "Keep the first call?" }),
      keep = card.getByRole("button", { name: "Keep the suspension" });
    await openApp(page, "/staff/reports/look-again");
    await one.getByRole("button", { name: "Keep the suspension" }).click();
    await keep.click();
    await expect(card.getByRole("alert")).toHaveText("Say why first.");
    await card.getByRole("textbox").fill("The messages came from this account.");
    await keep.click();
    await expect(one).toHaveCount(0);
    await expect(page.getByRole("status")).toHaveText("Kept. We told them.");
    await openApp(page, "/staff/reports/look-again");
    await expect(one).toHaveCount(0);
    expect(
      await db.staffRecord.findMany({ where: { subjectId: member }, select: { action: true, actorId: true } }),
    ).toEqual([{ action: "appeal.keep", actorId: id }]);

    // They are still shut out, and nothing is left to ask.
    await openApp(them, "/feed");
    await expect(them).toHaveURL("/held");
    await expect(held.getByRole("button", { name: "Ask us to look again" })).toHaveCount(0);
    expect(await db.moderationNotice.findMany({ where: { userId: member }, select: { kind: true } })).toEqual([
      { kind: "appeal_kept" },
    ]);
  } finally {
    await context.close();
    for (const rows of [db.appeal, db.accountHold, db.moderationNotice, db.inboxState])
      await (rows as typeof db.appeal).deleteMany({ where: { userId: member } });
    await db.user.deleteMany({ where: { id: member } });
    await takeOffStaff(db, id);
    await staff.finish();
  }
});
