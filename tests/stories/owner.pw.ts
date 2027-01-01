// The Owner room's presses, where the catalogue test cannot see. The catalogue has no server, so its answers are made up here.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { storyHasSettled, storyPath, tabKey, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as {
  entries: Record<string, StoryEntry>;
};
async function open(page: Page, name: string, width = 360, height = 640) {
  const story = Object.values(entries).find(
    entry => entry.type === "story" && entry.title === "Staff" && entry.name === name,
  )!;
  await page.setViewportSize({ width, height });
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
}

test("the owner gives a room to someone, and takes it back", async ({ page }) => {
  const sent: unknown[] = [];
  await page.route("**/api/staff/people/*", async route => {
    sent.push([new URL(route.request().url()).pathname.at(-1), route.request().postDataJSON()]);
    await route.fulfill(sent.length === 1 ? { status: 409, json: { says: "Someone changed this." } } : { json: {} });
  });
  await open(page, "Owner quiet");
  const change = page.locator('[data-room="help"]').getByRole("button", { name: "Change" }),
    card = page.getByRole("dialog");
  await expect(page.locator('[data-room="money"]')).toContainText("Sam");
  await change.click();
  // Whoever has it by their job isn't offered.
  await expect(card.getByRole("radio")).toHaveCount(1);
  await expect(card).toContainText("Has it now");
  await card.getByRole("radio", { name: "Theo" }).click();
  await card.getByRole("button", { name: "Take it back from Theo" }).click();
  await expect(card.getByRole("alert")).toHaveText("Someone changed this.");
  await card.getByRole("button", { name: "Take it back from Theo" }).click();
  await expect(card).toHaveCount(0);
  await expect(change).toBeFocused();
  await page.locator('[data-room="money"]').getByRole("button", { name: "Change" }).click();
  await card.getByRole("radio", { name: "Kai" }).click();
  // Giving a room takes six new numbers, and taking one back doesn't.
  const give = card.getByRole("button", { name: "Give it to Kai" });
  await expect(give).toBeDisabled();
  await card.getByRole("textbox", { name: "The 6 numbers from your code app" }).fill("123456");
  await give.click();
  await expect(page.locator(".toast")).toContainText("Kai has Money now. It's in the record.");
  expect(sent).toEqual([
    ["t", { do: "tick", tick: "help", on: false, version: "checker" }],
    ["t", { do: "tick", tick: "help", on: false, version: "checker" }],
    ["k", { do: "tick", tick: "money", on: true, version: "help", code: "123456" }],
  ]);
});

test("a yes to a higher limit that came too late says why", async ({ page }) => {
  await page.route("**/api/staff/asks/*", route =>
    route.fulfill({ status: 409, json: { standing: null, says: "The limit changed after they asked." } }),
  );
  await open(page, "Owner asked");
  await page.getByRole("button", { name: "Yes, raise it" }).click();
  const card = page.getByRole("dialog");
  await card.getByRole("button", { name: "Yes, raise it" }).click();
  await expect(card).toHaveCount(0);
  await expect(page.locator(".toast")).toHaveText("The limit changed after they asked.");
});

test("time away that starts later says when, and can be cancelled", async ({ page }) => {
  const sent: unknown[] = [];
  await page.route("**/api/staff/owner/away", route => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ json: { on: false } });
  });
  await open(page, "Owner away later");
  await expect(page.locator('[data-away="later"]')).toHaveText(
    "From December 20, 2026 until December 28, 2026 · Sam covers",
  );
  await expect(page.locator('[data-away="on"]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: "I'm back" })).toHaveCount(0);
  await page.getByRole("button", { name: "Cancel my time away" }).click();
  await expect(page.locator(".toast")).toHaveText("Your time away is cancelled.");
  await open(page, "Owner going away");
  await page.getByRole("dialog").getByRole("button", { name: "Start my time away" }).click();
  await expect(page.locator(".toast")).toHaveText("Away starts on December 18, 2026. It shows on the Desk then.");
  expect(sent).toEqual([
    { do: "back" },
    { do: "away", from: "2026-12-18", until: "2026-12-28", cover: "s".repeat(24) },
  ]);
  // Away that has begun says so, as before.
  await open(page, "Owner away");
  await expect(page.locator('[data-away="on"]')).toHaveText("On until December 28, 2026 · Sam covers");
});

for (const [width, height] of [
  [360, 640],
  [820, 1180],
  [844, 390],
  [1440, 900],
] as const)
  test(`time away can start once both days are picked, with who covers beside the button, at ${width}x${height}`, async ({
    page,
  }) => {
    await open(page, "Owner quiet", width, height);
    await page.getByRole("button", { name: "I'm away", exact: true }).click();
    const card = page.getByRole("dialog"),
      go = card.getByRole("button", { name: "Start my time away" }),
      days = card.getByRole("group", { name: "I'm away" }).locator("button:enabled");
    await expect(go).toBeDisabled();
    // The line and the button, not their row: WebKit rounds half a pixel off the empty space under them.
    await expect(card.locator(".actions").getByText("Sam covers")).toBeInViewport({ ratio: 1 });
    await expect(go).toBeInViewport({ ratio: 1 });
    await days.first().click();
    await expect(go).toBeDisabled();
    await expect(card.getByRole("status")).toContainText("Pick a day after the first one.");
    await days.nth(3).click();
    await expect(go).toBeEnabled();
  });

for (const [width, height] of [
  [360, 640],
  [820, 1180],
  [844, 390],
  [1440, 900],
] as const)
  test(`every control in the Owner room can be reached with keys and is seen at ${width}x${height}`, async ({
    page,
  }) => {
    await open(page, "Owner asked", width, height);
    const seen = new Set<string>(),
      covered: string[] = [];
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press(tabKey(page));
      const at = await page.evaluate(() => {
        const on = document.activeElement!;
        if (!on.closest("main")) return null;
        const box = on.getBoundingClientRect(),
          top = document.querySelector("[data-staff-room] header")!.getBoundingClientRect();
        return {
          name: on.getAttribute("data-change") ?? on.textContent!.trim(),
          low: box.height < 44,
          hidden: box.top < top.bottom - 1 || box.bottom > innerHeight + 1,
        };
      });
      if (!at) continue;
      seen.add(at.name);
      if (at.hidden || at.low) covered.push(at.name);
    }
    expect([seen.size > 8, covered]).toEqual([true, []]);
  });
