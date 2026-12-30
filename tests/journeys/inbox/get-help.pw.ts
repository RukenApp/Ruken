import { question } from "../studio/help.ts";
import { expect, test } from "@playwright/test";
import { openApp } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "./check-page.ts";
import { member } from "./member.ts";

test("a player asks a maker for help", async ({ page }, info) => {
  const path = "/g/test-orbit-hop";
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const get = button("Get help from Test Maker Pixel");
  await openApp(page, path);
  await waitForState(page.locator("[data-game-page]"), "ready");
  await get.click();
  await expect(page.getByRole("dialog", { name: "Sign in first" })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/sign-in?next=%2Fg%2Ftest-orbit-hop");
  const { db, userId, finish } = await member(page, info, "861");
  try {
    await openApp(page, path);
    await waitForState(page.locator("[data-game-page]"), "ready");
    await expect(page.getByRole("heading", { name: "Good to know" })).toBeVisible();
    await get.click();
    const card = page.locator("[data-help-card]");
    await waitForState(card, "topic");
    await expect(button("Pick what it's about")).toBeDisabled();
    await card.getByText("My save", { exact: true }).click();
    await waitForState(card, "words");
    await expect(button("Say what happened")).toBeDisabled();
    await card.getByRole("textbox").fill("My last level is missing.");
    await waitForState(card, "ready");
    const keys: string[] = [];
    await page.route("**/api/games/*/help", async route => {
      keys.push(route.request().headers()["idempotency-key"]!);
      if (keys.length === 1) return route.fulfill({ status: 409 });
      if (keys.length === 2) {
        const response = await route.fetch();
        expect(response.status()).toBe(201);
        return route.abort();
      }
      return route.continue();
    });
    await button("Send to Test Maker Pixel").click();
    await waitForState(card, "failed");
    await expect(card.getByRole("textbox")).toHaveValue("My last level is missing.");
    await page.getByRole("dialog").getByRole("button", { name: "Try again" }).click();
    await waitForState(card, "failed");
    await page.getByRole("dialog").getByRole("button", { name: "Try again" }).click();
    await waitForState(card, "sent");
    expect(keys[1]).not.toBe(keys[0]);
    expect(keys[2]).toBe(keys[1]);
    await expect(page.getByRole("dialog", { name: "Sent to Test Maker Pixel" })).toBeVisible();
    await button("Done").click();
    await get.click();
    await waitForState(page.locator("[data-help-thread]"), "sent");
    await expect(page).toHaveURL(/\/inbox\/help\/[a-z0-9]{24}$/);
    await expect(page).toHaveTitle(/Your question/);
    await expect(page.getByRole("heading", { name: "Your question" })).toBeVisible();
    await expect(page.getByText("My last level is missing.")).toBeVisible();
    await checkPage(page);
    await openApp(page, path);
    await get.click();
    await waitForState(page.locator("[data-help-thread]"), "sent");
  } finally {
    await db.helpThread.deleteMany({ where: { userId } });
    await finish();
  }
});

test("someone in Japan isn't offered a question to the maker", async ({ page }, info) => {
  const { db, userId, finish } = await member(page, info, "601");
  const get = page.getByRole("button", { name: "Get help from Test Maker Pixel", exact: true });
  try {
    for (const [countryCode, offers] of [
      ["US", 1],
      ["JP", 0],
    ] as const) {
      await db.user.update({ where: { id: userId }, data: { countryCode } });
      await openApp(page, "/g/test-orbit-hop");
      await waitForState(page.locator("[data-game-page]"), "ready");
      await expect(page.getByRole("heading", { name: "Good to know" })).toBeVisible();
      await expect(get).toHaveCount(offers);
    }
    await checkPage(page);
    // One asked before stays to read, and has nowhere to write.
    const { id: gameId } = await db.game.findUniqueOrThrow({ where: { slug: "test-orbit-hop" } });
    const madeAt = new Date();
    const { id } = await db.helpThread.create({
      data: {
        gameId,
        userId,
        topic: "save",
        state: "open",
        madeAt,
        lastAt: madeAt,
        messages: { create: { userId, fromMaker: false, words: "My last level is missing.", madeAt } },
      },
    });
    await openApp(page, "/inbox/help/" + id);
    const thread = page.locator("[data-help-thread]");
    await expect(thread).toContainText("My last level is missing.");
    await expect(thread.getByRole("status")).toHaveText("You can't send any more messages here.");
    await expect(thread.getByRole("button", { name: "Add more" })).toHaveCount(0);
    await checkPage(page);
  } finally {
    await db.helpThread.deleteMany({ where: { userId } });
    await finish();
  }
});

test("the maker answers and the player is told", async ({ page, browser }, info) => {
  const reader = await browser.newPage({ baseURL: info.project.use.baseURL, viewport: page.viewportSize() });
  const { thread, player, finish } = await question(page, info, reader);
  try {
    await openApp(page, "/make/inbox/help/" + thread.id);
    const answer = page.locator("[data-help-answer]");
    await waitForState(answer, "ready");
    const keys: string[] = [];
    await page.route("**/api/make/*/help/*/messages", async route => {
      keys.push(route.request().headers()["idempotency-key"]!);
      if (keys.length === 1) {
        expect((await route.fetch()).status()).toBe(201);
        return route.abort();
      }
      return route.continue();
    });
    await answer.getByRole("textbox").fill("Restart the game.");
    await answer.getByText("Send to Dana").click();
    await waitForState(answer, "failed");
    await expect(answer.getByRole("alert")).toBeInViewport({ ratio: 1 });
    await expect(answer.getByRole("textbox")).toHaveValue("Restart the game.");
    await answer.getByRole("button", { name: "Try again" }).click();
    await waitForState(answer, "sent");
    expect(keys).toEqual([keys[0], keys[0]]);
    await expect(answer.getByRole("status")).toHaveText("It's in Dana's inbox.");
    await player!.open();
    await player!.screen.getByText("Moon Studio answered your question").click();
    await waitForState(reader.locator("[data-help-thread]"), "answered");
    await expect(reader.getByText("Restart the game.")).toHaveCount(1);
  } finally {
    await reader.close();
    await finish();
  }
});
