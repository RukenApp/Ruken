// The pages that moved into the public pages' frame, opened in the built app: the stories draw in the browser only, and
// a page that fails on the server passes all of them.
import { expect, test, type Page } from "@playwright/test";
import { words } from "../../src/lib/words/en.ts";
import { words as help } from "../../src/lib/words/help/en.ts";
import { words as rules } from "../../src/lib/words/rules/en.ts";
import { words as legal } from "../../src/lib/words/legal/en.ts";
import { words as maker } from "../../src/lib/words/maker/en.ts";
import { words as frame } from "../../src/lib/words/public/en.ts";
import { layoutProblems } from "../support/layout.ts";
import { articleOf, legalText, textOf } from "../support/page-text.ts";
import { pageRoot, presetConsent } from "../support/phone.ts";
import { player } from "../support/playing.ts";
import { waitForState } from "../support/wait.ts";

const GUIDE = "/help/get-your-game-on-ruken";
/** The same app over a database that is down (playwright.config.ts). */
const DATABASE_DOWN = "http://localhost:4174";
const PAGES = [
  ["/terms", 200, legal.terms.title],
  ["/rules", 200, rules.title],
  ["/privacy", 200, legal.privacy.title],
  ["/cookies", 200, legal.cookiePage.title],
  ["/legal/maker-agreement", 200, maker.studio.deal],
  ["/help", 200, help.title],
  ["/help/topic/making", 200, help.topics.making],
  [GUIDE, 200, help.answers["get-your-game-on-ruken"].title],
  ["/help/github?from=" + GUIDE, 200, help.answers.github.title],
  ["/help/how-the-feed-works", 200, help.answers["how-the-feed-works"].title],
  ["/help/not-a-page", 404, help.missing],
] as const;
/** One of each kind of page to read, Home apart: home.pw.ts has that. */
const READING = [
  "/how-we-choose",
  "/for-makers",
  "/how-makers-are-paid",
  "/about",
  "/news",
  "/news/open",
  "/press",
  "/contact",
  "/copyright",
  "/accessibility",
  "/help",
  "/help/topic/making",
  GUIDE,
  "/rules",
  "/terms",
  "/privacy",
  "/cookies",
  "/legal/maker-agreement",
];

async function openEach(page: Page, signedIn: boolean) {
  await presetConsent(page);
  for (const [path, status, title] of PAGES) {
    const answer = await page.goto(path);
    expect(answer?.status(), path).toBe(status);
    expect(answer?.headers()["cache-control"], path).toBe("private, no-store");
    await waitForState(pageRoot(page), "ready");
    await expect(page.getByRole("heading", { level: 1 }), path).toHaveText([title]);
    const inside = page.locator("main > [data-public-frame]");
    await expect(inside, path).toHaveCount(1);
    await expect(page.locator("main"), path).toHaveCount(1);
    await expect(page.locator("footer"), path).toHaveCount(1);
    await expect(page.locator("nav.menu"), path).toHaveCount(0);
    await expect(inside.locator('a[href^="/sign-in?next="]'), path).toHaveCount(signedIn ? 0 : 2);
    await expect(inside.locator("a", { hasText: frame.back }), path).toHaveCount(signedIn ? 1 : 0);
    expect(await layoutProblems(page), path).toEqual([]);
  }
}

test("Help and the legal pages open in the public frame for a visitor", async ({ page }) => {
  await openEach(page, false);
});

test("Help and the legal pages open in the public frame for a member, with the way back to the feed", async ({
  page,
}) => {
  const account = await player(page);
  try {
    await openEach(page, true);
    const back = page.getByRole("link", { name: frame.back });
    if (!(await back.isVisible())) await page.getByRole("button", { name: frame.menu.open }).click();
    await back.click();
    await expect(page).toHaveURL("/feed");
  } finally {
    await account.cleanup();
  }
});

test("the legal pages say every word they said before they moved", async ({ page }) => {
  const paid: readonly string[] = [legal.privacy.shares, legal.privacy.fans, ...legal.privacy.paid];
  for (const [path, name] of [
    ["/terms", "terms"],
    ["/privacy", "privacy"],
    ["/cookies", "cookies"],
    ["/legal/maker-agreement", "maker-agreement"],
  ] as const) {
    const answer = await page.request.get(path);
    expect(answer.status(), path).toBe(200);
    const said = articleOf(await answer.text());
    // The money here is pretend, so Privacy also says who shares a studio's money and what is kept of how someone is paid. Production has none of these.
    if (name === "privacy")
      expect(
        said.filter(line => paid.includes(line)),
        path,
      ).toEqual(paid);
    expect(
      said.filter(line => !paid.includes(line)),
      path,
    ).toEqual(legalText(name));
  }
});

