// Bring a fan, where the catalogue test cannot see: what each state says, that long names fit at the four layouts, and that the link goes to the clipboard.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { LAYOUTS } from "../support/phone.ts";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const stories = Object.values(entries).filter(entry => entry.title === "Studio/Bring a fan");
const studio = (page: Page) => page.locator(".studio");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
async function open(page: Page, name: string) {
  await page.goto(storyPath(stories.find(story => story.name === name)!.id));
  await storyHasSettled(page);
}

for (const story of stories)
  test(`Bring a fan / ${story.name}`, async ({ page }) => {
    await open(page, story.name);
    // The card on Money has no main button, because Money has its own, and nothing is shared from a link that brings nobody.
    const shares = !story.name.startsWith("on Money") && !/game out|game is gone/.test(story.name);
    await expect(studio(page).locator(".button.main:visible")).toHaveText(shares ? ["Share your link"] : []);
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      await storyHasSettled(page);
      expect(
        await studio(page)
          .locator("h1, h2, h3, p, span, strong, .button, .copy")
          .evaluateAll(all =>
            all
              .filter(one => {
                const { left, right, width } = one.getBoundingClientRect();
                return (
                  width > 0 &&
                  (left < 0 ||
                    right > innerWidth + 1 ||
                    (one.scrollWidth > one.clientWidth + 1 && getComputedStyle(one).display !== "inline"))
                );
              })
              .map(one => one.textContent),
          ),
      ).toEqual([]);
      await checkAxe(page);
    }
  });

test("says how many joined, what they brought and when the first one's 12 months end", async ({ page }) => {
  const brought = page.locator("[data-brought] p"),
    months = page.locator("[data-months] li");
  await open(page, "fans");
  await expect(brought).toHaveText([
    /^4 fans · joined from your link\s*\$8\.80 in November 2026$/,
    /^First fan's 12 months end\s*August 4, 2027$/,
  ]);
  await expect(months).toHaveCount(0);
  await open(page, "a fan's 12 months ended");
  await expect(brought.last()).toHaveText(/^Still counting · 1 fan's 12 months ended\s*3 fans$/);
  // Nobody paid yet, so there is no amount and no day.
  await open(page, "fans who didn't pay yet");
  await expect(brought).toHaveText(["1 fan · joined from your link"]);
  await open(page, "many fans and a long name");
  await expect(months).toHaveText([
    "November 2026$14,580.12",
    "October 2026$0.00",
    "September 2026−$2.35",
    "August 2026$1,220.20",
  ]);
});

test("says that fans count from their first payment, until someone can be paid", async ({ page }) => {
  const beta = page.getByText("Fans who join now count from their first payment.", { exact: true });
  await open(page, "no fans yet");
  await expect(beta).toBeVisible();
  await expect(page.getByRole("heading", { name: "No fans yet" })).toBeVisible();
  await open(page, "fans");
  await expect(beta).toHaveCount(0);
});

test("has no link and no code while the link brings nobody", async ({ page }) => {
  await open(page, "no game out");
  await expect(page.locator("[data-no-game]")).toHaveText(
    "Your link works once a game of yours is out and your own page is up.",
  );
  await expect(studio(page)).not.toContainText("ruken.io/join");
  await expect(page.locator("[data-link], .empty")).toHaveCount(0);
});

test("copies the whole link, and shows its code only where there is room", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text: string) => {
          document.documentElement.dataset.copied = text;
        },
      },
    });
  });
  await open(page, "no fans yet");
  await expect(page.getByText("ruken.io/join/@pixelfern", { exact: true })).toBeVisible();
  await button(page, "Copy link").click();
  await expect(button(page, "Copied")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-copied", "https://ruken.io/join/@pixelfern");
  const code = page.getByRole("img", { name: "QR code for your link" });
  for (const [width, height, shown] of [
    [360, 640, false],
    [844, 390, false],
    [820, 1180, true],
    [1440, 900, true],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect(code, `${width}`).toBeVisible({ visible: shown });
  }
});

test("shares the link with other apps, and says nothing of friends on Ruken", async ({ page }) => {
  await open(page, "no fans yet");
  await button(page, "Share your link").click();
  const card = page.getByRole("dialog");
  await expect(card).toContainText("Copy the link, or send it with another app.");
  await expect(card).not.toContainText("friends");
  await card.getByRole("button", { name: "More ways", exact: true }).click();
  await card.getByRole("button", { name: "QR code", exact: true }).click();
  await expect(card.getByRole("img", { name: "QR code for your link" })).toBeVisible();
  await card.getByRole("button", { name: "Close", exact: true }).click();
  await expect(card).toHaveCount(0);
});

test("the join page says whose link it is only when it came from one", async ({ page }) => {
  const story = (name: string) =>
      Object.values(entries).find(entry => entry.title === "Membership/Join" && entry.name === name)!,
    sent: unknown[] = [];
  await page.route("**/api/membership/checkout", route => {
    sent.push(route.request().postDataJSON());
    return route.abort();
  });
  for (const [name, says] of [
    ["join", false],
    ["join from a maker's link", true],
  ] as const) {
    await page.goto(storyPath(story(name).id));
    await storyHasSettled(page);
    await expect(page.getByText("You're joining from Pixel Fern's link.", { exact: true })).toHaveCount(says ? 1 : 0);
    await expect(
      page.getByText(
        "Once you pay for a membership, half of what you add to the makers' pool goes to Pixel Fern for 12 months. It costs you nothing extra.",
        { exact: true },
      ),
    ).toHaveCount(says ? 1 : 0);
    await page.locator("[data-join] .button.main").click();
    await expect(page.locator("[data-join]")).toHaveAttribute("data-state", "offline");
  }
  const press = { idempotencyKey: expect.any(String), next: "/play/test-orbit-hop" };
  expect(sent).toEqual([press, { ...press, from: "pixelfern" }]);
});
