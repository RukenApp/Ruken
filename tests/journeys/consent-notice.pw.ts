import { expect, test } from "@playwright/test";
import { COVERED_SINCE } from "../../src/features/shell/consent.ts";
import { words as legal } from "../../src/lib/words/legal/en.ts";
import { words } from "../../src/lib/words/en.ts";
import { PAD, plugInPad, pressPad } from "../support/pad.ts";
import { openApp, pageRoot } from "../support/phone.ts";
import { catchPostHog } from "../support/stand-ins.ts";
import { waitForState } from "../support/wait.ts";

// An answer says which words the person read: `v3` once "Shows what people like" speaks of games.
const NOW = COVERED_SINCE === null ? "v2" : "v3";
// A yes to "Shows what people like" ends in `c`: the person read that it starts the visit counter.
const saved = (choices: string) => new RegExp(`^${NOW}\\.\\d{4}-\\d{2}-\\d{2}\\.${choices.replace(/1$/, "1c")}$`);

test("the first-visit cookie notice saves choices, preserves focus across What always stays, and gates telemetry", async ({
  page,
  context,
}) => {
  const sent = await catchPostHog(context);
  await plugInPad(page);
  await openApp(page, "/feed", "unset");
  const root = pageRoot(page);
  const notice = page.locator(".notice");
  const button = (name: string) => notice.getByRole("button", { name, exact: true });
  const switches = notice.getByRole("switch");
  await expect(root).toHaveAttribute("data-consent-notice", "open");
  await waitForState(notice, "ask");
  // It is small, and the feed can be watched and pressed beside it.
  const { height } = page.viewportSize()!,
    small = (await notice.boundingBox())!;
  expect(small.height).toBeLessThanOrEqual(Math.max(200, height / 3));
  await expect(page.locator(".dim")).toHaveCount(0);
  const [no, yes] = [button(words.cookies.no), button(words.cookies.yes)];
  expect((await no.boundingBox())!.width).toBeCloseTo((await yes.boundingBox())!.width, 0);
  await button(words.cookies.choose).click();
  await waitForState(notice, "choices");
  await page.keyboard.press("Escape");
  await waitForState(notice, "ask");
  await page.keyboard.press("Escape");
  await expect(notice).toBeVisible();
  await button(words.cookies.choose).click();
  await expect(switches).toHaveCount(2);
  for (const control of await switches.all()) await expect(control).not.toBeChecked();
  await button(words.language.button + " " + words.language.name).click();
  await page.getByRole("button", { name: words.language.name, exact: true }).click();
  // WebKit tells the context about a cookie the page set a moment after it is set, so reads after a save wait for it.
  await expect
    .poll(async () => (await context.cookies()).find(cookie => cookie.name === "rk_lang")?.value)
    .toBe(words.locale);
  await switches.last().click();
  await button(words.cookies.keep).press("Enter");
  await waitForState(notice, "keep");
  await expect(button(words.cookies.back)).toBeFocused();
  await expect(notice.getByText(words.cookies.keeps[2].title)).toBeVisible();
  await pressPad(page, PAD.a);
  await waitForState(notice, "choices");
  await expect(button(words.cookies.save)).toBeFocused();
  await expect(switches.last()).toBeChecked();
  await expect(root).toHaveAttribute("data-errors", "off");
  await expect(root).toHaveAttribute("data-analytics", "off");
  expect(sent).toEqual([]);
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  await page.keyboard.press("Enter");
  await expect(root).toHaveAttribute("data-consent-notice", "closed");
  await expect(page.locator("[data-page] .content :focus")).toHaveCount(1);
  await expect
    .poll(async () => (await context.cookies()).find(cookie => cookie.name === "rk_consent")?.value)
    .toMatch(saved("01"));
  await expect(root).toHaveAttribute("data-analytics", "on");
  await expect(root).toHaveAttribute("data-errors", "off");
  await page.reload();
  await waitForState(root, "ready");
  await waitForState(page.locator("[data-current=true] .clip"), "playing");
  await expect(root).toHaveAttribute("data-analytics", "on");
  await expect(root).toHaveAttribute("data-errors", "off");
  await expect(root).toHaveAttribute("data-consent-notice", "closed");

  // A sign-in sheet is never behind the question.
  await openApp(page, "/sign-in", "v1");
  await expect(root).toHaveAttribute("data-consent-notice", "closed");
  await openApp(page, "/feed", "v1");
  await waitForState(notice, "ask");
  await button(words.cookies.choose).click();
  await button(words.cookies.keep).click();
  await button(words.cookies.whole).click();
  await expect(page).toHaveURL(/\/cookies$/);
  await expect(root).toHaveAttribute("data-consent-notice", "closed");
});

