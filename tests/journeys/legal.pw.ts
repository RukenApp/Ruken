// Privacy and Cookies (spec slice 1, criteria 9 and 11; site.html #privacy, #cookiep and #cookiep.saved): each page
// opens with its short version and its parts, the chips jump to a part, and the Cookies page's two switches save the
// consent record: save, read back, change and take back. Every layout.
import { expect, test, type Page } from "@playwright/test";
import { cookieList } from "../../src/features/pages/legal/cookies.ts";
import { COVERED_SINCE } from "../../src/features/shell/consent.ts";
import { LAWYER_READ } from "../../src/features/pages/legal/signed.ts";
import { TERMS_CHANGED, PRIVACY_CHANGED } from "../../src/features/pages/changed.ts";
import { makeFormat } from "../../src/lib/words/format.ts";
import { words as legal } from "../../src/lib/words/legal/en.ts";
import { words as site } from "../../src/lib/words/site/en.ts";
import { words } from "../../src/lib/words/en.ts";
import { layoutProblems } from "../support/layout.ts";
import { openApp, pageRoot, tabKey } from "../support/phone.ts";
import { catchPostHog } from "../support/stand-ins.ts";
import { waitForState } from "../support/wait.ts";

const consentNow = async (page: Page) =>
  (await page.context().cookies()).find((cookie) => cookie.name === "rk_consent")?.value;
const breaks = (page: Page) => page.getByRole("switch", { name: new RegExp(legal.cookiePage.breaks.title) });
const likes = (page: Page) => page.getByRole("switch", { name: new RegExp(legal.cookiePage.likes.title) });
const choices = (page: Page) => page.getByRole("group", { name: legal.cookiePage.choices.title });

/** Presses a switch and waits for its save to finish and say Saved. */
async function flip(page: Page, which: ReturnType<typeof breaks>): Promise<void> {
  await which.click();
  await waitForState(choices(page), "done");
  await expect(page.getByRole("status").getByText(legal.cookiePage.saved)).toBeVisible();
}

/** PostHog's own cookies and stored keys (ph_<key>_posthog and the like) left in the browser. */
async function postHogLeftovers(page: Page): Promise<string[]> {
  const cookies = (await page.context().cookies()).map((cookie) => cookie.name);
  const stored = await page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)]);
  return [...cookies, ...stored].filter((name) => /^(__)?ph_/.test(name));
}

/** The reading pages stand in the public pages' frame, without the app's menu, at every size. */
async function noMenu(page: Page): Promise<void> {
  await expect(page.locator("nav.menu")).toHaveCount(0);
}

/** The word Ruken, in the menu on a computer and in the top row elsewhere. */
const toHome = (page: Page) => page.locator('[data-public-frame] a[href="/"]:visible').first().click();

test("the Privacy page opens with its short version and names Sentry and PostHog", async ({ page }) => {
  await openApp(page, "/privacy");
  await expect(page.getByRole("heading", { level: 1, name: legal.privacy.title })).toBeVisible();
  await expect(page).toHaveTitle(legal.privacy.title + " - Ruken");
  await expect(page.getByRole("heading", { name: site.longRead.shortVersion })).toBeVisible();
  for (const line of legal.privacy.short) await expect(page.getByText(line)).toBeVisible();
  await noMenu(page);
  await expect(page.getByText(legal.privacy.share.text)).toContainText("Sentry");
  await expect(page.getByText(legal.privacy.share.text)).toContainText("PostHog");
  expect(await layoutProblems(page)).toEqual([]);
});

test("a chip on a reading page jumps to its part", async ({ page }) => {
  await openApp(page, "/privacy");
  const jump = page.getByRole("navigation", { name: site.longRead.onThisPage });
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await expect(page.locator("#short")).not.toBeFocused();
  // On a phone held upright the chips fold shut behind "On this page" until it is pressed.
  const fold = jump.getByRole("button", { name: site.longRead.onThisPage });
  if (await fold.isVisible()) {
    await fold.click();
    await waitForState(jump, "open");
  }
  const first = jump.getByRole("radio", { name: site.longRead.shortVersion });
  await expect(first).toBeChecked();
  const chip = jump.getByRole("radio", { name: legal.privacy.delete.title });
  await chip.click();
  const heading = page.getByRole("heading", { name: legal.privacy.delete.title });
  await expect(heading).toBeInViewport();
  await expect(heading).toBeFocused();
  expect(await page.locator("header").evaluate((el) => el.getBoundingClientRect().top)).toBe(0);
  expect(await layoutProblems(page)).toEqual([]);
  await page.evaluate(() => scrollTo(0, 0));
  if (await fold.isVisible()) await fold.click();
  await chip.click();
  await expect(heading).toBeFocused();
  await expect(heading).toBeInViewport();
  if (!(await fold.isVisible())) await expect(chip).toBeChecked();
  await expect(heading).toHaveCSS("box-shadow", "none");
});

