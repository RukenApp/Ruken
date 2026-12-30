import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { contrast } from "../../src/features/profiles/themes.ts";
import { layoutProblems } from "../support/layout.ts";
import { movesHaveEnded, waitForState } from "../support/wait.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const stories = Object.values(entries).filter(entry => /^(Game actions |PostReport|Maker follow)/.test(entry.name));
const sizes = [
  [360, 640],
  [820, 1180],
  [844, 390],
  [1440, 900],
  [360, 540],
  [844, 320],
] as const;

async function checkColours(page: Page) {
  // A button that has just come on fades to its colours.
  await movesHaveEnded(page);
  const screen = page.locator('[data-themed="true"]');
  const { leaks, pairs } = await screen.evaluate(root => {
    const probe = document.body.appendChild(document.createElement("span"));
    const defaults = ["--felt", "--felt-raised", "--felt-deep", "--pay", "--pay-light"].map(token => {
      probe.style.backgroundColor = "var(" + token + ")";
      return getComputedStyle(probe).backgroundColor;
    });
    probe.remove();
    const hex = (colour: string) =>
      "#" +
      colour
        .match(/\d+/g)!
        .slice(0, 3)
        .map(n => Number(n).toString(16).padStart(2, "0"))
        .join("");
    const nodes = [...root.querySelectorAll("*")].filter(el => el.checkVisibility());
    const leaks = nodes
      .filter(el => defaults.includes(getComputedStyle(el).backgroundColor))
      .map(el => el.outerHTML.slice(0, 100));
    const pairs = nodes
      .filter(el =>
        el.matches(
          ".heading button, .follow, .release, .toast, .toast button, dialog :is(button, textarea, h2, p, b, .label, .count), .heading svg, .toast svg, dialog svg",
        ),
      )
      .map(el => {
        let bg = el;
        while (getComputedStyle(bg).backgroundColor === "rgba(0, 0, 0, 0)" && bg.parentElement) bg = bg.parentElement;
        return {
          ink: hex(getComputedStyle(el).color),
          bg: hex(getComputedStyle(bg).backgroundColor),
          icon: el.matches("svg"),
        };
      });
    return { leaks, pairs };
  });
  expect(leaks).toEqual([]);
  expect(pairs.length).toBeGreaterThan(0);
  for (const { ink, bg, icon } of pairs)
    expect(contrast(ink, bg), ink + " on " + bg).toBeGreaterThanOrEqual(icon ? 3 : 4.5);
}

for (const { name, id } of stories) {
  test(`${name} keeps actions clear and readable at six sizes`, async ({ page }) => {
    await page.goto(storyPath(id));
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await storyHasSettled(page);
      expect(await layoutProblems(page), width + "x" + height).toEqual([]);
      if (name.endsWith("Wada")) await checkColours(page);
      if (name.includes("soon.today"))
        await expect(page.locator(".release")).toHaveText(/Out today at .+ · in 2 hours 14 minutes/);
      if (name.endsWith("follow failed")) {
        const follow = page.getByRole("button", { name: "Follow", exact: true });
        await waitForState(follow, "rest");
        await expect(follow).toHaveAttribute("aria-pressed", "false");
        await expect(page.getByText("Try again", { exact: true })).toHaveCount(1);
        await expect(page.locator(".toast").getByRole("button", { name: "Try again" })).toBeVisible();
      }
      if (name.endsWith("follow failed") || name === "Maker follow undo") {
        await expect(page.locator(".toast")).toBeInViewport({ ratio: 1 });
      }
      if (name === "Maker follow failed" || name === "Maker follow undo") {
        await page.getByRole("button", { name: "More", exact: true }).press("ArrowDown");
        await expect(page.locator(".toast button")).toBeFocused();
      }
      if (name.endsWith("soon.own") || name.endsWith("soon.staff")) {
        const row = page.locator(".heading .actions");
        await waitForState(row.getByRole("button", { name: "Play", exact: true }), "play");
        const wished = name.endsWith("soon.own");
        const icon = row.getByRole("button", { name: wished ? "On your wishlist" : "Wishlist" });
        await expect(icon).toHaveAttribute("aria-pressed", String(wished));
        await expect(icon).toHaveText("");
        await expect(icon.locator("svg")).toBeVisible();
        if (width === 844) {
          for (const action of ["Repost", "Share"])
            await expect(row.getByRole("button", { name: action })).toBeInViewport({ ratio: 1 });
        }
      }
      if (name.endsWith("soon.own")) {
        await expect(page.getByRole("button", { name: /^Follow/ })).toHaveCount(0);
        await expect(page.getByRole("button", { name: "Get updates about Orbit Hop" })).toHaveCount(0);
      } else if (name.startsWith("Game actions")) {
        await expect(page.getByRole("button", { name: "Get updates about Orbit Hop" })).toHaveAttribute(
          "aria-pressed",
          String(name.includes("ruken.news") && !name.includes("newsoff")),
        );
      }
    }
  });
}