test("Save replaces V1 HttpOnly consent and keeps both services on across reload", async ({ page, context }) => {
  await catchPostHog(context);
  await openApp(page, "/feed", "v1");
  const root = pageRoot(page);
  const notice = page.locator(".notice");
  await waitForState(notice, "ask");
  await notice.getByRole("button", { name: words.cookies.choose, exact: true }).click();
  await notice.getByRole("switch").first().click();
  await notice.getByRole("switch").last().click();
  await notice.getByRole("button", { name: words.cookies.save, exact: true }).click();
  await expect(root).toHaveAttribute("data-consent-notice", "closed");
  await expect
    .poll(async () => (await context.cookies()).find(cookie => cookie.name === "rk_consent"))
    .toMatchObject({
      value: expect.stringMatching(saved("11")),
      httpOnly: false,
    });
  await expect(root).toHaveAttribute("data-analytics", "on");
  await expect(root).toHaveAttribute("data-errors", "on");
  await page.reload();
  await waitForState(root, "ready");
  await expect(root).toHaveAttribute("data-consent-notice", "closed");
  await expect(root).toHaveAttribute("data-analytics", "on");
  await expect(root).toHaveAttribute("data-errors", "on");
});

test("a direct Cookies visit can replace V1 HttpOnly consent", async ({ page, context }) => {
  await openApp(page, "/cookies", "v1");
  await page.getByRole("switch", { name: new RegExp(legal.cookiePage.breaks.title) }).click();
  await waitForState(page.getByRole("group", { name: legal.cookiePage.choices.title }), "done");
  await expect(page.getByRole("status").getByText(legal.cookiePage.saved)).toBeVisible();
  await expect
    .poll(async () => (await context.cookies()).find(cookie => cookie.name === "rk_consent"))
    .toMatchObject({
      value: expect.stringMatching(saved("10")),
      httpOnly: false,
    });
});

test("a browser that keeps no cookies is told so, starts nothing, and Save works once it keeps them", async ({
  page,
  context,
}) => {
  const sent = await catchPostHog(context);
  // What a browser does with its cookies blocked: a write is dropped without a word.
  await page.addInitScript(() => {
    const own = Object.getOwnPropertyDescriptor(Document.prototype, "cookie")!;
    Object.defineProperty(document, "cookie", {
      configurable: true,
      get: () => own.get!.call(document) as string,
      set: () => undefined,
    });
  });
  const keep = () =>
    page.evaluate(() => {
      Reflect.deleteProperty(document, "cookie");
    });
  const record = async () => (await context.cookies()).find(cookie => cookie.name === "rk_consent")?.value;
  await openApp(page, "/feed", "unset");
  const root = pageRoot(page),
    notice = page.locator(".notice");
  await waitForState(notice, "ask");
  await notice.getByRole("button", { name: words.cookies.choose, exact: true }).click();
  await notice.getByRole("switch").last().click();
  await notice.getByRole("button", { name: words.cookies.save, exact: true }).click();
  await waitForState(notice, "failed");
  await expect(root).toHaveAttribute("data-analytics", "off");
  expect(await record()).toBeUndefined();
  expect(sent).toEqual([]);
  // What they chose is still there for the next press.
  await expect(notice.getByRole("switch").last()).toBeChecked();
  await keep();
  await notice.getByRole("button", { name: words.common.tryAgain, exact: true }).click();
  await expect(root).toHaveAttribute("data-consent-notice", "closed");
  await expect.poll(record).toMatch(saved("01"));
  await expect(root).toHaveAttribute("data-analytics", "on");

  // On Cookies the switch goes back to what is saved.
  await openApp(page, "/cookies", "preserve");
  const choices = page.getByRole("group", { name: legal.cookiePage.choices.title }),
    likes = page.getByRole("switch", { name: new RegExp(legal.cookiePage.likes.title) });
  await expect(likes).toBeChecked();
  await likes.click();
  await waitForState(choices, "failed");
  await expect(likes).toBeChecked();
  expect(await record()).toMatch(saved("01"));
  await keep();
  await likes.click();
  await waitForState(choices, "done");
  await expect(likes).not.toBeChecked();
  await expect.poll(record).toMatch(saved("00"));
});

