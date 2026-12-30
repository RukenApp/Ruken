import { expect, test } from "@playwright/test";
import { PAD, plugInPad, pressPad } from "../../support/pad.ts";
import { settingsFixture } from "../../support/settings.ts";
import { openApp } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { checkAxe } from "../inbox/check-page.ts";

test("the choice is kept on this device", async ({ page }, info) => {
  const { finish } = await settingsFixture(page, info, "761");
  try {
    await openApp(page, "/settings");
    const row = page.getByRole("button", { name: /Video quality/ });
    await expect(row).toContainText("Auto");
    await row.click();
    await expect(page).toHaveURL("/settings/video");
    const card = page.locator("[data-quality]");
    await waitForState(card, "rest");
    await checkAxe(page);
    const requests: string[] = [];
    // The app's own files, such as an icon, may still be loading. Anything else would be the choice being sent.
    page.on("request", request => {
      if (!new URL(request.url()).pathname.startsWith("/_app/immutable/")) requests.push(request.url());
    });
    await page.getByRole("radio", { name: /^Auto/ }).focus();
    await page.keyboard.press("ArrowDown");
    await waitForState(card, "saved");
    await expect(card).toHaveAttribute("data-quality", "save");
    await checkAxe(page);
    await page.keyboard.press("ArrowDown");
    const best = page.getByRole("radio", { name: /^Best/ });
    await expect(best).toBeChecked();
    await checkAxe(page);
    expect(requests).toEqual([]);
    await page.reload();
    await waitForState(card, "rest");
    await expect(best).toBeChecked();
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await expect(row).toContainText("Best");
  } finally {
    await finish();
  }
});

test("Save data plays the small size", async ({ page }, info) => {
  const { finish } = await settingsFixture(page, info, "762");
  try {
    await openApp(page, "/settings/video");
    await page.getByRole("radio", { name: /^Save data/ }).click();
    await waitForState(page.locator("[data-quality]"), "saved");
    await openApp(page, "/feed");
    const current = page.locator("[data-current=true]");
    await waitForState(current.locator(".clip"), "playing");
    await expect(current.locator("video")).toHaveAttribute("src", /\/240\.mp4$/);
    await expect(page.locator("[data-id]").nth(1).locator("video")).toHaveAttribute("preload", "none");
    // Check the active player independently of the feed's unrelated action rail and scrolling container.
    if (process.env.AXE_PATH) {
      await page.addScriptTag({ path: process.env.AXE_PATH });
      const violations = await current.locator(".clip").evaluate(async clip => {
        const { axe } = window as unknown as {
          axe: { run(root: Element, options: { runOnly: string[] }): Promise<{ violations: unknown[] }> };
        };
        return (await axe.run(clip, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] })).violations;
      });
      expect(violations).toEqual([]);
    }
    await openApp(page, "/g/test-orbit-hop");
    await expect(page.locator(".gallery > div video").first()).toHaveAttribute("src", /\/240\.mp4$/);
    await checkAxe(page);
    await page
      .getByRole("button", { name: /^Video / })
      .last()
      .click();
    const viewer = page.getByRole("dialog", { name: "Pictures and videos" });
    await waitForState(viewer, "video");
    await expect(viewer.locator("video")).toHaveAttribute("src", /\/240\.mp4$/);
    await checkAxe(page);
  } finally {
    await finish();
  }
});

test("the pad can pick Save data for a visit with storage disabled", async ({ page }, info) => {
  const { finish } = await settingsFixture(page, info, "763");
  try {
    await plugInPad(page);
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new DOMException("Blocked", "SecurityError");
        },
      });
    });
    await openApp(page, "/settings/video");
    const card = page.locator("[data-quality]");
    await waitForState(card, "rest");
    const auto = page.getByRole("radio", { name: /^Auto/ });
    for (let i = 0; i < 6 && !(await auto.evaluate(el => el === document.activeElement)); i++)
      await pressPad(page, PAD.down);
    await expect(auto).toBeFocused();
    await pressPad(page, PAD.down);
    await pressPad(page, PAD.a);
    await expect(card).toHaveAttribute("data-quality", "save");
    await pressPad(page, PAD.b);
    const current = page.locator("[data-current=true]");
    await waitForState(current.locator(".clip"), "playing");
    await expect(current.locator("video")).toHaveAttribute("src", /\/240\.mp4$/);
  } finally {
    await finish();
  }
});
