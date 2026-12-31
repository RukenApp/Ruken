import { expect, type Page, type TestInfo } from "@playwright/test";
import { test } from "./member-test.ts";
import { player } from "../../support/feed-actions.ts";
import { openApp } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";

async function member(page: Page, info: TestInfo, area: string) {
  const { db, id, finish } = await player(page, info, area);
  const handle = "fern-" + id.slice(0, 8);
  await db.makerPage.create({ data: { userId: id, name: "Fern", handle } });
  return { finish, path: "/@" + handle, editor: page.locator("[data-editor]") };
}

test("a member adds a banner", async ({ page }, info) => {
  const { finish, path, editor } = await member(page, info, "748");
  try {
    await openApp(page, "/make/page");
    await editor.getByRole("link", { name: "Banner" }).click();
    await waitForState(editor, "rest");
    await editor.locator('input[type="file"]').setInputFiles("tests/support/sample-game/0.jpg");
    await editor.getByRole("button", { name: "Bigger" }).click();
    await waitForState(editor.locator(".crop"), "bigger");
    const preview = editor.getByRole("img", { name: "Your page" }).locator(".banner img");
    await expect(preview).toHaveCSS("transform", "matrix(1.25, 0, 0, 1.25, 0, 0)");
    await editor.getByRole("button", { name: "Use this" }).click();
    await waitForState(editor, "saved");
    await editor.getByRole("link", { name: "Back" }).click();
    const row = editor.getByRole("link", { name: "Banner" });
    await expect(row.locator('img[src^="/media/pages/banners/"]')).toBeVisible();
    await openApp(page, path);
    const banner = page.locator('img[src^="/media/pages/banners/"]');
    await expect(banner).toBeVisible();
    expect(
      await banner.evaluate(async (img: HTMLImageElement) => {
        await img.decode();
        return img.naturalWidth / img.naturalHeight;
      }),
    ).toBe(3);
    await expect(page.getByRole("tab")).toHaveText(["Library", "Reposts", "Reviews", "Saved", "Liked"]);
    await openApp(page, "/make/page/banner");
    await editor.getByRole("button", { name: "Take the banner off" }).click();
    await waitForState(editor, "saved");
    await openApp(page, path);
    await expect(banner).toHaveCount(0);
  } finally {
    await finish();
  }
});

test("a member arranges and hides sections", async ({ page }, info) => {
  const { finish, path, editor } = await member(page, info, "749");
  try {
    await openApp(page, "/make/page/sections");
    await waitForState(editor, "rest");
    await expect(editor.getByRole("switch")).toHaveCount(4);
    await editor.locator('[data-section="reviews"]').getByRole("button", { name: "Up" }).click();
    await expect(editor.locator("[data-section]").nth(2)).toHaveAttribute("data-section", "reviews");
    await openApp(page, path);
    await expect(page.getByRole("tab")).toHaveText(["Library", "Reviews", "Reposts", "Saved", "Liked"]);
    await openApp(page, "/make/page/sections");
    for (const name of ["Reviews", "Links", "What friends see", "Reposts"]) {
      const control = editor.getByRole("switch", { name });
      await control.click();
      await waitForState(editor, "saved");
      await expect(control).not.toBeChecked();
    }
    await openApp(page, path);
    await waitForState(page.locator("[data-maker-page]"), "ready");
    await expect(page.getByRole("heading", { name: "Fern" })).toBeVisible();
    // Only your own lists are left, which nobody else sees.
    await expect(page.getByRole("tab")).toHaveText(["Library", "Saved", "Liked"]);
  } finally {
    await finish();
  }
});
