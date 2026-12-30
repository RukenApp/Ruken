import { expect, test, type Page } from "@playwright/test";
import { openApp } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

/** Opens a page and keeps one more stylesheet on its way, as the first seconds of a visit have while the other rooms load
 *  ahead. WebKit then refuses the focus to what was shut away a moment ago. Storybook reads the layout by itself after
 *  every change, which hides that, so this is a journey. */
async function openWithStylesOnTheWay(page: Page, path: string) {
  await openApp(page, path);
  await page.route("**/on-its-way.css", () => {
    /* It never comes. */
  });
  const asked = page.waitForRequest("**/on-its-way.css");
  await page.evaluate(() => {
    document.head.append(Object.assign(document.createElement("link"), { rel: "stylesheet", href: "/on-its-way.css" }));
  });
  await asked;
}

test("a card gives the focus back to the button that opened it while styles are on their way", async ({ page }) => {
  await openWithStylesOnTheWay(page, "/@test-player-one");
  const more = button(page, "More");
  await more.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(more).toBeFocused();
});

test("a card over the picture viewer, then the viewer, give the focus back while styles are on their way", async ({
  page,
}) => {
  await openWithStylesOnTheWay(page, "/g/test-orbit-hop");
  const opener = page.getByRole("button", { name: /^Picture / }).first();
  await opener.focus();
  await page.keyboard.press("Enter");
  const viewer = page.getByRole("dialog", { name: "Pictures and videos" });
  await waitForState(viewer, "picture");
  const share = viewer.getByRole("button", { name: "Share", exact: true });
  await share.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: /Share Test Orbit Hop/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(share).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();
});
