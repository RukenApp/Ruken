import { expect, test } from "@playwright/test";
import { player } from "../../support/feed-actions.ts";
import { PAD, plugInPad, pressPad } from "../../support/pad.ts";
import { openApp, tabKey } from "../../support/phone.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkAxe } from "../inbox/check-page.ts";
import { button } from "./person.ts";

// The two short journeys share one phone within a layout.
test.describe.configure({ mode: "default" });

test("the People list undoes each kind", async ({ page }, info) => {
  const { id, db, finish } = await player(page, info, "771");
  const prefix = "h" + id.slice(0, 8);
  const ids = Array.from({ length: 22 }, (_, i) => prefix + String(i).padStart(2, "0"));
  const panel = page.locator("#speople");
  const rows = panel.locator(".entry");
  const state = (value: string) => waitForState(panel, value);
  try {
    await db.user.createMany({
      data: ids.map((key, i) => ({
        id: key,
        name: key,
        email: key + "@example.test",
        adultOn: i === 21 ? null : new Date(0),
        status: i === 20 ? ("pending_deletion" as const) : ("active" as const),
      })),
    });
    await db.makerPage.createMany({
      data: ids.map((userId, i) => ({
        userId,
        handle: userId,
        name: i === 21 ? "TheLongestSingleWordPlayerNameInThisList" : userId,
        listed: i !== 19,
        photoKey: i >= 19 ? "photos/" + userId : null,
      })),
    });
    await db.personLimit.createMany({
      data: [
        ...ids.slice(1).map(otherId => ({ userId: id, otherId, kind: "block" as const, madeAt: new Date(0) })),
        ...(["mute", "restrict"] as const).map(kind => ({ userId: id, otherId: ids[0]!, kind, madeAt: new Date(0) })),
      ],
    });
    await plugInPad(page);
    await openApp(page, "/settings");
    await page.getByRole("button", { name: /People 22 people/ }).click();
    await state("ready");
    await expect(rows).toHaveCount(20);
    await expect(rows.locator("img")).toHaveCount(0);
    await expect(rows.first().locator(".initial")).toHaveText("T");
    // Measure contrast after the card finishes fading in.
    await pageHasSettled(page, "#speople");
    await checkAxe(page);

    const cursors: string[] = [];
    await page.route("**/api/people/limits?*cursor=*", async route => {
      cursors.push(route.request().url());
      if (cursors.length > 1) return route.continue();
      await state("more");
      await checkAxe(page);
      await route.fulfill({ status: 503 });
    });
    await button(page, "Show more").click();
    await state("more-failed");
    await expect(rows).toHaveCount(20);
    await checkAxe(page);
    await button(page, "Try again").click();
    await expect(rows).toHaveCount(21);
    expect(cursors[0]).toBe(cursors[1]);

    const keys: string[] = [];
    await page.route("**/api/people/*/block", async route => {
      keys.push(route.request().headers()["idempotency-key"]!);
      if (keys.length > 1) return route.continue();
      await expect(rows).toHaveCount(21);
      await route.fulfill({ status: 503 });
    });
    await rows.first().getByRole("button").click();
    await button(page, "Try again").click();
    await expect(rows).toHaveCount(20);
    expect(keys[0]).toBeTruthy();
    expect(keys[0]).toBe(keys[1]);
    await pressPad(page, PAD.down);
    await expect(button(page, "Undo")).toBeFocused();
    await pressPad(page, PAD.a);
    await expect(rows).toHaveCount(21);
    for (const otherId of [ids[20]!, ids[19]!]) {
      const row = rows.filter({ hasText: "ruken.io/@" + otherId });
      await row.getByRole("button").click();
      await expect(row).toHaveCount(0);
      if (otherId === ids[20]) {
        await pressPad(page, PAD.down);
        await expect(button(page, "Undo")).toBeFocused();
        await pressPad(page, PAD.up);
        await expect(rows.nth(1).getByRole("button")).toBeFocused();
        await pressPad(page, PAD.down);
        await expect(rows.nth(2).getByRole("button")).toBeFocused();
        await checkAxe(page);
      }
    }
    await pressPad(page, PAD.rb);
    await expect(button(page, "Unmute")).toBeVisible();
    await checkAxe(page);
    await pressPad(page, PAD.down);
    await expect(button(page, "Unmute")).toBeFocused();
    await pressPad(page, PAD.a);
    await state("empty");
    await pressPad(page, PAD.rb);
    await expect(button(page, "Unrestrict")).toBeVisible();
    await checkAxe(page);
    await page.keyboard.press(tabKey(page));
    await expect(button(page, "Unrestrict")).toBeFocused();
    await page.keyboard.press("Enter");
    await state("empty");
    await page.keyboard.press("ArrowDown");
    await expect(button(page, "Undo")).toBeFocused();
    await page.keyboard.press("Enter");
    await state("ready");
    await pressPad(page, PAD.b);
    await expect(page.getByRole("button", { name: /People 20 people/ })).toBeFocused();
  } finally {
    await db.personLimit.deleteMany({ where: { userId: id } });
    await db.commandReceipt.deleteMany({ where: { userId: id } });
    await db.makerPage.deleteMany({ where: { userId: { in: ids } } });
    await db.user.deleteMany({ where: { id: { in: ids } } });
    await finish();
  }
});

test("an empty list says so", async ({ page }, info) => {
  const { finish } = await player(page, info, "772");
  try {
    await openApp(page, "/settings");
    await page.getByRole("button", { name: /People Nobody/ }).click();
    await waitForState(page.locator("#speople"), "empty");
    await expect(page.getByText("Nobody here")).toBeVisible();
    await pageHasSettled(page, "#speople");
    await checkAxe(page);
    await button(page, "Back").click();
    await expect(page.getByRole("button", { name: /People Nobody/ })).toBeFocused();
  } finally {
    await finish();
  }
});

test("a failed list offers Try again", async ({ page }, info) => {
  const { finish } = await player(page, info, "772");
  try {
    const panel = page.locator("#speople");
    await page.route(
      "**/api/people/limits?*",
      async route => {
        await waitForState(panel, "loading");
        await pageHasSettled(page, "#speople");
        await checkAxe(page);
        await route.fulfill({ status: 503 });
      },
      { times: 1 },
    );
    await openApp(page, "/settings/people");
    await waitForState(panel, "failed");
    await checkAxe(page);
    await button(page, "Try again").click();
    await waitForState(panel, "empty");
  } finally {
    await finish();
  }
});
