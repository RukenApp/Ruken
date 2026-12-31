// How we choose, For makers and How makers are paid in the built app (public pages spec, Units 2 and 3; public.html #choose,
// #makers and #paid), at every layout.
import { expect, test, type Page } from "@playwright/test";
import { words as makers } from "../../src/lib/words/maker/en.ts";
import { words as sentBack } from "../../src/lib/words/sentback/en.ts";
import { words as help } from "../../src/lib/words/help/en.ts";
import { words as frame } from "../../src/lib/words/public/en.ts";
import { words as w } from "../../src/lib/words/makerpages/en.ts";
import { focused, layoutProblems } from "../support/layout.ts";
import { PAD, plugInPad, pressPad } from "../support/pad.ts";
import { openApp, tabKey } from "../support/phone.ts";
import { player } from "../support/playing.ts";
import { pageHasSettled } from "../support/wait.ts";

const CHOOSE = "/how-we-choose",
  MAKERS = "/for-makers",
  PAID = "/how-makers-are-paid";
const PAGES = [CHOOSE, MAKERS, PAID];
const body = (page: Page) => page.locator("#the-page");
const heading = (page: Page, name: string) => page.getByRole("heading", { level: 1, name, exact: true });
const link = (page: Page, name: string) => body(page).getByRole("link", { name, exact: true });

test("a stranger reads how a game gets in, and why one is sent back", async ({ page }) => {
  const response = await page.request.get(CHOOSE);
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toBe("private, no-store");
  await openApp(page, CHOOSE);
  await expect(page).toHaveTitle(w.choose.title);
  await expect(heading(page, w.choose.headline)).toBeVisible();
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("main")).toHaveCount(1);
  await expect(body(page).locator("h2")).toHaveText([
    w.choose.path,
    w.choose.getsIn,
    w.choose.sentBack,
    w.choose.again,
    w.choose.tools,
    w.choose.close,
  ]);
  await expect(body(page).locator("ol b")).toHaveText(w.choose.steps.person.map(({ title }) => title));
  const { files, other_websites: websites } = sentBack.game;
  for (const note of [
    files.not_good_enough(w.yourGame),
    files.breaks,
    files.wont_start,
    files.ads,
    websites.not_listed,
  ])
    await expect(body(page).getByText(note)).toBeVisible();
  await expect(body(page).locator("u")).toHaveText(w.choose.example);
  expect(await layoutProblems(page)).toEqual([]);
  const games = await link(page, w.choose.see).evaluateAll(all => all.map(a => a.getAttribute("href")));
  expect(games).toEqual(["/feed", "/feed"]);
  await link(page, w.choose.send).click();
  await expect(page).toHaveURL(MAKERS);
  await expect(heading(page, w.makers.headline)).toBeVisible();
});