test("a chip lands its part's heading whole on the screen, below the top row", async ({ page }) => {
  // On a phone the chips fold away as one is picked; the page must not move after the jump (WebKit keeps no anchor).
  for (const [path, part] of [
    ["/privacy", legal.privacy.share.title],
    ["/cookies", legal.cookiePage.choices.title],
  ] as const) {
    await openApp(page, path);
    const jump = page.getByRole("navigation", { name: site.longRead.onThisPage });
    const fold = jump.getByRole("button", { name: site.longRead.onThisPage });
    if (await fold.isVisible()) {
      await fold.click();
      await waitForState(jump, "open");
    }
    await jump.getByRole("radio", { name: part }).click();
    const heading = page.getByRole("heading", { level: 2, name: part });
    await expect(heading).toBeFocused();
    await waitForState(jump, "shut");
    // Read once the page has stopped moving: two frames in a row with the heading in the same place.
    const where = () =>
      heading.evaluate(
        (el) =>
          new Promise<{ top: number; bottom: number; under: number; screen: number }>((done) => {
            let last = Number.NaN;
            const look = () => {
              const box = el.getBoundingClientRect();
              if (box.top === last) {
                const top = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
                done({ top: box.top, bottom: box.bottom, under: top, screen: innerHeight });
              } else {
                last = box.top;
                requestAnimationFrame(look);
              }
            };
            requestAnimationFrame(look);
          }),
      );
    const box = await where();
    // Each jump clears the sticky header.
    expect(box.top, `${path}: "${part}" starts on the screen, under the top row`).toBeGreaterThanOrEqual(Math.max(0, box.under) - 1);
    expect(box.bottom, `${path}: "${part}" ends on the screen`).toBeLessThanOrEqual(box.screen);
  }
});

test("the Cookies page saves a choice, reads it back, changes it and takes it back", async ({ page }) => {
  // Turning a switch on starts its service at once; PostHog's hosts are caught here, so nothing leaves.
  await catchPostHog(page.context());
  await openApp(page, "/cookies", "unset");
  await expect(pageRoot(page)).toHaveAttribute("data-consent-notice", "closed");
  await expect(page.getByRole("heading", { level: 1, name: legal.cookiePage.title })).toBeVisible();
  await expect(page.getByText(legal.cookiePage.use.text)).toContainText("Sentry");
  await expect(page.getByText(legal.cookiePage.working.always)).toBeVisible();
  await expect(breaks(page)).not.toBeChecked();
  await expect(likes(page)).not.toBeChecked();
  expect(await consentNow(page)).toBeUndefined();
  expect(await layoutProblems(page)).toEqual([]);
  await noMenu(page);

  // Save: "Finds what breaks" on. Saved shows at the bottom of the screen, not over the words (#cookiep.saved).
  await flip(page, breaks(page));
  const saved = await page.getByRole("status").filter({ hasText: legal.cookiePage.saved }).boundingBox();
  const screen = page.viewportSize();
  expect(saved && screen && saved.y >= screen.height * 0.75 && saved.y + saved.height <= screen.height).toBe(true);
  if (saved && screen && screen.height < 500 && screen.width > 600) {
    const row = await breaks(page).boundingBox();
    expect(saved.x + saved.width).toBeLessThanOrEqual(row?.x ?? 0);
  }
  expect(await consentNow(page)).toMatch(COVERED_SINCE === null ? /^v2\.\d{4}-\d{2}-\d{2}\.10$/ : /^v3\.\d{4}-\d{2}-\d{2}\.10$/);
  await expect(pageRoot(page)).toHaveAttribute("data-errors", "on");

  // Read back: the next visit draws what was saved.
  await openApp(page, "/cookies");
  await expect(breaks(page)).toBeChecked();
  await expect(likes(page)).not.toBeChecked();

  // Change: "Shows what people like" on too.
  await flip(page, likes(page));
  expect(await consentNow(page)).toMatch(/\.11$/);
  await expect(pageRoot(page)).toHaveAttribute("data-analytics", "on");
  await expect.poll(() => postHogLeftovers(page)).not.toEqual([]);

  // Take back: both off again, and the next visit says so.
  await flip(page, breaks(page));
  await expect(pageRoot(page)).toHaveAttribute("data-errors", "off");
  await flip(page, likes(page));
  expect(await consentNow(page)).toMatch(/\.00$/);
  await openApp(page, "/cookies");
  await expect(breaks(page)).not.toBeChecked();
  await expect(likes(page)).not.toBeChecked();
  // Off from the next page on, and PostHog's own cookie and stored keys are gone ("until you turn them off here").
  await expect(pageRoot(page)).toHaveAttribute("data-errors", "off");
  await expect(pageRoot(page)).toHaveAttribute("data-analytics", "off");
  expect(await postHogLeftovers(page)).toEqual([]);
});

