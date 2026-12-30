import { expect } from "@playwright/test";
import { test } from "./member-test.ts";
import { player } from "../../support/feed-actions.ts";
import { openApp } from "../../support/phone.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

const path = "/@test-player-two";

test("anyone opens followers and following", async ({ page }, info) => {
  const list = page.locator("[data-follows]");
  await openApp(page, path + "?list=followers");
  await waitForState(list, "ready");
  await expect(list.locator('.person[data-state="follow"]')).toHaveCount(20);
  await pageHasSettled(page);
  const strip = await list.evaluate(panel => {
    const dialog = panel.closest("dialog")!;
    dialog.scrollTop = dialog.scrollHeight / 2;
    const tabs = panel.querySelector<HTMLElement>(".tabs")!;
    const top = dialog.getBoundingClientRect().top;
    const box = tabs.getBoundingClientRect();
    const bottom = tabs.querySelector(".rk-tabs")!.getBoundingClientRect().top;
    const x = box.left + box.width / 2;
    const uncovered = [];
    for (let y = Math.ceil(top); y < Math.floor(bottom); y++) {
      const hit = document.elementFromPoint(x, y);
      if (!tabs.contains(hit)) uncovered.push([y, hit?.className]);
    }
    dialog.scrollTop = 0;
    return { uncovered, offset: Math.abs(box.top - top), height: bottom - top };
  });
  expect(strip.offset).toBeLessThan(1);
  expect(strip.height).toBeGreaterThan(0);
  expect(strip.uncovered).toEqual([]);
  await list.getByRole("tab", { name: /Following/ }).click();
  await waitForState(list, "ready");
  await expect(list.locator(".person")).toHaveCount(2);
  await checkPage(page);
  await list.getByRole("button", { name: "Follow", exact: true }).first().click();
  await expect(page).toHaveURL("/sign-in?next=%2F%40test-player-two%3Flist%3Dfollowing");
  const { finish } = await player(page, info, "775");
  try {
    await openApp(page, path);
    await waitForState(page.locator('[data-person-tab="reposts"]'), "empty");
    for (const tab of ["following", "followers"]) {
      const count = page.locator('[data-list="' + tab + '"]');
      await count.press("Enter");
      await waitForState(list, "ready");
      await expect(list.locator(".follow").first()).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(count).toBeFocused();
    }
  } finally {
    await finish();
  }
});

test("the list searches and shows more", async ({ page }, info) => {
  const { finish } = await player(page, info, "776");
  try {
    await openApp(page, path + "?list=followers");
    const list = page.locator("[data-follows]");
    const rows = list.locator(".person");
    await waitForState(list, "ready");
    await expect(rows).toHaveCount(20);
    await list.getByRole("button", { name: "Show more" }).click();
    await waitForState(list, "ready");
    await expect(rows).toHaveCount(25);
    const search = list.getByRole("searchbox");
    await search.fill("test fan 22");
    await waitForState(list, "ready");
    await expect(rows).toHaveCount(1);
    const follow = rows.locator(".follow");
    await follow.click();
    await waitForState(rows, "following");
    await follow.click();
    await waitForState(rows, "follow");
    await checkPage(page);
    await search.fill("zzz");
    await waitForState(list, "no-match");
    await checkPage(page);
    await list.getByRole("button", { name: "Show everyone" }).click();
    await waitForState(list, "ready");
    await expect(rows).toHaveCount(20);
    await expect(search).toHaveValue("");
  } finally {
    await finish();
  }
});
