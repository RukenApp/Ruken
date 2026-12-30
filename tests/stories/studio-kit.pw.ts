// The kit page, where the catalogue test cannot see: what is copied, which guides there are, and nothing cut off.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { LAYOUTS } from "../support/phone.ts";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const stories = Object.values(entries).filter(entry => entry.title === "Studio/Kit");
const open = async (page: Page, name: string) => {
  await page.goto(storyPath(stories.find(story => story.name === name)!.id));
  await storyHasSettled(page);
};

for (const story of stories)
  test(`Studio kit / ${story.name}`, async ({ page }) => {
    await open(page, story.name);
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      expect(
        await page
          .locator(".studio :is(h1, h2, p, code)")
          .evaluateAll(all =>
            all
              .filter(one => one.scrollWidth > one.clientWidth + 1 && getComputedStyle(one).display !== "inline")
              .map(one => one.textContent),
          ),
      ).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await checkAxe(page);
    }
  });

test("copies the script line and a guide's line as they stand, and one guide is open at a time", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text: string) => {
          document.body.dataset.copied = text;
        },
      },
    }),
  );
  await open(page, "ready");
  const copied = page.locator("body"),
    lines = page.locator("[data-call]");
  await page.getByRole("button", { name: "Copy", exact: true }).first().click();
  await expect(copied).toHaveAttribute("data-copied", '<script src="https://ruken.io/kit.js"></script>');
  await expect(lines).toHaveCount(0);
  const guide = page.getByRole("button", { name: "Guide: Achievements" });
  await guide.focus();
  await page.keyboard.press("Enter");
  await expect(guide).toHaveAttribute("aria-expanded", "true");
  await page.locator("[data-call=earn]").getByRole("button", { name: "Copy" }).click();
  await expect(copied).toHaveAttribute("data-copied", 'window.ruken?.earn("moon-jump");');
  await expect(page.getByRole("link", { name: "Find each achievement's code" })).toHaveAttribute(
    "href",
    "/make/moss-runner/achievements",
  );
  await page.getByRole("button", { name: "Guide: The buy card" }).click();
  await expect(guide).toHaveAttribute("aria-expanded", "false");
  expect(await lines.evaluateAll(all => all.map(one => one.getAttribute("data-call")))).toEqual(["buy", "owns"]);
  await page.getByRole("button", { name: "Guide: The buy card" }).click();
  await expect(lines).toHaveCount(0);
});

test("counts what is set up, and promises nothing where players can't have it", async ({ page }) => {
  const pieces = () => page.locator("[data-guide]").evaluateAll(all => all.map(one => one.getAttribute("data-guide")));
  await open(page, "ready");
  expect(await pieces()).toEqual(["achievements", "card", "events", "pause"]);
  // The one that is stopped isn't counted.
  await expect(page.locator("[data-guide=events]")).toContainText("2 set up.");
  await expect(page.locator("[data-guide=achievements]")).toContainText(
    "12 set up. Your game sends one line when a player gets one.",
  );
  await expect(page.locator("[data-closed]")).toHaveCount(0);
  await open(page, "nothing set up yet");
  await expect(page.locator("[data-kit]")).not.toContainText("set up.");
  await expect(page.locator("[data-example]")).toHaveText("frog-island is an example. Put your own code there.");
  await open(page, "guide for events");
  await expect(page.locator("[data-example]")).toHaveCount(0);
  await open(page, "no stats or events yet");
  await expect(page.locator("[data-example]")).toHaveCount(2);
  // On a phone they make room for the form, so its Save is in view.
  await page.setViewportSize({ width: 360, height: 640 });
  await button(page, "Add one").click();
  await expect(page.locator("[data-example]").first()).toBeHidden();
  await expect(button(page, "Save")).toBeInViewport({ ratio: 1 });
  await open(page, "in production now");
  expect(await pieces()).toEqual(["card", "pause"]);
  await expect(page.locator("[data-closed]")).toHaveText("Players will see your store when buying opens.");
  await expect(page.locator("[data-kit]")).not.toContainText("chievement");
  // The script line is there to copy, also when the rest didn't load.
  await open(page, "failed");
  await expect(page.getByRole("button", { name: "Copy" })).toHaveCount(1);
  await expect(page.getByRole("alert")).toContainText("What you set up didn't load");
});