test("an older yes to Shows what people like is asked about once more when that switch speaks of games", async ({
  page,
  context,
  baseURL,
}) => {
  await catchPostHog(context);
  const record = async () => (await context.cookies()).find(cookie => cookie.name === "rk_consent")?.value;
  await context.addCookies([{ name: "rk_consent", value: "v2.2026-12-12.01", url: baseURL! }]);
  // On Cookies nothing covers the page, and a change to the other switch isn't an answer to this one.
  await openApp(page, "/cookies", "preserve");
  const root = pageRoot(page);
  await page.getByRole("switch", { name: new RegExp(legal.cookiePage.breaks.title) }).click();
  await waitForState(page.getByRole("group", { name: legal.cookiePage.choices.title }), "done");
  await expect(root).toHaveAttribute("data-consent-notice", "closed");

  await openApp(page, "/feed", "preserve");
  await expect(root).toHaveAttribute("data-analytics", "on");
  if (COVERED_SINCE === null) {
    // Until the words are live, nobody is asked. Their yes is still from before the visit counter.
    expect(await record()).toMatch(/\.11$/);
    await expect(root).toHaveAttribute("data-consent-notice", "closed");
    return;
  }
  expect(await record()).toBe("v2.2026-12-12.11");
  await expect(root).toHaveAttribute("data-consent-notice", "open");
  const notice = page.locator(".notice");
  await waitForState(notice, "choices");
  // The answer to the first switch stands. The second starts off, as on a first visit.
  await expect(notice.getByRole("switch").first()).toBeChecked();
  await expect(notice.getByRole("switch").last()).not.toBeChecked();
  await notice.getByRole("button", { name: words.cookies.save, exact: true }).click();
  await expect(root).toHaveAttribute("data-consent-notice", "closed");
  await expect.poll(record).toMatch(saved("10"));
  await expect(root).toHaveAttribute("data-analytics", "off");
  await page.reload();
  await waitForState(root, "ready");
  await expect(root).toHaveAttribute("data-consent-notice", "closed");
});

test("an older no to Shows what people like is never asked about again", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "rk_consent", value: "v2.2026-12-12.10", url: baseURL! }]);
  await openApp(page, "/feed", "preserve");
  await expect(pageRoot(page)).toHaveAttribute("data-errors", "on");
  await expect(pageRoot(page)).toHaveAttribute("data-consent-notice", "closed");
});

test("only page visits with stale consent expire the cookie", async ({ request }) => {
  for (const cookie of ["", "rk_consent=v2.2026-12-12.11", "rk_consent=v1.2026-11-30"]) {
    for (const path of ["/robots.txt", "/sitemap.xml", "/health", "/api/auth/get-session", "/feed"]) {
      const response = await request.get(path, { headers: cookie ? { cookie } : {} });
      expect(response.ok(), path).toBe(true);
      const cookies = response.headersArray().filter(({ name }) => name.toLowerCase() === "set-cookie");
      if (path === "/feed" && cookie.startsWith("rk_consent=v1.")) {
        expect(cookies.some(({ value }) => /^rk_consent=;.*Max-Age=0/i.test(value))).toBe(true);
      } else {
        expect(cookies, path).toEqual([]);
      }
    }
  }
});