test("a wrong address of a machine, the staff or a file says no more than it did", async ({ page }) => {
  const read = async (path: string) => {
    const answer = await page.request.get(path);
    expect(answer.status(), path).toBe(404);
    // A page's styles are in it, and they name the public pages' frame.
    const html = (await answer.text()).replace(/<(script|style)[\s\S]*?<\/\1>/g, "");
    expect(html, path).not.toContain("data-public-frame");
    return textOf(html);
  };
  expect(await read("/media/nothing")).toEqual([]);
  // A staff page that exists looks to a stranger like one that doesn't.
  const staff = await read("/staff/games");
  for (const path of [
    "/staff/nothing",
    "/staff/no/such/room",
    "/api/nothing",
    "/api/v1/no/such/thing",
    "/jobs/nothing",
    "/webhooks/nothing",
  ])
    expect(await read(path), path).toEqual(staff);
});

test("every page to read opens with the database down", async ({ page }) => {
  for (const path of READING) {
    const answer = await page.goto(DATABASE_DOWN + path);
    expect(answer?.status(), path).toBe(200);
    await waitForState(pageRoot(page), "ready");
    await expect(page.getByRole("heading", { level: 1 }), path).toHaveText(/\S/);
    await expect(page.locator("main > [data-public-frame]"), path).toHaveCount(1);
  }
});

test("every address in the sitemap opens as itself, with a name of its own", async ({ page }) => {
  const names = new Map<string, string>();
  for (const [, address] of (await (await page.request.get("/sitemap.xml")).text()).matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const { pathname: path, search } = new URL(address!),
      pathname = path + search,
      answer = await page.request.get(pathname, { maxRedirects: 0 }),
      html = await answer.text();
    expect(answer.status(), pathname).toBe(200);
    expect(/<link rel="canonical" href="([^"]+)"/.exec(html)?.[1], pathname).toBe(address);
    const name = /<title>([^<]+)<\/title>/.exec(html)?.[1] ?? "";
    expect(name, pathname).toMatch(/\S/);
    // Two languages can call a page the same.
    expect(names.get(name + search), pathname).toBeUndefined();
    names.set(name + search, pathname);
    if (search) expect(html, pathname).toContain(`<html lang="${new URLSearchParams(search).get("lang")}"`);
  }
  expect(names.size).toBeGreaterThan(PAGES.length);
});

test("the menu goes from one public page to the next, and closes on the way", async ({ page }) => {
  await presetConsent(page);
  await page.goto("/help");
  await waitForState(pageRoot(page), "ready");
  const inside = page.locator("[data-public-frame]"),
    menu = page.getByRole("button", { name: frame.menu.open, exact: true }),
    main = page.getByRole("navigation", { name: frame.menu.name });
  for (const [name, path, title] of [
    [frame.menu.choose, "/how-we-choose", /\S/],
    [frame.menu.makers, "/for-makers", /\S/],
    [frame.menu.help, "/help", help.title],
  ] as const) {
    // A computer always shows it.
    if (await menu.isVisible()) await menu.click();
    const link = main.getByRole("link", { name, exact: true });
    // The rest of the pages are under More.
    if (!(await link.isVisible())) await main.locator("summary", { hasText: frame.menu.more }).click();
    await link.click();
    await expect(page).toHaveURL(path);
    await waitForState(pageRoot(page), "ready");
    await waitForState(inside, "closed");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  }
});

test.describe("before any script runs", () => {
  test.use({ javaScriptEnabled: false });
  test("a page to read has its words and its links", async ({ page }) => {
    for (const path of READING) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 }), path).toBeVisible();
      await expect(page.locator("#the-page"), path).toHaveText(/\S[^]{200,}/);
      await expect(page.locator("footer").getByRole("link", { name: frame.menu.privacy }), path).toHaveAttribute(
        "href",
        "/privacy",
      );
    }
    await page.goto("/news");
    await page.locator('#the-page a[href="/news/open"]').first().click();
    await expect(page).toHaveURL("/news/open");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
  test("the app says that it needs JavaScript", async ({ page }) => {
    await page.goto("/feed");
    // Playwright's own text search passes over what is in <noscript>.
    const line = page.locator("noscript > p");
    await expect(line).toBeVisible();
    expect(await line.innerText()).toBe(words.pageBroke.script);
  });
});
