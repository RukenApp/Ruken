import { expect, test } from "@playwright/test";
import { words as legal } from "../../src/lib/words/legal/en.ts";
import { words } from "../../src/lib/words/en.ts";
import { PAD, plugInPad, pressPad } from "../support/pad.ts";
import { openApp, pageRoot } from "../support/phone.ts";
import { catchPostHog } from "../support/stand-ins.ts";
import { waitForState } from "../support/wait.ts";

test("the first-visit cookie notice saves choices, preserves focus across What always stays, and gates telemetry", async ({ page, context }) => {
  const sent = await catchPostHog(context);
  await plugInPad(page);
  await openApp(page, "/feed", "unset");
  const root = pageRoot(page);
  const notice = page.locator(".notice");
  const button = (name: string) => notice.getByRole("button", { name, exact: true });
  const switches = notice.getByRole("switch");
  await expect(root).toHaveAttribute("data-consent-notice", "open");
  await waitForState(notice, "choices");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(notice).toBeVisible();
  await expect(switches).toHaveCount(2);
  for (const control of await switches.all()) await expect(control).not.toBeChecked();
  await button(words.language.button + " " + words.language.name).click();
  await page.getByRole("button", { name: words.language.name, exact: true }).click();
  expect((await context.cookies()).find((cookie) => cookie.name === "rk_lang")?.value).toBe(words.locale);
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
  expect((await context.cookies()).find((cookie) => cookie.name === "rk_consent")?.value).toMatch(/^v2\.\d{4}-\d{2}-\d{2}\.01$/);
  await expect(root).toHaveAttribute("data-analytics", "on");
  await expect(root).toHaveAttribute("data-errors", "off");
  await page.reload();
  await waitForState(root, "ready");
  await waitForState(page.locator("[data-current=true] .clip"), "playing");
  await expect(root).toHaveAttribute("data-analytics", "on");
  await expect(root).toHaveAttribute("data-errors", "off");
  await expect(root).toHaveAttribute("data-consent-notice", "closed");

  await openApp(page, "/sign-in", "v1");
  await waitForState(notice, "choices");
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
  await waitForState(notice, "choices");
  await notice.getByRole("switch").first().click();
  await notice.getByRole("switch").last().click();
  await notice.getByRole("button", { name: words.cookies.save, exact: true }).click();
  await expect(root).toHaveAttribute("data-consent-notice", "closed");
  expect((await context.cookies()).find((cookie) => cookie.name === "rk_consent")).toMatchObject({
    value: expect.stringMatching(/^v2\.\d{4}-\d{2}-\d{2}\.11$/),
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
  expect((await context.cookies()).find((cookie) => cookie.name === "rk_consent")).toMatchObject({
    value: expect.stringMatching(/^v2\.\d{4}-\d{2}-\d{2}\.10$/),
    httpOnly: false,
  });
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