test("V1's old cookie yes shows both switches off", async ({ page }) => {
  await openApp(page, "/cookies", "v1");
  await expect(pageRoot(page)).toHaveAttribute("data-consent-notice", "closed");
  await expect(breaks(page)).not.toBeChecked();
  await expect(likes(page)).not.toBeChecked();
  await toHome(page);
  await expect(pageRoot(page)).toHaveAttribute("data-consent-notice", "open");
  await waitForState(page.locator(".notice"), "choices");
  await expect(breaks(page)).not.toBeChecked();
  await expect(likes(page)).not.toBeChecked();
});

test("Cookies remembers a saved choice after client navigation", async ({ page }) => {
  await openApp(page, "/cookies");
  await flip(page, breaks(page));
  await toHome(page);
  await expect(page).toHaveURL(/\/$/);
  await page.goBack();
  await expect(breaks(page)).toBeChecked();
});

async function checkDraft(page: Page, copy: typeof legal.terms | typeof legal.privacy, date: Date) {
  await expect(page.locator("body")).not.toContainText(/Coinflow/i);
  await expect(page.locator("article")).toContainText(/public beta\. We don't take a card or payment method|public beta\. You don't give a card or payment method/);
  await waitForState(page.locator(".long-read"), "ready");
  const article = page.getByRole("article");
  await expect(article.getByText(site.longRead.changed(makeFormat({ language: legal.locale }).date(date)))).toBeVisible();
  await expect(article.getByText(copy.draft)).toHaveCount(LAWYER_READ ? 0 : 1);
  for (const line of copy.short) await expect(article.locator("#short").getByText(line)).toBeVisible();
  await expect(page.locator("footer")).toBeVisible();
  await noMenu(page);
}

async function inventory(page: Page) {
  const items = cookieList(legal);
  await expect(page.locator("article dt")).toHaveText(items.map(item => item.name));
  await expect(page.locator("article dd")).toHaveText(items.map(item => item.purpose + " " + item.duration));
}

test("terms open for anyone, say they are a draft, and lead to the maker agreement and to privacy", async ({ page }) => {
  await openApp(page, "/terms", "unset");
  await expect(pageRoot(page)).toHaveAttribute("data-consent-notice", "open");
  await openApp(page, "/terms");
  await checkDraft(page, legal.terms, TERMS_CHANGED);
  for (const path of ["/legal/maker-agreement", "/privacy", "/help/how-the-feed-works"])
    await expect(page.locator('article a[href="' + path + '"]')).toBeVisible();
  await expect(page.locator("#membership").locator("..")).toContainText(words.join.price);
  await expect(page.locator("article")).not.toContainText("Cancel");
});

test("privacy opens for anyone, says it is a draft, and leads to the terms", async ({ page }) => {
  await openApp(page, "/privacy", "unset");
  await expect(pageRoot(page)).toHaveAttribute("data-consent-notice", "closed");
  await checkDraft(page, legal.privacy, PRIVACY_CHANGED);
  await inventory(page);
  await expect(page.locator('article a[href="/terms"]')).toBeVisible();
});

test("sign-up links to the terms and to privacy, and the keyboard alone reaches them", async ({ page }) => {
  for (const path of ["/sign-up", "/join"]) {
    await openApp(page, path);
    for (const target of ["/terms", "/privacy"]) {
      const link = page.locator('a[href="' + target + '"][target="_blank"]');
      await expect(link).toHaveAttribute("rel", "noopener");
      for (let i = 0; i < 32 && !(await link.evaluate(el => el === document.activeElement)); i++)
        await page.keyboard.press(tabKey(page));
      await expect(link).toBeFocused();
    }
  }
});

test("the Privacy page names what marks, follows, sends, reviews and talks keep", async ({ page }) => {
  await openApp(page, "/privacy");
  const article = page.getByRole("article");
  for (const phrase of ["Like, Save or Repost", "More or less like this", "Makers and games you follow",
    "follow you back", "who sent which game to whom", "we never tell the sender", "stars and words",
    "talks and replies with your name", "reports made on yours", "We keep the id for a day.",
    "playtest", "GitHub", "report a maker's page"]) await expect(article).toContainText(phrase);
});

