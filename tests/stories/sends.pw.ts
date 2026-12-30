import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";
import { waitForState } from "../support/wait.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};

async function open(page: Page, name: string) {
  const story = Object.values(entries).find(entry => entry.name === name)!;
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
}

const sizes = [
  [360, 640],
  [820, 1180],
  [844, 390],
  [1440, 900],
  [360, 540],
  [844, 320],
] as const;
for (const [width, height] of sizes) {
  test(`SendCard keeps the picked face and All friends clear of the actions at ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    for (const state of ["picked beyond five", "sent"]) {
      await open(page, "SendCard, " + state);
      await waitForState(page.locator("dialog .share"), state === "sent" ? "sent" : "one");
      const selected = page.getByRole("button", { name: state === "sent" ? "Ava" : "Sam", exact: true });
      await expect(selected).toHaveAttribute("aria-pressed", "true");
      await expect(selected.getByRole("img")).toBeInViewport({ ratio: 1 });
      const all = page.locator(".faces button:last-child .who");
      expect(await all.evaluate(label => label.scrollWidth <= label.clientWidth)).toBe(true);
      const faces = (await page.locator(".faces").boundingBox())!;
      const actions = (await page.locator("dialog .actions").boundingBox())!;
      expect(faces.y + faces.height <= actions.y || faces.x + faces.width <= actions.x).toBe(true);
    }
  });
}

test("SendCard searches all friends, keeps a retry id and undoes only after confirmation", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  const friends = ["Ava", "Leo", "Mia", "Noah", "Zoe", "Sam"].map(name => ({
    name,
    handle: name.toLowerCase(),
    photoKey: null,
  }));
  const ids: string[] = [];
  await page.route("**/api/friends", route => route.fulfill({ json: { friends } }));
  await page.route("**/api/sends", route => {
    expect(route.request().postDataJSON()).toEqual({ game: "moss-runner", to: ["sam"] });
    ids.push(route.request().headers()["idempotency-key"]!);
    return ids.length === 1 ? route.fulfill({ status: 429 }) : route.fulfill({ json: { sent: 1 } });
  });
  let attempts = 0;
  await page.route("**/api/commands/*/undo", route => {
    expect(new URL(route.request().url()).pathname).toBe("/api/commands/" + ids[0] + "/undo");
    expect(route.request().postData()).toBeNull();
    expect(route.request().headers()["idempotency-key"]).toBeUndefined();
    return ++attempts === 1 ? route.fulfill({ status: 503 }) : route.fulfill({ json: { undone: true } });
  });
  await open(page, "SendCard, live");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const state = (value: string) => waitForState(page.locator("dialog .share"), value);
  await state("nobody");
  await button("All friends").click();
  await state("all");
  await page.getByRole("searchbox").fill("sam");
  await button("Sam").click();
  await button("Back").click();
  await state("one");
  await expect(button("Sam")).toHaveAttribute("aria-pressed", "true");
  await button("Send to Sam").click();
  await state("failed");
  await button("Try again").click();
  await state("sent");
  expect(ids[0]).toMatch(/^[a-f0-9-]{36}$/);
  expect(ids[1]).toBe(ids[0]);
  await button("Undo").click();
  await state("failed");
  await expect(page.getByText("Sent to Sam")).toBeVisible();
  await button("Try again").click();
  await state("undone");
  expect(attempts).toBe(2);
});

test("SendCard retries loading and queues a send until the connection returns", async ({ page, context }) => {
  let loads = 0;
  let sends = 0;
  await page.route("**/api/friends", route =>
    ++loads === 1
      ? route.fulfill({ status: 503 })
      : route.fulfill({ json: { friends: [{ handle: "ava", name: "Ava", photoKey: null }] } }),
  );
  await page.route("**/api/sends", route => {
    sends++;
    return route.fulfill({ json: { sent: 1 } });
  });
  await open(page, "SendCard, live");
  const card = page.locator("dialog .share");
  await waitForState(card, "failed");
  await page.getByRole("button", { name: "Try again" }).click();
  await waitForState(card, "nobody");
  await page.getByRole("button", { name: "Ava", exact: true }).click();
  await context.setOffline(true);
  await page.getByRole("button", { name: "Send to Ava" }).click();
  await waitForState(card, "sending");
  await expect(card.getByText("Waiting for a connection.")).toBeVisible();
  expect(sends).toBe(0);
  await context.setOffline(false);
  await waitForState(card, "sent");
  expect(sends).toBe(1);
});
