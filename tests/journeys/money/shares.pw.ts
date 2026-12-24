import { createHmac } from "node:crypto";
import { expect, test, type Browser, type Page, type TestInfo } from "@playwright/test";
import { accountFixture, secret } from "../../support/accounts.ts";
import { handOn, type Hand } from "../../support/hands.ts";
import { plugInPad } from "../../support/pad.ts";
import { openApp, pageRoot } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

// Who shares a studio's money, from the maker's ask to everyone's yes (slice 10, sections 5.1 and 5.2).

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const isAt = (page: Page, at: string) => expect(page.locator("[data-ask]")).toHaveAttribute("data-ask", at);

/** A maker with a game, and Leo, who never made one. An ask is never deleted, so its people stay, with ids of this run and signed out. */
async function twoPeople(browser: Browser, page: Page, info: TestInfo, area: string) {
  const { db, cleanup } = accountFixture(page, info, area), base = info.project.use.baseURL!, run = crypto.randomUUID().replaceAll("-", "").slice(0, 12);
  const [maker, leo] = ["m" + run, "l" + run], contexts: Awaited<ReturnType<Browser["newContext"]>>[] = [];
  for (const [id, name] of [[maker, "Pixel Fern"], [leo, "Leo"]] as const) await db.user.create({ data: { id, name, email: id + "@test.ruken.invalid", adultOn: new Date("2020-01-01"), makerPage: { create: { handle: id, name, listed: true } } } });
  // A game's own address has only these letters.
  const publicId = [...run].slice(0, 10).map(digit => "abcdefghijklmnop"[parseInt(digit, 16)]).join("");
  await db.game.create({ data: { publicId, slug: publicId, makerUserId: maker, name: "Lantern Frog", oneLine: "Hop across the pond.", playsOn: "phone_and_computer", repoFullName: "acme/game", ageRating: "age_12" } });
  return { db, maker, leo,
    async on(userId: string) {
      const token = crypto.randomUUID(), context = await browser.newContext({ ...info.project.use });
      contexts.push(context);
      await db.session.create({ data: { userId, token, expiresAt: new Date(Date.now() + 3600_000) } });
      await context.addCookies([{ name: "rk_session", url: base, value: encodeURIComponent(token + "." + createHmac("sha256", secret).update(token).digest("base64")) }]);
      return context.newPage();
    },
    async finish() {
      for (const context of contexts) await context.close();
      await db.game.deleteMany({ where: { makerUserId: maker } });
      await db.session.deleteMany({ where: { userId: { in: [maker, leo] } } });
      await db.makerPage.updateMany({ where: { userId: { in: [maker, leo] } }, data: { listed: false } });
      await cleanup();
    },
  };
}
/** The maker asks Leo for 60 and 40, with the keyboard alone from the form on, and is on the ask's own page. */
async function asks(page: Page, leo: string) {
  await openApp(page, "/studio/money");
  await waitForState(pageRoot(page), "ready");
  await button(page, "Share the money").click();
  await expect(page).toHaveURL("/studio/money/shares");
  await waitForState(pageRoot(page), "ready");
  await checkPage(page);
  await page.getByLabel("Pixel Fern's share, in percent").fill("60");
  const address = page.getByLabel("Their Ruken address");
  await address.fill("@" + leo);
  await address.press("Enter");
  await expect(page.getByLabel("@" + leo + "'s share, in percent")).toBeFocused();
  await page.keyboard.type("40");
  await expect(page.locator("[data-share-form]").getByRole("status")).toHaveText("Adds up to 100%");
  await checkPage(page);
  await button(page, "Ask everyone").focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/studio\/money\/shares\/[a-z][a-z0-9]{23}$/);
  await waitForState(pageRoot(page), "ready");
  await isAt(page, "yes");
  return new URL(page.url()).pathname;
}

test("two people agree new shares and they start next month", async ({ page, browser }, info) => {
  const { db, maker, leo, on, finish } = await twoPeople(browser, page, info, "826");
  try {
    const [asker, asked] = [await on(maker), await on(leo)], path = await asks(asker, leo);
    await expect(asker.locator("[data-waiting] li")).toHaveText(["You (Pixel Fern)Yes", "LeoWaiting"]);
    // Leo makes no games, so there is no form for them.
    expect((await asked.goto("/studio/money/shares"))?.status()).toBe(404);
    // They never made a game, and the Studio's home still has the way to it.
    await openApp(asked, "/studio");
    await expect(asked.locator('[data-money="row"]')).toContainText("Shares wait for your answer");
    await asked.locator('[data-money="row"]').click();
    await waitForState(asked.locator('[data-money="page"]'), "nothing");
    await waitForState(pageRoot(asked), "ready");
    await checkPage(asked);
    await asked.locator("[data-asks] a").click();
    await expect(asked).toHaveURL(path);
    await waitForState(pageRoot(asked), "ready");
    await expect(asked.locator("[data-people] li")).toHaveText(["Pixel Fern100% → 60%now 100%, then 60%", "You (Leo)0% → 40%now 0%, then 40%"]);
    await button(asked, "Yes, that's fine").click();
    await isAt(asked, "agreed");
    await expect(asked.getByRole("status")).toHaveText(/^Everyone said yes\. These shares start on [A-Z][a-z]+ 1\.$/);
    const [split] = await db.splitVersion.findMany({ where: { studioUserId: maker }, select: { fromPeriod: true, at: true, shares: { orderBy: { percent: "asc" }, select: { userId: true, percent: true } } } });
    expect(split!.shares).toEqual([{ userId: leo, percent: 40 }, { userId: maker, percent: 60 }]);
    // The month that has begun keeps the shares it had.
    const month = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit" }).format(split!.at);
    expect(split!.fromPeriod > month).toBe(true);
  } finally { await finish(); }
});

