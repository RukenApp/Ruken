// About, the changelog and the Press kit in the built app (public pages spec, Unit 6; public.html #about and #press), at every layout.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { shown } from "../../src/features/pages/company/colours.ts";
import { changes, days, dayText, OLD_POSTS, OPENED } from "../../src/features/pages/changelog/changes.ts";
import { words as log } from "../../src/lib/words/changelog/en.ts";
import { fileOf, screens, TAKEN } from "../../src/features/pages/company/screens.ts";
import { words as w } from "../../src/lib/words/company/en.ts";
import { SUBSTACK } from "../../src/features/pages/socials.ts";
import { words as frame } from "../../src/lib/words/public/en.ts";
import { focused, layoutProblems } from "../support/layout.ts";
import { PAD, plugInPad, pressPad } from "../support/pad.ts";
import { openApp, tabKey } from "../support/phone.ts";
import { player } from "../support/playing.ts";
import { pageHasSettled } from "../support/wait.ts";

const ABOUT = "/about",
  CHANGELOG = "/changelog",
  PRESS = "/press";
const PAGES = [
  [ABOUT, w.about.headline],
  [CHANGELOG, log.title],
  [PRESS, w.press.headline],
] as const;
const body = (page: Page) => page.locator("#the-page");
const heading = (page: Page, name: string) => page.getByRole("heading", { level: 1, name, exact: true });
const link = (page: Page, name: string) => body(page).getByRole("link", { name, exact: true });

/** Opens a page, and checks what each of them has: one h1, a frame that keeps it private, and its own name in search. */
async function open(page: Page, path: string, title: string) {
  const response = await page.request.get(path);
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toBe("private, no-store");
  await openApp(page, path);
  await expect(page).toHaveTitle(title);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://ruken.io" + path);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", "https://ruken.io" + path);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("main")).toHaveCount(1);
  expect(await layoutProblems(page)).toEqual([]);
}
async function picturesLoad(page: Page) {
  const pictures = await body(page).locator("img").all();
  expect(pictures.length).toBeGreaterThan(0);
  for (const picture of pictures) {
    await picture.scrollIntoViewIfNeeded();
    await expect
      .poll(() => picture.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
      .toBe(true);
  }
}
/** Presses a link, and gets the very file that is in `folder`. */
async function keeps(page: Page, name: string, file: string, folder: string) {
  const [download] = await Promise.all([page.waitForEvent("download"), link(page, name).click()]);
  expect(download.suggestedFilename()).toBe(file);
  expect(readFileSync(await download.path()).equals(readFileSync(folder + file)), file).toBe(true);
}
/** Keeps what the page copies on its body, where a test can read it in every browser. */
const catchCopies = (page: Page) =>
  page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text: string) => {
          document.body.dataset.copied = text;
        },
      },
    });
  });

test("a stranger reads what Ruken is on About's own page, and goes to see the games", async ({ page }) => {
  await open(page, ABOUT, w.about.title);
  await expect(heading(page, w.about.headline)).toBeVisible();
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /^https:\/\/ruken\.io\/.+\.jpg$/);
  await expect(body(page).locator("h2")).toHaveText([
    w.about.anyone,
    w.about.picky,
    w.about.who,
    w.about.never,
    w.about.open,
    w.about.close,
  ]);
  await expect(body(page).getByText(w.about.ages, { exact: true })).toBeVisible();
  await expect(body(page).getByText(w.looks.person)).toHaveCount(1);
  await expect(body(page).locator("ul li")).toHaveText([...w.about.nevers]);
  await expect(link(page, w.about.seeCode)).toHaveAttribute("href", w.about.github);
  await expect(link(page, w.join)).toHaveAttribute("href", "/join");
  await picturesLoad(page);
  const games = await link(page, w.see).evaluateAll(all => all.map(a => a.getAttribute("href")));
  expect(games).toEqual(["/feed", "/feed"]);
  await link(page, w.see).first().click();
  await expect(page).toHaveURL("/feed");
});

