// The Desk's Ask box, and Is everything working, where the catalogue test cannot see. The catalogue has no server, so its answers are made up here.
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
const box = (page: Page) => page.locator("[data-ask-ai]");

test("a question whose answer is lost stays typed and can be asked again", async ({ page }) => {
  const sent: unknown[] = [];
  await page.route("**/api/staff/ai/ask", (route) => {
    sent.push(route.request().postDataJSON());
    return sent.length === 1 ? route.abort() : sent.length === 2 ? route.fulfill({ status: 429, json: { says: "x" } })
      : route.fulfill({ json: { state: "answered", words: "4 reports are open.", looked: ["reports", "how we do it"] } });
  });
  await open(page, "Desk morning checker");
  const field = box(page).getByRole("textbox"), go = box(page).getByRole("button", { name: "Ask", exact: true });
  await field.fill(" How many reports are open? ");
  await go.click();
  await expect(box(page)).toContainText("No answer came back. Try again.");
  await expect(field).toHaveValue(" How many reports are open? ");
  await go.click();
  await expect(box(page)).toContainText("You've done that a lot. Wait a little, then try again.");
  await go.click();
  await expect(box(page)).toHaveAttribute("data-state", "answered");
  await expect(box(page).getByRole("status")).toBeFocused();
  await expect(box(page)).toContainText("Read from: Reports, how we do it.");
  expect(sent).toEqual(Array(3).fill({ question: "How many reports are open?" }));
  // Typing another question takes the old answer away.
  await field.fill("Why?");
  await expect(box(page)).toHaveAttribute("data-state", "rest");
});

for (const [width, height] of [[360, 640], [820, 1180], [844, 390], [1440, 900]] as const)
  test(`every control on the Desk can be reached with keys and is seen at ${width}x${height}`, async ({ page }) => {
    await open(page, "Desk morning", width, height);
    const seen = new Set<string>(), covered: string[] = [];
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press(tabKey(page));
      const at = await page.evaluate(() => {
        const on = document.activeElement!;
        if (!on.closest("main")) return null;
        const box = on.getBoundingClientRect(), top = document.querySelector("[data-staff-room] header")!.getBoundingClientRect();
        return { name: on.textContent!.trim() || on.tagName, low: on.tagName !== "INPUT" && box.height < 44, hidden: box.top < top.bottom - 1 || box.bottom > innerHeight + 1 };
      });
      if (!at) continue;
      seen.add(at.name);
      if (at.hidden || at.low) covered.push(at.name);
    }
    expect([seen.size > 12, covered]).toEqual([true, []]);
  });

test("Check again says that it is reading", async ({ page }) => {
  await open(page, "SetUp up now");
  const again = page.getByRole("button", { name: "Check again" });
  await again.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-staff-room=set_up]")).toHaveAttribute("data-state", "ready");
  await expect(again).toBeFocused();
  await expect(page.getByRole("status")).toHaveText(/^Checked 12:00/);
});