test("one no keeps the old shares", async ({ page, browser }, info) => {
  const { db, maker, leo, on, finish } = await twoPeople(browser, page, info, "827");
  try {
    const [asker, asked] = [await on(maker), await on(leo)], path = await asks(asker, leo);
    await openApp(asked, path);
    await button(asked, "No, keep it as it is").click();
    await isAt(asked, "no");
    expect(await db.splitVersion.count({ where: { studioUserId: maker } })).toBe(0);
    // The maker offers other shares, which start from the ones they asked for.
    await openApp(asker, path);
    await expect(asker.getByRole("status")).toHaveText(/^Leo said no, so the old shares stay\. You can ask again on [A-Z][a-z]+ \d+\.$/);
    await expect(button(asker, "Ask again")).toHaveCount(0);
    await checkPage(asker);
    await button(asker, "Change shares").click();
    await expect(asker.getByLabel("Leo's share, in percent")).toHaveValue("40");
    await asker.getByLabel("Leo's share, in percent").fill("45");
    await asker.getByLabel("Pixel Fern's share, in percent").fill("55");
    await button(asker, "Ask everyone").click();
    // Leo doesn't share yet, so they hear nothing from the maker for 7 days, whatever the percents are.
    await expect(asker.getByRole("alert")).toHaveText(/^Leo said no\. You can ask again on [A-Z][a-z]+ \d+\.$/);
    await checkPage(asker);
    await db.sharePart.updateMany({ where: { userId: leo, answer: "no" }, data: { answeredAt: new Date(Date.now() - 9 * 24 * 3600_000) } });
    await button(asker, "Ask everyone").click();
    await expect(asker).toHaveURL(url => url.pathname !== path && /shares\/[a-z0-9]{24}$/.test(url.pathname));
    await isAt(asker, "yes");
    await checkPage(asker);
    // The one Leo said no to is over.
    await button(asked, "Change my answer").click();
    await button(asked, "Yes, that's fine").click();
    await isAt(asked, "taken-back");
    await expect(asked.getByRole("status")).toHaveText("This ask is over. It changed nothing.");
    expect(await db.splitVersion.count({ where: { studioUserId: maker } })).toBe(0);
  } finally { await finish(); }
});

/** The whole of it with one thing in their hands: the maker's form, and Leo's yes. */
async function shareWith(hand: Hand, area: string, browser: Browser, page: Page, info: TestInfo) {
  const { db, maker, leo, on, finish } = await twoPeople(browser, page, info, area);
  try {
    const [asker, asked] = [await on(maker), await on(leo)], at = handOn(asker, hand), other = handOn(asked, hand);
    if (hand === "pad") for (const one of [asker, asked]) await plugInPad(one);
    await openApp(asker, "/studio/money/shares");
    await waitForState(pageRoot(asker), "ready");
    await at.type(asker.getByLabel("Pixel Fern's share, in percent"), "60");
    await at.type(asker.getByLabel("Their Ruken address"), leo);
    await at.press(button(asker, "Add them"));
    const theirs = asker.getByLabel("@" + leo + "'s share, in percent");
    // Whoever was added is the next to get a number.
    await expect(theirs).toBeFocused();
    await at.type(theirs, "40");
    await at.press(button(asker, "Ask everyone"));
    await expect(asker).toHaveURL(/\/studio\/money\/shares\/[a-z][a-z0-9]{23}$/);
    await isAt(asker, "yes");
    await openApp(asked, new URL(asker.url()).pathname);
    await waitForState(pageRoot(asked), "ready");
    await other.press(button(asked, "Yes, that's fine"));
    await isAt(asked, "agreed");
    expect(await db.splitVersion.count({ where: { studioUserId: maker } })).toBe(1);
  } finally { await finish(); }
}

test("two people share with the keyboard alone", async ({ page, browser }, info) => { await shareWith("keys", "804", browser, page, info); });

test("two people share with a gamepad alone", async ({ page, browser }, info) => { await shareWith("pad", "805", browser, page, info); });