test("a reader sees what changed on Ruken, day by day, and follows a link under a change", async ({ page }) => {
  await open(page, CHANGELOG, log.title + " - Ruken");
  await expect(heading(page, log.title)).toBeVisible();
  await expect(body(page).locator("h2")).toHaveText(days.map(({ on }) => dayText(on, "en")));
  await expect(body(page).locator("h3")).toHaveText(changes.map(({ id }) => log.changes[id].title));
  await expect(body(page).locator("li > p")).toHaveText(changes.map(({ id }) => log.changes[id].line));
  await expect(body(page).locator("li > span")).toHaveText(changes.map(({ kind }) => log.kinds[kind]));
  await expect(link(page, w.see)).toHaveAttribute("href", "/feed");
  await expect(link(page, log.newsletter)).toHaveAttribute("href", SUBSTACK);
  for (const { way } of changes) if (way) await expect(link(page, log.ways[way.says])).toHaveAttribute("href", way.to);
  await link(page, log.ways.contact).click();
  await expect(page).toHaveURL("/contact");
});

test("a link to the old News page, or to a post on it, opens the changelog where that is told", async ({ page }) => {
  await openApp(page, "/news");
  await expect(page).toHaveURL(CHANGELOG);
  await expect(heading(page, log.title)).toBeVisible();
  for (const [post, change] of Object.entries(OLD_POSTS)) {
    await openApp(page, "/news/" + post);
    await expect(page).toHaveURL(CHANGELOG + "#" + change);
    await expect(
      body(page)
        .locator("#" + change)
        .locator("h3"),
    ).toBeInViewport({ ratio: 1 });
  }
  expect((await page.request.get("/news", { maxRedirects: 0 })).status()).toBe(308);
  // A link may name the language to read it in, as search engines kept them.
  for (const [old, now] of [
    ["/news?lang=es", CHANGELOG + "?lang=es"],
    ["/news/studio?lang=es", CHANGELOG + "?lang=es#studio"],
  ] as const)
    expect((await page.request.get(old, { maxRedirects: 0 })).headers()["location"]).toBe(now);
  expect((await page.request.get("/news/no-such-post")).status()).toBe(404);
});

test("a reporter copies the paragraph about Ruken and downloads each logo", async ({ page }) => {
  await catchCopies(page);
  await open(page, PRESS, w.press.title);
  await expect(body(page).locator("h2")).toHaveText([
    w.press.short,
    w.press.know,
    w.press.logo,
    w.press.colours,
    w.press.screens,
  ]);
  await expect(body(page).locator("dd")).toHaveText([
    w.press.facts.name.text,
    w.press.facts.where.text,
    dayText(OPENED, "en"),
    w.press.facts.first.text,
    w.press.facts.age.text,
    w.looks.person,
    w.press.facts.price.text,
  ]);
  await body(page).getByRole("button", { name: w.press.copy, exact: true }).click();
  await expect(page.locator("body")).toHaveAttribute("data-copied", w.press.paragraph);
  await expect(body(page).locator("button.copy")).toHaveAttribute("data-state", "copied");
  await picturesLoad(page);
  for (const [name, file] of [
    [w.press.logos.white.get, "ruken-logo-white.svg"],
    [w.press.logos.green.get, "ruken-logo-green.svg"],
    [w.press.logos.icon.get, "ruken-icon.png"],
  ] as const) {
    await keeps(page, name, file, "src/features/pages/company/art/");
  }
  await expect(page).toHaveURL(PRESS);
});

// Apart from the logos: Chromium stops a page's downloads after ten, with no person there to allow more.
test("a reporter downloads every picture of Ruken, and sees the day they were taken", async ({ page }) => {
  await openApp(page, PRESS);
  await expect(body(page).getByText(w.press.taken(dayText(TAKEN, "en")), { exact: true })).toBeVisible();
  for (const name of screens) {
    await expect(body(page).getByRole("img", { name: w.press.shots[name].alt, exact: true })).toBeVisible();
    await keeps(page, w.press.shots[name].line, fileOf(name), "static/press/");
  }
  await expect(page).toHaveURL(PRESS);
});

