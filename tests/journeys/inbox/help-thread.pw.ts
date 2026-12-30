import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { openApp } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "./check-page.ts";
import { gameId, member } from "./member.ts";

async function question(page: Page, info: TestInfo, answered: boolean) {
  const { db, userId, finish } = await member(page, info, answered ? "862" : "863");
  const madeAt = new Date(Date.now() - 49 * 3600_000);
  const { id } = await db.helpThread.create({
    data: {
      gameId,
      userId,
      topic: "save",
      state: "open",
      madeAt,
      lastAt: madeAt,
      messages: { create: { userId, madeAt, fromMaker: false, words: "My save is missing." } },
    },
  });
  async function answer() {
    await db.helpMessage.create({
      data: { threadId: id, madeAt: new Date(), userId: "seed-maker-pixel", fromMaker: true, words: "Try again now." },
    });
  }
  if (answered) await answer();
  const thread = page.locator("[data-help-thread]");
  const press = (name: string) => thread.getByRole("button", { name, exact: true }).click();
  return {
    thread,
    press,
    answer,
    path: "/inbox/help/" + id,
    async cleanup() {
      await db.helpThread.delete({ where: { id } });
      await finish();
    },
  };
}

test("a player writes back, says it is fixed, and reopens", async ({ page }, info) => {
  const { thread, press, answer, path, cleanup } = await question(page, info, true);
  try {
    await openApp(page, path);
    await waitForState(thread, "answered");
    await checkPage(page);
    await press("Write back");
    await waitForState(thread, "writing");
    await thread.getByRole("textbox").fill("Still missing.");
    await page.route("**/api/help/*/messages", route => route.fulfill({ status: 503 }), { times: 1 });
    await press("Send to Test Maker Pixel");
    await expect(thread.getByRole("alert")).toContainText("Your words are still here.");
    await expect(thread.getByRole("textbox")).toHaveValue("Still missing.");
    await press("Try again");
    await waitForState(thread, "sent");
    await expect(thread.getByText("Still missing.")).toBeVisible();
    await answer();
    await openApp(page, path);
    await waitForState(thread, "answered");
    await press("That fixed it");
    await waitForState(thread, "fixed");
    await press("I still need help");
    await waitForState(thread, "writing");
    await expect(thread.getByRole("textbox")).toBeFocused();
    await checkPage(page);
  } finally {
    await cleanup();
  }
});

test("after two days the player can add more and nothing leads nowhere", async ({ page }, info) => {
  const { thread, press, path, cleanup } = await question(page, info, false);
  try {
    await openApp(page, path);
    await waitForState(thread, "waiting");
    await expect(thread).toContainText("hasn't answered in 2 days.");
    await checkPage(page);
    await press("Add more");
    await waitForState(thread, "writing");
    await press("Close");
    await waitForState(thread, "waiting");
    // The help chat is open on a preview, so this leads there. While it is shut the link goes to Help.
    await thread.getByRole("link", { name: "Ask Ruken instead" }).click();
    await expect(page).toHaveURL("/inbox/ruken");
    await waitForState(page.locator("[data-ruken-chat]"), "writing");
  } finally {
    await cleanup();
  }
});
