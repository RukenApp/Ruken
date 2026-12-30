// The new Home, where the catalogue test cannot see: Play is on the first screen, a press on it asks a visitor to sign in,
// and the clip moves only for someone who wants it to.
import { expect, test, type Page } from "@playwright/test";
import { layoutProblems } from "../support/layout.ts";
import { PAD, plugInPad, pressPad } from "../support/pad.ts";
import { storyHasSettled, storyPath, tabKey } from "./support/story.ts";

const PHONE = [360, 640] as const,
  SIDEWAYS = [844, 390] as const,
  TABLET = [820, 1180] as const,
  COMPUTER = [1440, 900] as const;
const SIZES = [PHONE, SIDEWAYS, TABLET, COMPUTER];

async function open(page: Page, name: string, [width, height]: readonly [number, number]) {
  await page.setViewportSize({ width, height });
  await page.goto(storyPath("pages-home--" + name));
  await storyHasSettled(page);
}
const home = (page: Page) => page.locator("[data-home]");
const play = (page: Page) => home(page).getByRole("link", { name: "Play", exact: true });
const clip = (page: Page) => page.locator("[data-clip]");
const card = (page: Page) => page.getByRole("dialog", { name: "Sign in first" });
/** The words on every blue button in the window, whole or in part. */
const blue = (page: Page) =>
  page.locator("a, button").evaluateAll(all =>
    all
      .filter(el => {
        const box = el.getBoundingClientRect();
        return (
          el.checkVisibility() &&
          box.top < innerHeight &&
          box.bottom > 0 &&
          getComputedStyle(el).backgroundColor === "rgb(0, 110, 184)"
        );
      })
      .map(el => el.textContent!.trim()),
  );

for (const size of SIZES) {
  test(`the first screen has one blue button, whole, at ${size.join("x")}`, async ({ page }) => {
    await open(page, "picked-today", size);
    await expect(play(page)).toBeInViewport({ ratio: 1 });
    await expect(play(page)).toHaveAttribute("href", "/play/floor-fifty");
    expect(await blue(page)).toEqual(["Play"]);
    await open(page, "no-game", size);
    const watch = home(page).getByRole("link", { name: "Watch the feed" });
    await expect(watch).toBeInViewport({ ratio: 1 });
    await expect(watch).toHaveAttribute("href", "/feed");
    expect(await blue(page)).toEqual(["Watch the feed"]);
    await expect(clip(page)).toHaveCount(0);
  });

  test(`no control of Home's is covered when it takes the focus at ${size.join("x")}`, async ({ page }) => {
    await open(page, "picked-today", size);
    for (const key of [tabKey(page), tabKey(page).replace("Tab", "Shift+Tab")]) {
      const seen: string[] = [],
        hidden: string[] = [];
      for (let i = 0; i < 30; i++) {
        await page.keyboard.press(key);
        const at = await page.evaluate(() => {
          const el = document.activeElement!,
            box = el.getBoundingClientRect(),
            row = document.querySelector("header.top")!;
          if (!el.closest("[data-home]")) return null;
          return {
            name: el.textContent!.trim() || el.getAttribute("aria-label")!,
            hidden: box.top < row.getBoundingClientRect().bottom - 1 || box.bottom > innerHeight + 1,
          };
        });
        if (at) (at.hidden ? hidden : seen).push(at.name);
      }
      expect(seen, key).toEqual(expect.arrayContaining(["Play", "How we choose", "Send your game in"]));
      expect(hidden, key).toEqual([]);
    }
  });
}

