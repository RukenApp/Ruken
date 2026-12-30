import { expect, test } from "@playwright/test";
import { openApp } from "../../support/phone.ts";
import { studio } from "../../support/studio.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

test("a clip is stopped on its way, sent again after a lost connection, and removed", async ({ page }, info) => {
  const fixture = await studio(page, info, "751"),
    { db, slug, button, slot, video, start, finish } = fixture;
  const clips = () => db.gameClip.count({ where: { game: { slug } } }),
    upright = slot("upright"),
    path = "**/api/make/*/clips/upright";
  try {
    await start();
    await openApp(page, "/make/" + slug + "/clips");
    await waitForState(upright, "empty");

    let resume!: () => void;
    const held = new Promise<void>(resolve => {
      resume = resolve;
    });
    const sending = (route: { request(): { method(): string } }) => route.request().method() === "POST";
    let stopped = false;
    await page.route(path, async route => {
      if (stopped || !sending(route)) return route.fallback();
      stopped = true;
      await held;
      await route.abort();
    });
    await video("upright", 16000);
    await waitForState(upright, "going-up");
    // Nobody goes on while a clip is on its way.
    await expect(button("Next")).toBeDisabled();
    await checkPage(page);
    try {
      await button("Stop").click();
    } finally {
      resume();
    }
    await waitForState(upright, "empty");
    await expect(upright.getByRole("alert")).toHaveCount(0);
    expect(await clips()).toBe(0);

    let lost = false;
    await page.route(path, route => {
      if (lost || !sending(route)) return route.fallback();
      lost = true;
      return route.abort("internetdisconnected");
    });
    await video("upright", 16000);
    await waitForState(upright, "failed");
    await expect(upright.getByRole("alert")).toHaveText("It didn't send. Check your Wi-Fi or data, then try again.");
    await checkPage(page);
    expect(await clips()).toBe(0);
    // The same clip goes up. Nobody has to pick it again.
    await button("Try again").click();
    await waitForState(upright, "added");
    await expect(upright.locator('[data-state="added"]')).toHaveCount(1);
    expect(await clips()).toBe(1);

    await upright.getByRole("button", { name: "Remove", exact: true }).click();
    await waitForState(upright, "empty");
    expect(await clips()).toBe(0);
  } finally {
    await finish();
  }
});