test("a maker goes from For makers to the guide", async ({ page }) => {
  const response = await page.request.get(MAKERS);
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toBe("private, no-store");
  await openApp(page, MAKERS);
  await expect(page).toHaveTitle(w.makers.title);
  await expect(body(page).locator("h2")).toHaveText([
    w.makers.decides,
    w.makers.tools,
    w.makers.yours,
    w.makers.find,
    w.makers.paid,
    w.makers.how,
    w.makers.close,
  ]);
  await expect(body(page).getByText(w.looks.person)).toHaveCount(2);
  expect(await layoutProblems(page)).toEqual([]);
  for (const picture of await body(page).locator("img").all()) {
    await picture.scrollIntoViewIfNeeded();
    await expect
      .poll(() => picture.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
      .toBe(true);
  }
  await link(page, w.makers.guide).first().click();
  await expect(page).toHaveURL("/help/get-your-game-on-ruken");
  await expect(heading(page, help.answers["get-your-game-on-ruken"].title)).toBeVisible();
});

test("a maker reads how pay works, and opens the maker agreement", async ({ page }) => {
  const response = await page.request.get(PAID);
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toBe("private, no-store");
  await openApp(page, MAKERS);
  await link(page, w.makers.seePaid).click();
  await expect(page).toHaveURL(PAID);
  await expect(page).toHaveTitle(w.paid.title);
  await expect(heading(page, w.paid.headline)).toBeVisible();
  await expect(body(page).locator("h2")).toHaveText([
    w.paid.extra.title,
    w.paid.membership.title,
    w.paid.member.title,
    w.paid.when.title,
    w.paid.asked,
    w.paid.close,
  ]);
  await expect(body(page).locator("ul b")).toHaveText(["$7.00", "$3.00", "$5.00", "$5.00", "$3.00", "$1.50", "$0.50"]);
  for (const today of [w.paid.extra.today, w.paid.membership.today])
    await expect(body(page).getByText(today, { exact: true })).toBeVisible();
  for (const [at, { ask, answer }] of w.paid.questions.entries()) {
    const said = body(page).locator("details").getByText(answer, { exact: true });
    if (at > 0) {
      await expect(said).toBeHidden();
      await body(page).locator("summary").filter({ hasText: ask }).click();
    }
    await expect(said).toBeVisible();
  }
  expect(await layoutProblems(page)).toEqual([]);
  await link(page, w.paid.agreement).click();
  await expect(page).toHaveURL("/legal/maker-agreement");
  await expect(heading(page, makers.studio.deal)).toBeVisible();
});

test("keys reach everything on each maker page, and none hides under a bar", async ({ page }) => {
  for (const path of PAGES) {
    await openApp(page, path);
    await pageHasSettled(page);
    const names = (await body(page).locator("a, summary").allTextContents()).map(name => name.trim());
    const stops = await page.locator(":is(a, button, summary):visible").count();
    for (const back of [false, true]) {
      if (back) await page.locator("footer a").last().focus();
      const seen = [];
      for (let i = 0; i <= stops; i++) {
        await page.keyboard.press(back ? tabKey(page).replace("Tab", "Shift+Tab") : tabKey(page));
        seen.push(await focused(page));
      }
      expect(
        seen.filter(({ hidden }) => hidden),
        path,
      ).toEqual([]);
      expect(
        seen
          .filter(({ inPage }) => inPage)
          .map(({ name }) => name)
          .slice(0, names.length),
        path,
      ).toEqual(back ? [...names].reverse() : names);
    }
  }
});

test("a gamepad's first press lands on the blue button, and Choose opens it", async ({ page }) => {
  await plugInPad(page);
  await openApp(page, CHOOSE);
  await pageHasSettled(page);
  await pressPad(page, PAD.down);
  await expect(link(page, w.choose.see).first()).toBeFocused();
  await pressPad(page, PAD.a);
  await expect(page).toHaveURL("/feed");
  await openApp(page, MAKERS);
  await pageHasSettled(page);
  await pressPad(page, PAD.down);
  await expect(link(page, w.makers.send).first()).toBeFocused();
  await pressPad(page, PAD.a);
  await expect(page).toHaveURL("/sign-in?next=%2Fmake");
});

test("the blue button of each maker page is on the first screen at every size", async ({ page }) => {
  const own = page.viewportSize()!;
  for (const path of PAGES) {
    await page.setViewportSize(own);
    await openApp(page, path);
    await pageHasSettled(page);
    const main = body(page).locator("[data-pad-first]");
    await expect(main).toHaveCount(1);
    await expect(main).toHaveCSS("background-color", "rgb(0, 110, 184)");
    await expect(main).toBeInViewport({ ratio: 1 });
    for (const [width, height] of [
      [1024, 640],
      [1080, 660],
      [1133, 590],
      [1024, 520],
    ] as const) {
      await page.setViewportSize({ width, height });
      await expect(main).toBeInViewport({ ratio: 1 });
    }
  }
});

test("a member reads each maker page and goes back to the feed", async ({ page }) => {
  const account = await player(page);
  try {
    for (const [path, name] of [
      [CHOOSE, w.choose.headline],
      [MAKERS, w.makers.headline],
      [PAID, w.paid.headline],
    ] as const) {
      await openApp(page, path);
      await expect(heading(page, name)).toBeVisible();
      await expect(page.getByRole("link", { name: frame.join.signIn, exact: true })).toHaveCount(0);
      const menu = page.getByRole("button", { name: frame.menu.open, exact: true });
      if (await menu.isVisible()) await menu.click();
      const here = page
        .getByRole("navigation", { name: frame.menu.name, exact: true })
        .locator('[aria-current="page"]');
      // How makers are paid has no line in the menu: For makers leads there.
      if (path === PAID) await expect(here).toHaveCount(0);
      else await expect(here).toHaveAttribute("href", path);
      await page.getByRole("link", { name: frame.back, exact: true }).click();
      await expect(page).toHaveURL("/feed");
    }
  } finally {
    await account.cleanup();
  }
});

test("every link on each maker page goes somewhere", async ({ page }) => {
  for (const path of PAGES) {
    await openApp(page, path);
    const links = await body(page)
      .locator("a")
      .evaluateAll(all => all.map(a => a.getAttribute("href")!));
    expect(links.length).toBeGreaterThan(2);
    for (const href of new Set(links)) expect((await page.request.get(href)).ok(), href).toBe(true);
  }
});

test("each maker page still fits a phone with words at twice their size", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  for (const path of PAGES) {
    await openApp(page, path);
    await page.addStyleTag({ content: "html { font-size: 200% !important }" });
    await expect(page.locator("html")).toHaveCSS("font-size", "32px");
    expect(await layoutProblems(page), path).toEqual([]);
  }
});

test("each tool a game can be made with leads to how to send one in", async ({ page }) => {
  const guides = {
    "Three.js": "web-game",
    PixiJS: "web-game",
    Godot: "godot",
    Unity: "unity",
    Unreal: "unreal",
    GameMaker: "gamemaker",
    Bevy: "bevy",
  } as const;
  expect(Object.keys(guides).sort()).toEqual([...w.makers.engines].sort());
  for (const [tool, guide] of Object.entries(guides) as [string, keyof typeof help.answers][]) {
    await openApp(page, MAKERS);
    await link(page, tool).click();
    await expect(heading(page, help.answers[guide].title)).toBeVisible();
    await expect(page).toHaveURL("/help/" + guide);
  }
});