test("Back goes where they came from, and the room's link opens the guide for achievements", async ({ page }) => {
  await open(page, "ready");
  await expect(page.getByRole("link", { name: "Moss Runner" })).toHaveAttribute("href", "/make/moss-runner");
  await open(page, "from the Achievements room");
  await expect(page.getByRole("link", { name: "Achievements", exact: true })).toHaveAttribute(
    "href",
    "/make/moss-runner/achievements",
  );
  await expect(page.locator("[data-call=earn]")).toBeVisible();
});

/** Answers what the page sends, as the catalogue has no server, and says what came. */
async function answering(page: Page, status: number, json: object) {
  const sent: { method: string; path: string; body: unknown }[] = [];
  await page.route("**/api/make/**", route => {
    const request = route.request();
    sent.push({ method: request.method(), path: new URL(request.url()).pathname, body: request.postDataJSON() });
    return route.fulfill({ status, json });
  });
  return sent;
}
const api = "/api/make/moss-runner/signals",
  button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

test("adds a stat with the better way and a code its maker gives, and a refused save keeps it and gives the focus back", async ({
  page,
}) => {
  const sent = await answering(page, 409, { problem: "Your game already uses that code. Pick another name or code." });
  await open(page, "guide for events");
  await button(page, "Add one").click();
  const field = page.getByRole("textbox", { name: "What is it?" }),
    way = page.getByRole("radiogroup", { name: "Which is better?" });
  await expect(page.getByRole("radio", { name: "Something that happens" })).toBeFocused();
  await expect(way).toHaveCount(0);
  await page.getByRole("radio", { name: "A best score or time" }).click();
  await way.getByRole("radio", { name: "Lower is better" }).click();
  await field.fill("Fastest lap");
  // It may still change with the name, so there is nothing to copy yet.
  await expect(page.locator("[data-code]")).toHaveText("Its code: fastest-lap");
  await expect(page.locator("[data-code]").getByRole("button")).toHaveCount(0);
  await field.fill("カエル");
  await page.getByRole("textbox", { name: "Its code:" }).fill("frog-lap");
  await field.press("Enter");
  await expect(page.getByRole("alert")).toHaveText("Your game already uses that code. Pick another name or code.");
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("カエル");
  expect(sent).toEqual([
    { method: "POST", path: api, body: { kind: "stat", name: "カエル", code: "frog-lap", lowerIsBetter: true } },
  ]);
  await field.fill("Frog lap");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await button(page, "Cancel").click();
  await expect(page.getByRole("heading", { name: "Your stats and events" })).toBeFocused();
});

test("stops one only on a second press that says what happens to its numbers, and starts a stopped one again as it was", async ({
  page,
}) => {
  const sent = await answering(page, 404, { problem: "This isn't here." });
  await open(page, "guide for events");
  const row = (code: string) => page.locator(`[data-signal="${code}"]`),
    card = page.getByRole("dialog");
  // The code of a stopped one is of no use in a game now.
  await expect(row("boss-beaten").getByRole("button", { name: "Copy" })).toHaveCount(1);
  await expect(row("best-time").getByRole("button", { name: "Copy" })).toHaveCount(0);
  await expect(row("best-time")).toContainText("A best score or time · Lower is better · Stopped");
  await button(page, "Stop it: Boss beaten").click();
  await expect(card).toContainText("Stop Boss beaten?");
  await expect(card).toContainText(
    "Nothing more is kept for it. Its numbers stay in Numbers, and you can start it again.",
  );
  await card.getByRole("button", { name: "Keep it going" }).click();
  await expect(card).toBeHidden();
  expect(sent).toEqual([]);
  await button(page, "Stop it: Boss beaten").click();
  await card.getByRole("button", { name: "Stop it" }).click();
  await expect(card.getByRole("alert")).toHaveText("This isn't here.");
  expect(sent.splice(0)).toEqual([{ method: "DELETE", path: api + "/boss", body: {} }]);
  await card.getByRole("button", { name: "Keep it going" }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  const again = button(page, "Start it again: Best time");
  await again.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("alert")).toHaveText("This isn't here.");
  await expect(again).toBeFocused();
  expect(sent).toEqual([
    { method: "POST", path: api, body: { kind: "stat", code: "best-time", name: "Best time", lowerIsBetter: true } },
  ]);
});

test("offers no more than 20, and one that is stopped can still start again", async ({ page }) => {
  await open(page, "long, 20 stats and events");
  await expect(page.locator("[data-full]")).toHaveText(
    "A game can have 20 stats and events, with the ones you stopped.",
  );
  await expect(button(page, "Add one")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Start it again/ })).toHaveCount(5);
});
