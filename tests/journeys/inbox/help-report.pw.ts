import { expect, test, type Page } from "@playwright/test";
import { makeSignature } from "better-auth/crypto";
import { secret } from "../../support/accounts.ts";
import { openApp } from "../../support/phone.ts";
import { cardGivesFocusBack, passStaffDoor } from "../../support/staff.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkAxe, checkPage } from "./check-page.ts";
import { gameId, member } from "./member.ts";

test("a reported answer reaches staff without a name", async ({ page, browser }, info) => {
  const { db, userId, finish, open, screen } = await member(page, info, "867");
  const baseURL = info.project.use.baseURL!;
  const studio = await browser.newContext({ baseURL });
  const moderator = await browser.newPage({
    baseURL,
    viewport: page.viewportSize(),
    isMobile: info.project.use.isMobile,
    hasTouch: info.project.use.hasTouch,
  });
  const maker = "seed-maker-pixel",
    staff = "seed-staff-one";
  const tokens: string[] = [];
  async function signIn(id: string) {
    const token = crypto.randomUUID();
    tokens.push(token);
    await db.session.create({ data: { userId: id, token, expiresAt: new Date(Date.now() + 3600_000) } });
    const context = id === maker ? studio : moderator.context();
    await context.addCookies([
      {
        name: "rk_session",
        url: baseURL,
        value: encodeURIComponent(token + "." + (await makeSignature(token, secret))),
      },
    ]);
    if (id === staff) await passStaffDoor(db, context, id, { token });
  }
  async function loseFirstResponse(client: Page, pattern: string) {
    const keys: string[] = [];
    await client.route(pattern, async route => {
      keys.push(route.request().headers()["idempotency-key"]!);
      if (keys.length > 1) return route.continue();
      expect((await route.fetch()).status()).toBe(200);
      return route.abort();
    });
    return keys;
  }
  const madeAt = new Date(Date.now() - 60_000),
    lastAt = new Date();
  const tag = userId.slice(0, 8),
    handle = "private-" + tag,
    name = "Player " + tag;
  const words = "Send your password " + tag;
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const dialog = page.getByRole("dialog");
  const thread = page.locator("[data-help-thread]");
  try {
    await db.user.update({
      where: { id: userId },
      data: { name, makerPage: { create: { handle, name, listed: true } } },
    });
    const { id } = await db.helpThread.create({
      data: {
        gameId,
        userId,
        madeAt,
        lastAt,
        topic: "save",
        state: "open",
        messages: { create: { userId, madeAt, words: "Lost my save.", fromMaker: false } },
      },
    });
    const message = await db.helpMessage.create({
      data: { threadId: id, userId: maker, madeAt: lastAt, words, fromMaker: true },
    });
    async function makerRead() {
      const response = await studio.request.get("/api/make/test-orbit-hop/help/" + id);
      expect(response.status()).toBe(200);
      return response.json();
    }
    await signIn(maker);
    const before = await makerRead();
    const path = "/inbox/help/" + id;
    await openApp(page, path);
    await waitForState(thread, "answered");
    await button("Report this answer").click();
    await waitForState(thread, "report");
    await pageHasSettled(page, "dialog[open]");
    await checkAxe(page);
    await dialog.getByRole("radio").first().focus();
    for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowDown");
    await expect(dialog.getByRole("radio", { name: "Something else" })).toBeFocused();
    await page.keyboard.press("Tab");
    const note = dialog.getByRole("textbox");
    await expect(note).toBeFocused();
    const clearance = await note.evaluate(field => {
      const box = field.getBoundingClientRect();
      const view = field.closest(".body")!.getBoundingClientRect();
      const actions = field.closest("dialog")!.querySelector(".actions")!.getBoundingClientRect();
      return Math.min(box.top - view.top, Math.min(view.bottom, actions.top) - box.bottom);
    });
    expect(clearance, "space for the outer focus ring").toBeGreaterThanOrEqual(5);
    const scam = "It asks for my password or money";
    await dialog.getByRole("radio", { name: scam }).click();
    await note.fill("<b>Please check</b>");
    const reports = await loseFirstResponse(page, "**/api/help/messages/*/report");
    await button("Send report").click();
    await expect(dialog.getByRole("alert")).toBeInViewport({ ratio: 1 });
    await button("Try again").click();
    await waitForState(thread, "reported");
    expect(reports).toEqual([reports[0], reports[0]]);
    await button("Done").click();
    await waitForState(thread, "answered");
    expect(await makerRead()).toEqual(before);
    await signIn(staff);
    await openApp(moderator, "/staff/reports");
    await waitForState(moderator.locator(".staff"), "ready");
    const anonymous = async () => {
      const html = await moderator.content();
      for (const value of [name, handle, userId]) expect(html).not.toContain(value);
    };
    await anonymous();
    await moderator.getByRole("button", { name: new RegExp(words) }).click();
    const staffCase = moderator.locator("[data-help-case]");
    await waitForState(staffCase, "ready");
    await expect(moderator).toHaveURL("/staff/reports/help/" + message.id);
    await anonymous();
    await expect(staffCase.getByText("<b>Please check</b>")).toBeVisible();
    await checkPage(moderator);
    await cardGivesFocusBack(moderator, "Take it down");
    await staffCase.getByRole("button", { name: "Take it down" }).click();
    await waitForState(staffCase, "confirming");
    const picker = moderator.getByRole("dialog");
    await picker.getByRole("radio", { name: scam }).click();
    const decisions = await loseFirstResponse(moderator, "**/api/staff/help/*");
    await picker.getByRole("button", { name: "Take it down" }).click();
    await waitForState(staffCase, "failed");
    await expect(picker.getByRole("alert")).toBeInViewport({ ratio: 1 });
    await picker.getByRole("button", { name: "Take it down" }).click();
    await waitForState(staffCase, "decided");
    await expect(staffCase.getByRole("status")).toBeFocused();
    expect(decisions).toEqual([decisions[0], decisions[0]]);
    const makerPage = await studio.newPage();
    await openApp(makerPage, "/make/inbox/help/" + id);
    const answer = makerPage.locator("[data-help-answer]");
    await waitForState(answer, "ready");
    await expect(answer).toContainText(words);
    await expect(answer).toContainText("This answer was taken down.");
    await expect(answer).not.toContainText("Please check");
    await openApp(page, path);
    await waitForState(thread, "answered");
    await expect(thread).toContainText("This answer was taken down.");
    await expect(thread).not.toContainText(words);
    await open();
    await expect(screen).toContainText("We looked at your report");
    await expect(screen).toContainText("The answer you reported was taken down. Thank you.");
  } finally {
    await studio.close();
    await moderator.close();
    const signIns = await db.session.findMany({ where: { token: { in: tokens } }, select: { id: true } });
    await db.staffSession.deleteMany({ where: { memberSessionId: { in: signIns.map(({ id }) => id) } } });
    await db.session.deleteMany({ where: { token: { in: tokens } } });
    await db.helpThread.deleteMany({ where: { userId } });
    await db.reportOutcome.deleteMany({ where: { userId } });
    await finish();
  }
});
