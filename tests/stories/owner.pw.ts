// The Owner room's presses, where the catalogue test cannot see. The catalogue has no server, so its answers are made up here.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { storyHasSettled, storyPath, tabKey, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as { entries: Record<string, StoryEntry> };
async function open(page: Page, name: string, width = 360, height = 640) {
  const story = Object.values(entries).find((entry) => entry.type === "story" && entry.title === "Staff" && entry.name === name)!;
  await page.setViewportSize({ width, height });
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
}

test("the owner gives a room to someone, and takes it back", async ({ page }) => {
  const sent: unknown[] = [];
  await page.route("**/api/staff/people/*", async (route) => {
    sent.push([new URL(route.request().url()).pathname.at(-1), route.request().postDataJSON()]);
    await route.fulfill(sent.length === 1 ? { status: 409, json: { says: "Someone changed this." } } : { json: {} });
  });
  await open(page, "Owner quiet");
  const change = page.locator('[data-room="help"]').getByRole("button", { name: "Change" }), card = page.getByRole("dialog");
  await expect(page.locator('[data-room="money"]')).toContainText("Sam");
  await change.click();
  // Whoever has it by their job isn't offered.
  await expect(card.getByRole("radio")).toHaveCount(1);
  await card.getByRole("radio", { name: "Theo" }).click();
  await card.getByRole("button", { name: "Take it back" }).click();
  await expect(card.getByRole("alert")).toHaveText("Someone changed this.");
  await card.getByRole("button", { name: "Take it back" }).click();
  await expect(card).toHaveCount(0);
  await expect(change).toBeFocused();
  await page.locator('[data-room="money"]').getByRole("button", { name: "Change" }).click();
  await card.getByRole("radio", { name: "Kai" }).click();
  await card.getByRole("button", { name: "Give it to Kai" }).click();
  await expect(page.locator(".toast")).toContainText("Kai has Money now. It's in the record.");
  expect(sent).toEqual([["t", { do: "tick", tick: "help", on: false, version: "checker" }], ["t", { do: "tick", tick: "help", on: false, version: "checker" }],
    ["k", { do: "tick", tick: "money", on: true, version: "help" }]]);
});

test("a yes to a higher limit that came too late says why, and still waits", async ({ page }) => {
  await page.route("**/api/staff/asks/*", (route) => route.fulfill({ status: 409, json: { standing: null, says: "The limit changed after they asked." } }));
  await open(page, "Owner asked");
  await page.getByRole("button", { name: "Yes, raise it" }).click();
  const card = page.getByRole("dialog");
  await card.getByRole("button", { name: "Yes, raise it" }).click();
  await expect(card.getByRole("alert")).toHaveText("The limit changed after they asked.");
});

for (const [width, height] of [[360, 640], [820, 1180], [844, 390], [1440, 900]] as const)
  test(`every control in the Owner room can be reached with keys and is seen at ${width}x${height}`, async ({ page }) => {
    await open(page, "Owner asked", width, height);
    const seen = new Set<string>(), covered: string[] = [];
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press(tabKey(page));
      const at = await page.evaluate(() => {
        const on = document.activeElement!;
        if (!on.closest("main")) return null;
        const box = on.getBoundingClientRect(), top = document.querySelector("[data-staff-room] header")!.getBoundingClientRect();
        return { name: on.getAttribute("data-change") ?? on.textContent!.trim(), low: box.height < 44, hidden: box.top < top.bottom - 1 || box.bottom > innerHeight + 1 };
      });
      if (!at) continue;
      seen.add(at.name);
      if (at.hidden || at.low) covered.push(at.name);
    }
    expect([seen.size > 8, covered]).toEqual([true, []]);
  });