test("Play asks a visitor to sign in, says what it costs, and gives the focus back", async ({ page }) => {
  await open(page, "picked-today", COMPUTER);
  await play(page).click();
  await expect(card(page)).toBeVisible();
  await expect(card(page)).toContainText("Free until launch, then $9.99 a month.");
  await page.keyboard.press("Escape");
  await expect(card(page)).toBeHidden();
  await expect(play(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(card(page)).toBeVisible();
  for (const [button, path] of [
    ["Sign in", "/sign-in"],
    ["Make an account", "/sign-up"],
  ] as const) {
    if (await card(page).isHidden()) await play(page).click();
    // The catalogue has no such page, so this answers for it. That the browser lands there, with the way back to the game, is what
    // counts. Only then can the story open again: WebKit refuses to while the browser is still on its way.
    await page.route(
      url => url.pathname === path,
      route => route.fulfill({ contentType: "text/html", body: button }),
    );
    await card(page).getByRole("button", { name: button, exact: true }).click();
    await page.waitForURL(url => url.pathname === path);
    expect(new URL(page.url()).searchParams.get("next")).toBe("/play/floor-fifty");
    await open(page, "picked-today", COMPUTER);
  }
});

test("a gamepad's first press lands on Play, A opens the card and B closes it", async ({ page }) => {
  await plugInPad(page);
  await open(page, "picked-today", COMPUTER);
  await pressPad(page, PAD.right);
  await expect(play(page)).toBeFocused();
  await pressPad(page, PAD.a);
  await expect(card(page)).toBeVisible();
  await pressPad(page, PAD.b);
  await expect(card(page)).toBeHidden();
  await expect(play(page)).toBeFocused();
});

test("the clip starts by itself without its sound, and Pause stops it", async ({ page }) => {
  await open(page, "picked-today", COMPUTER);
  await expect(clip(page)).toHaveAttribute("data-clip", "player");
  const video = clip(page).locator("video");
  await expect(video).toHaveJSProperty("muted", true);
  await clip(page).getByRole("button", { name: "Pause" }).click();
  await expect(video).toHaveJSProperty("paused", true);
});

test("the clip shows its picture without the bars it was filmed with, and its controls stay whole", async ({
  page,
}) => {
  for (const size of SIZES) {
    await open(page, "picked-today", size);
    await expect(clip(page)).toHaveAttribute("data-clip", "player");
    const box = (await clip(page).boundingBox())!,
      video = (await clip(page).locator("video").boundingBox())!;
    expect(box.width / box.height).toBeCloseTo(1280 / 648, 1);
    expect(video.height).toBeCloseTo(box.height, 0);
    const pause = (await clip(page).getByRole("button", { name: "Pause" }).boundingBox())!;
    expect(pause.y + pause.height).toBeLessThan(box.y + box.height);
  }
});

test("with less motion the clip waits for a press, and nothing moves on the page when it comes", async ({ page }) => {
  const videos: string[] = [];
  page.on("request", request => {
    if (request.url().includes(".mp4")) videos.push(request.url());
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "picked-today", PHONE);
  await expect(clip(page)).toHaveAttribute("data-clip", "asks");
  await expect(clip(page).getByRole("img", { name: "A clip of Floor Fifty being played" })).toBeVisible();
  await expect(clip(page).locator("video")).toHaveCount(0);
  expect(videos).toEqual([]);
  const before = await clip(page).boundingBox(),
    button = await play(page).boundingBox();
  await clip(page).getByRole("button", { name: "Play the clip" }).press("Enter");
  await expect(clip(page)).toHaveAttribute("data-clip", "player");
  await expect(clip(page).getByRole("button", { name: "Pause" })).toBeVisible();
  expect([await clip(page).boundingBox(), await play(page).boundingBox()]).toEqual([before, button]);
  // The button a person pressed is gone, so the next key goes on from the clip.
  await page.keyboard.press(tabKey(page));
  expect(await clip(page).evaluate(box => box.contains(document.activeElement))).toBe(true);
});

test("the maker's pictures show beside the game on a computer, and a phone held upright never fetches them", async ({
  page,
}) => {
  const fetched = new Set<string>();
  page.on("request", request => fetched.add(new URL(request.url()).pathname));
  const pictures = page.locator("[data-pick] .stills img");
  await open(page, "our-pick-with-pictures", PHONE);
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect(home(page).getByText("Got a controller?")).toBeInViewport();
  await expect(pictures).toHaveCount(3);
  await expect(pictures.first()).toBeHidden();
  const files = await pictures.evaluateAll(all => all.map(img => new URL((img as HTMLImageElement).src).pathname));
  expect(files.filter(file => fetched.has(file))).toEqual([]);
  await open(page, "our-pick-with-pictures", COMPUTER);
  for (const picture of await pictures.all()) {
    await picture.scrollIntoViewIfNeeded();
    await expect(picture).toBeVisible();
  }
  await expect.poll(() => files.filter(file => !fetched.has(file))).toEqual([]);
});

test("nobody can press the eight games that are coming", async ({ page }) => {
  await open(page, "picked-today", COMPUTER);
  const tiles = home(page).getByRole("listitem");
  await expect(tiles).toHaveCount(8);
  await expect(tiles.locator("a, button, [tabindex]")).toHaveCount(0);
  for (const tile of await tiles.all()) await expect(tile).toContainText("Coming soon");
});

for (const name of ["picked-today", "with-why-we-picked-it", "no-game"])
  for (const size of [PHONE, SIDEWAYS])
    test(`words at twice their size still fit: ${name} at ${size.join("x")}`, async ({ page }) => {
      await open(page, name, size);
      await page.addStyleTag({ content: "html { font-size: 200% !important }" });
      await expect(page.locator("html")).toHaveCSS("font-size", "32px");
      expect(await layoutProblems(page)).toEqual([]);
    });
