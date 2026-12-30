import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { LAYOUTS } from "../support/phone.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const stories = Object.values(entries).filter(entry => entry.title === "Creator studio/Link a stream");
async function open(page: Page, name: string) {
  await page.goto(storyPath(stories.find(story => story.name === name)!.id));
  await storyHasSettled(page);
}

for (const { name } of stories)
  test(`#c-link / ${name}`, async ({ page }) => {
    await open(page, name);
    await expect(page.getByRole("heading", { name: "Link where you stream" })).toBeVisible();
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      expect(
        await page.locator("section.rk-solid :is(button, p, h1, bdi)").evaluateAll(items =>
          items
            .filter(item => {
              const { left, right } = item.getBoundingClientRect();
              return left < 0 || right > innerWidth + 1;
            })
            .map(item => item.textContent),
        ),
      ).toEqual([]);
      await checkAxe(page);
    }
  });

test("before leaving, the permission is visible and a young member gets no link button", async ({ page }) => {
  await open(page, "link");
  await expect(page.getByText(/We show your live stream/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Link Twitch/ })).toBeVisible();
  await open(page, "under 18");
  await expect(page.getByText("You can link a stream when you're 18.")).toBeVisible();
  await expect(page.getByRole("button", { name: /Link (Twitch|Kick)/ })).toHaveCount(0);
  await open(page, "under 18 with streams off");
  await expect(page.locator("section[data-channel]")).toHaveAttribute("data-channel", "none");
  await expect(page.getByText("Your streams don't show on Ruken right now.")).toHaveCount(0);
  await open(page, "taken or retained");
  await expect(page.locator("section[data-channel]")).toHaveAttribute("data-channel", "taken");
  await expect(page.getByRole("alert")).toHaveText("You can't link that Twitch right now.");
});

test("unlink takes a second press, and says what stays before sending anything", async ({ page }) => {
  const methods: string[] = [];
  await page.route("**/api/creators/streams/twitch", route => {
    methods.push(route.request().method());
    return route.fulfill({ status: 204 });
  });
  await open(page, "linked");
  const ask = page.getByRole("button", { name: "Unlink Twitch?" });
  await ask.press("Enter");
  await expect(page.getByText(/We hide it now and delete it after 7 days/)).toBeVisible();
  await page.getByRole("button", { name: "Keep it linked" }).click();
  expect(methods).toEqual([]);
  await ask.click();
  await page.getByRole("button", { name: "Unlink", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Twitch unlinked");
  expect(methods).toEqual(["DELETE"]);
});