test("on a public page the notice waits in the corner while the page stays open to read and press", async ({
  page,
  context,
}) => {
  const sent = await catchPostHog(context);
  await plugInPad(page);
  await openApp(page, "/", "unset");
  const root = pageRoot(page),
    notice = page.locator(".notice");
  const button = (name: string) => notice.getByRole("button", { name, exact: true });
  await waitForState(notice, "ask");
  await expect(page.locator(".dim")).toHaveCount(0);
  const { width, height } = page.viewportSize()!,
    box = (await notice.boundingBox())!;
  expect(box.width).toBeLessThanOrEqual(420);
  if (height > width) expect(box.height).toBeLessThanOrEqual(height / 3);
  expect(box.y + box.height).toBeLessThanOrEqual(height);
  // Nothing on the page is held back: the headline is in sight, and a link can be pressed.
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport({ ratio: 1 });
  // On a computer Play, the page's main button, is clear of the card, down to a small laptop's window.
  if (width >= 1000) {
    for (const size of [
      { width: 1024, height: 640 },
      { width: 1280, height: 633 },
      { width: 1440, height: 780 },
      { width, height },
    ]) {
      await page.setViewportSize(size);
      const play = (await page.locator("[data-pick]").getByRole("link").boundingBox())!,
        card = (await notice.boundingBox())!;
      expect(play.y + play.height, JSON.stringify(size)).toBeLessThanOrEqual(size.height);
      expect(card.x + card.width, JSON.stringify(size)).toBeLessThanOrEqual(play.x);
    }
  }
  await button(words.cookies.choose).click();
  await button(words.cookies.keep).click();
  await waitForState(notice, "keep");
  await page.keyboard.press("Escape");
  await waitForState(notice, "choices");
  await expect(button(words.cookies.save)).toBeFocused();
  await button(words.cookies.keep).click();
  await waitForState(notice, "keep");
  await pressPad(page, PAD.b);
  await waitForState(notice, "choices");
  await expect(page).toHaveURL("/");
  // Every link of the foot can be scrolled out from under the card, and a press reaches it.
  for (const link of await page.locator("footer").getByRole("link").all()) {
    await link.focus();
    // WebKit scrolls to what has the focus a moment after it gets it.
    await expect
      .poll(async () => {
        const at = (await link.boundingBox())!,
          card = (await notice.boundingBox())!;
        return at.y + at.height <= card.y || at.x + at.width <= card.x;
      })
      .toBe(true);
  }
  await page.locator("footer").getByRole("link", { name: "Terms" }).click();
  await expect(page).toHaveURL("/terms");
  await waitForState(notice, "choices");
  await expect(root).toHaveAttribute("data-analytics", "off");
  expect(sent).toEqual([]);
  await notice.getByRole("switch").last().click();
  await button(words.cookies.save).click();
  await expect(root).toHaveAttribute("data-consent-notice", "closed");
  await expect
    .poll(async () => (await context.cookies()).find(cookie => cookie.name === "rk_consent")?.value)
    .toMatch(saved("01"));
  await expect(root).toHaveAttribute("data-analytics", "on");
});

test("Yes and No thanks each answer in one press, and a browser that keeps no cookies can still say no", async ({
  page,
  context,
}) => {
  await catchPostHog(context);
  const root = pageRoot(page),
    notice = page.locator(".notice"),
    record = async () => (await context.cookies()).find(cookie => cookie.name === "rk_consent")?.value;
  for (const [name, choices, state] of [
    [words.cookies.no, "00", "off"],
    [words.cookies.yes, "11", "on"],
  ] as const) {
    await openApp(page, "/feed", "unset");
    await waitForState(notice, "ask");
    await notice.getByRole("button", { name, exact: true }).click();
    await expect(root).toHaveAttribute("data-consent-notice", "closed");
    await expect.poll(record).toMatch(saved(choices));
    await expect(root).toHaveAttribute("data-analytics", state);
    await expect(root).toHaveAttribute("data-errors", state);
  }
  await page.addInitScript(() => {
    Object.defineProperty(document, "cookie", { configurable: true, get: () => "", set: () => undefined });
  });
  await openApp(page, "/feed", "unset");
  await waitForState(notice, "ask");
  await notice.getByRole("button", { name: words.cookies.no, exact: true }).click();
  await expect(root).toHaveAttribute("data-consent-notice", "closed");
  await expect(root).toHaveAttribute("data-analytics", "off");
  // Nor is it asked again on the next page.
  await page.getByRole("button", { name: "Search", exact: true }).first().click();
  await expect(page).toHaveURL(/\/search/);
  await waitForState(root, "ready");
  await expect(root).toHaveAttribute("data-consent-notice", "closed");
});