test("Privacy explains member pages, friend activity and limits", async ({ page }) => {
  await openApp(page, "/privacy");
  const article = page.getByRole("article");
  for (const phrase of [
    "any picture, banner and links you add, and the order of your sections",
    "Others see just your name, address, counts and Follow",
    "Nobody else, even a friend, sees your picture, banner or links",
    "only by your whole address",
    "what you're playing now, what you played this week and what you just earned",
    "All three switches start on",
    "People list in Settings",
    "Unblocking brings none of them back",
    "Signed-out visitors can still see public adult pages",
    "mute the person once the report goes through",
    "We clear blocks, mutes and restrictions in both directions",
  ]) await expect(article.getByText(phrase)).toBeVisible();
});

test("Privacy explains inbox activity, maker questions and report decisions", async ({ page }) => {
  await openApp(page, "/privacy");
  const article = page.getByRole("article");
  for (const line of [
    "Your inbox. We work out your inbox from things already on Ruken: answers to you, likes, follows, and games you follow or wishlisted. We keep when you last looked and which kinds you asked us to flag.",
    "Questions to a maker. When you ask a maker for help, the maker's team can read your question and what you write after it. Ruken staff read it only if you or the maker report something in it, or if our AI hides it. We delete it when you delete your account.",
    "Reports. When you report something, we keep a note of what we decided for 90 days so we can tell you. We never tell anyone who made a report.",
  ]) await expect(article).toContainText(line);
});

test("Privacy and Terms say what Ruken keeps when it acts, and what stays after an account is deleted", async ({ page }) => {
  await openApp(page, "/privacy");
  const article = page.getByRole("article");
  for (const phrase of [
    "A new picture or banner shows at once. Nobody at Ruken looks at it first.",
    "We check the address of a new link against our own rules before anyone else sees it.",
    "we keep what we did, when and why. Staff can also write notes about an account.",
    "the message stays in your inbox for 90 days",
    "we keep a scrambled copy of its phone number, so it can't be used to join again",
    "If we locked something by mistake and reported nothing, we clear those details about the person, and our locked copy, 7 days after we find the mistake.",
    "They name your account by a code, not by your name, phone number or email.",
    "what we did about your account and why, and what staff wrote about it",
    "the ones that are out stay on Ruken, and Ruken looks after them",
    "If we closed your account for good, we also keep a scrambled copy of your phone number.",
    "we delete the phone number you left if it's your account's. Another number stays on the list until we send it the text.",
    "That has your name and phone number on it.",
  ]) await expect(article.getByText(phrase)).toBeVisible();
  await openApp(page, "/terms");
  await expect(article.getByText("Sometimes we can't give the full reason, for example when the law or someone's safety is involved.")).toBeVisible();
});

test("Terms and Privacy say how old you must be, in Quebec too", async ({ page }) => {
  const article = page.getByRole("article");
  await openApp(page, "/terms");
  await expect(article.getByText("You must be 13 or older to make an account, or 14 or older if you live in Quebec.")).toBeVisible();
  await openApp(page, "/privacy");
  for (const phrase of ["to check you're 13 or older, or 14 or older in Quebec", "Ruken is for people 13 and up, or 14 and up in Quebec."])
    await expect(article.getByText(phrase)).toBeVisible();
});

test("Privacy says what the AI is sent and what games tell us, and Cookies says what a no deletes", async ({ page }) => {
  await openApp(page, "/privacy");
  const article = page.getByRole("article");
  await expect(article.getByRole("heading", { name: legal.privacy.checks.title })).toBeVisible();
  for (const phrase of [
    "We take out phone numbers, emails and birth dates that we find.",
    "OpenAI keeps what we send for up to 30 days",
    "It never closes an account, deletes anything or gives a warning.",
    "OpenAI's AI may check what people post.",
    "A game can tell us what you earned, your best scores and your best times.",
    "a game can tell us when something happens, like when you reach a level",
    "Your choice is for the browser you're using.",
  ]) await expect(article.getByText(phrase)).toBeVisible();
  await openApp(page, "/cookies");
  await expect(article.getByText("while you're signed in also deletes what games told us happened while you played")).toBeVisible();
});

test("the Cookies page lists every cookie and keeps a changed switch", async ({ page }) => {
  await openApp(page, "/terms", "unset");
  const notice = page.locator(".notice");
  await waitForState(notice, "choices");
  await notice.getByRole("button", { name: words.cookies.keep }).click();
  await notice.getByRole("button", { name: words.cookies.whole }).click();
  await expect(page).toHaveURL(/\/cookies$/);
  await inventory(page);
  await flip(page, breaks(page));
  await openApp(page, "/cookies", "preserve");
  await expect(breaks(page)).toBeChecked();
  await expect(likes(page)).not.toBeChecked();
});

test("a long read is readable at twice the size on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  for (const path of ["/terms", "/privacy", "/cookies"]) {
    await openApp(page, path);
    await page.addStyleTag({ content: "html { font-size: 200% !important }" });
    await expect(page.locator("html")).toHaveCSS("font-size", "32px");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    expect(await page.locator("article").evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
  }
});