test("an invited playtester keeps the wishlist as an icon beside their own Start playtesting", async ({ page }) => {
  const story = Object.values(entries).find(entry => entry.name === "GamePageScreen picked");
  expect(story).toBeDefined();
  await page.goto(storyPath(story!.id));
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await storyHasSettled(page);
    const row = page.locator(".heading .actions");
    const icon = row.getByRole("button", { name: /^(Wishlist|On your wishlist)$/ });
    await expect(icon).toHaveAttribute("aria-pressed", /^(true|false)$/);
    await expect(icon).toHaveText("");
    await expect(row.locator(".wishlist .play")).toHaveCount(0);
    await expect(row.getByRole("button", { name: "Play", exact: true })).toHaveCount(0);
  }
});

test("PostReport sends only the selected reason and optional note, reusing its id on retry", async ({ page }) => {
  const ids: string[] = [];
  await page.route("**/api/reviews/sample/report", route => {
    const request = route.request();
    expect(request.method()).toBe("PUT");
    expect(request.postDataJSON()).toEqual({ reason: "private_info", note: "A home address." });
    ids.push(request.headers()["idempotency-key"]!);
    return route.fulfill({ status: ids.length === 1 ? 503 : 204 });
  });
  await page.goto(storyPath("games-game-page--post-report-wada"));
  const card = page.locator("[data-post-report]");
  await waitForState(card, "rest");
  await expect(card.getByRole("radio")).toHaveCount(5);
  await expect(card.getByRole("switch")).toHaveCount(0);
  await card.getByRole("radio", { name: "It shares someone's private info" }).click();
  const note = card.getByRole("textbox", { name: /Tell us what's wrong/ });
  await expect(note).toHaveAttribute("maxlength", "500");
  await note.fill("A home address.");
  await checkColours(page);
  await card.getByRole("button", { name: "Send report" }).click();
  await waitForState(card, "failed");
  await card.getByRole("button", { name: "Try again" }).click();
  await waitForState(card, "thanks");
  await expect(card.getByText("Thanks for telling us")).toBeVisible();
  expect(ids[0]).toBeTruthy();
  expect(ids).toEqual([ids[0], ids[0]]);
});

test("Try again after taking back an answer report repeats the same bodyless DELETE", async ({ page }) => {
  const ids: string[] = [];
  await page.route("**/api/reviews/sample/answer/report", route => {
    const request = route.request();
    expect(request.method()).toBe("DELETE");
    expect(request.postData()).toBeNull();
    ids.push(request.headers()["idempotency-key"]!);
    return route.fulfill({ status: ids.length === 1 ? 503 : 204 });
  });
  await page.goto(storyPath("games-game-page--post-report-saved-answer-wada"));
  const card = page.locator("[data-post-report]");
  await waitForState(card, "rest");
  await expect(card.getByRole("radio", { name: "It's a scam or asks for passwords" })).toBeChecked();
  await card.getByRole("button", { name: "Take back my report" }).click();
  await waitForState(card, "failed");
  await card.getByRole("button", { name: "Try again" }).click();
  await expect(card.getByRole("dialog")).toHaveCount(0);
  expect(ids[0]).toBeTruthy();
  expect(ids).toEqual([ids[0], ids[0]]);
});