test("the Press kit's colours are the ones Ruken is drawn in", async ({ page }) => {
  await openApp(page, PRESS);
  const tokens = readFileSync("src/lib/ui/tokens.css", "utf8");
  const colours = await body(page)
    .locator("li:has(code)")
    .evaluateAll(all =>
      all.map(li => ({
        code: li.querySelector("code")!.textContent,
        drawn: getComputedStyle(li.querySelector("i")!).backgroundColor,
      })),
    );
  expect(colours).toHaveLength(shown.length);
  for (const [at, name] of shown.entries()) {
    const { code, drawn } = colours[at]!;
    expect(tokens).toContain(`--${name}: ${code};`);
    expect(drawn, name).toBe(
      await page.evaluate(token => {
        const probe = document.body.appendChild(document.createElement("i"));
        probe.style.color = `var(--${token})`;
        const colour = getComputedStyle(probe).color;
        probe.remove();
        return colour;
      }, name),
    );
  }
});

test("keys reach everything on About, the changelog and the Press kit, and nothing hides under a bar", async ({
  page,
}) => {
  for (const [path] of PAGES) {
    await openApp(page, path);
    await pageHasSettled(page);
    const names = (await body(page).locator("a, button").allTextContents()).map(name => name.trim());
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

test("a gamepad's first press lands on each blue button, and Choose copies the Press kit's paragraph", async ({
  page,
}) => {
  await plugInPad(page);
  await catchCopies(page);
  for (const [path] of PAGES) {
    await openApp(page, path);
    await pageHasSettled(page);
    await pressPad(page, PAD.down);
    await expect(body(page).locator("[data-pad-first]")).toBeFocused();
  }
  await pressPad(page, PAD.a);
  await expect(page.locator("body")).toHaveAttribute("data-copied", w.press.paragraph);
});

test("the blue button of About, the changelog and the Press kit is on the first screen at every size", async ({
  page,
}) => {
  const own = page.viewportSize()!;
  for (const [path] of PAGES) {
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

test("a member reads About, the changelog and the Press kit, and goes back to the feed", async ({ page }) => {
  const account = await player(page);
  try {
    for (const [path, name] of PAGES) {
      await openApp(page, path);
      await expect(heading(page, name)).toBeVisible();
      for (const way of [frame.join.signIn, w.join])
        await expect(page.getByRole("link", { name: way, exact: true })).toHaveCount(0);
      const menu = page.getByRole("button", { name: frame.menu.open, exact: true });
      if (await menu.isVisible()) await menu.click();
      const here = page
        .getByRole("navigation", { name: frame.menu.name, exact: true })
        .locator('[aria-current="page"]');
      await expect(here).toHaveAttribute("href", path);
      await page.getByRole("link", { name: frame.back, exact: true }).click();
      await expect(page).toHaveURL("/feed");
    }
  } finally {
    await account.cleanup();
  }
});

test("every link on About, the changelog and the Press kit goes somewhere", async ({ page }) => {
  for (const path of [ABOUT, CHANGELOG, PRESS]) {
    await openApp(page, path);
    const links = await body(page)
      .locator("a")
      .evaluateAll(all => all.map(a => (a as HTMLAnchorElement).href));
    expect(links.length).toBeGreaterThan(1);
    const here = new URL(page.url()).origin;
    for (const href of new Set(links)) {
      // Ruken's code and its newsletter are the links away from the site.
      if (new URL(href).origin !== here) expect([w.about.github, SUBSTACK]).toContain(href);
      else expect((await page.request.get(href)).ok(), href).toBe(true);
    }
  }
});

test("About, the changelog and the Press kit still fit a phone with words at twice their size", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  for (const [path] of PAGES) {
    await openApp(page, path);
    await page.addStyleTag({ content: "html { font-size: 200% !important }" });
    await expect(page.locator("html")).toHaveCSS("font-size", "32px");
    expect(await layoutProblems(page), path).toEqual([]);
  }
});
