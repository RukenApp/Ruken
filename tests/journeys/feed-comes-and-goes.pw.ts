// What an iPhone showed when the feed goes and comes back (2026-12-30): Safari drops a clip with its page while the rest of the
// page is still on screen, starts it over on the way back, and moves the blur of glass by as far as a shadow round it reaches.
import { expect, test, type Page } from "@playwright/test";
import { words } from "../../src/lib/words/en.ts";
import { openApp } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";

const clip = (page: Page) => page.locator("[data-current=true] .clip");
/** Seconds into the clip. */
const time = (page: Page) =>
  clip(page)
    .locator("video")
    .evaluate((video: HTMLVideoElement) => video.currentTime);
/**
 * Opens the feed with its clip under way. About once in 80 opens WebKit on Linux says a clip plays, with all of it there, while its
 * clock never starts (docs/superpowers/flaky/2027-01-01-clip-clock-stands-still-webkit.md). Only that is opened again, once.
 */
async function openMoving(page: Page) {
  for (const last of [false, true]) {
    await openApp(page);
    await waitForState(clip(page), "playing");
    const moves = expect.poll(() => time(page), last ? {} : { timeout: 4000 }).toBeGreaterThan(0.1);
    if (last) return moves;
    if (
      await moves.then(
        () => true,
        () => false,
      )
    )
      return;
  }
}

test("the feed's clip leaves its last frame while the next page comes, and goes on from there on the way back", async ({
  page,
}) => {
  await openMoving(page);
  const slug = await page.locator("[data-current=true]").getAttribute("data-slug");
  await page.evaluate(() => {
    const seen = ((window as unknown as { seen: string[] }).seen = []) as string[];
    new MutationObserver(all => {
      for (const { addedNodes } of all)
        for (const node of addedNodes)
          if (node instanceof HTMLCanvasElement) {
            const video = node.previousElementSibling!.getBoundingClientRect(),
              box = node.getBoundingClientRect();
            const [, , , solid] = node.getContext("2d")!.getImageData(node.width >> 1, node.height >> 1, 1, 1).data;
            seen.push(
              [
                solid,
                video.x === box.x,
                video.y === box.y,
                video.width === box.width,
                video.height === box.height,
              ].join(),
            );
          }
    }).observe(document.body, { childList: true, subtree: true });
  });
  await expect.poll(() => time(page)).toBeGreaterThan(1);
  await page.getByRole("button", { name: words.common.search, exact: true }).click();
  await expect(page).toHaveURL(/\/search$/);
  await expect(page.getByRole("searchbox")).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual([
    "255,true,true,true,true",
  ]);
  const started = page.evaluate(
    () =>
      new Promise<number>(done =>
        document.addEventListener("playing", ({ target }) => done((target as HTMLVideoElement).currentTime), {
          capture: true,
          once: true,
        }),
      ),
  );
  await page.goBack();
  await expect(page.locator("[data-current=true]")).toHaveAttribute("data-slug", slug!);
  expect(await started, "the clip goes on").toBeGreaterThan(0.9);
  await waitForState(clip(page), "playing");
  await expect(clip(page).locator("canvas"), "the clip itself shows again").toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen), "over the clip until then").toEqual(
    Array(2).fill("255,true,true,true,true"),
  );
});

test("nothing with glass has a shadow outside itself, which would move its blur on an iPhone", async ({ page }) => {
  await openApp(page);
  await waitForState(clip(page), "playing");
  const outside = await page.evaluate(() =>
    [...document.querySelectorAll("*")]
      .map(el => ({ el, style: getComputedStyle(el) }))
      .filter(({ style }) => style.backdropFilter !== "none")
      // Each shadow's colour comes first, so a comma before "rgb" begins the next one.
      .map(({ el, style }) => ({
        name: el.className,
        out: style.boxShadow.split(/,\s*(?=rgb)/).some(shadow => shadow !== "none" && !shadow.includes("inset")),
      })),
  );
  expect(outside.length, "glass on the feed").toBeGreaterThan(3);
  expect(outside.filter(({ out }) => out)).toEqual([]);
});

test("sideways, the phone number's hint fits its box", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await openApp(page, "/sign-in");
  const phone = page.locator('dialog[open] input[type="tel"]');
  await expect(phone).toBeVisible();
  const { hint, box, font } = await phone.evaluate((input: HTMLInputElement) => {
    const pen = document.createElement("canvas").getContext("2d")!;
    pen.font = getComputedStyle(input, "::placeholder").font;
    return { font: pen.font, hint: pen.measureText(input.placeholder).width, box: input.clientWidth };
  });
  expect(font, "the hint's own letters were measured").not.toBe("10px sans-serif");
  expect(hint + 8).toBeLessThan(box);
});
