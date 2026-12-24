// Who can be paid, what Payday says to look at first and one payment, where the catalogue test cannot see: what asking about a wallet sends and says,
// and where the links go. The catalogue has no server, so its addresses are answered here.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { LAYOUTS } from "../support/phone.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as { entries: Record<string, StoryEntry> };
const stories = Object.values(entries).filter(entry => entry.title === "Staff" && /^(?:WhoCanBePaid|PaymentPage|Payday look) /.test(entry.name));

async function open(page: Page, name: string) {
  await page.goto(storyPath(stories.find(story => story.name === name)!.id));
  await storyHasSettled(page);
}
/** What was sent to ask somebody, each answered the same way. */
async function asks(page: Page, answer: { status?: number; json?: object }) {
  const sent: [string, unknown][] = [];
  await page.route("**/api/staff/money/people/*/confirm", route => {
    sent.push([new URL(route.request().url()).pathname, route.request().postDataJSON()]);
    return route.fulfill(answer);
  });
  return sent;
}

for (const story of stories)
  test(`${story.name} fits at every size`, async ({ page }) => {
    await page.goto(storyPath(story.id));
    await storyHasSettled(page);
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  });

for (const [name, list] of [["WhoCanBePaid ready", "[data-person]"], ["Payday look at these first", "[data-look] li"]] as const)
  test(`${name} asks about a wallet in one press, and says who was asked`, async ({ page }) => {
    const sent = await asks(page, { json: { asked: true } });
    await open(page, name);
    await page.locator(list, { hasText: "Dana Marsh" }).getByRole("button", { name: "Ask them to confirm" }).click();
    await expect(page.getByText("We asked Dana Marsh to confirm their new wallet. They aren't paid until they do.")).toBeVisible();
    expect(sent).toEqual([["/api/staff/money/people/dana/confirm", { ask: true }]]);
  });

test("says when somebody asked them before", async ({ page }) => {
  await asks(page, { status: 409, json: { says: "We asked them already." } });
  await open(page, "WhoCanBePaid ready");
  await page.getByRole("button", { name: "Ask them to confirm" }).click();
  await expect(page.getByText("We asked them already.")).toBeVisible();
});

test("finds somebody by name, and only in a long list", async ({ page }) => {
  await open(page, "WhoCanBePaid who can't");
  await expect(page.getByRole("textbox")).toHaveCount(0);
  await open(page, "WhoCanBePaid many");
  await expect(page.locator("[data-person]")).toHaveCount(50);
  await page.getByRole("textbox", { name: "Search by name" }).fill("MAKER 12");
  await expect(page.locator("[data-person]")).toHaveCount(1);
});

test("opens a buyer's account only after a why", async ({ page }) => {
  await open(page, "PaymentPage an extra");
  await expect(page.getByRole("link", { name: "Open their account" })).toHaveCount(0);
  await open(page, "PaymentPage after the why");
  await expect(page.getByRole("link", { name: "Open their account" })).toHaveAttribute("href", "/staff/accounts/tomtom");
  await open(page, "PaymentPage read only");
  await expect(page.locator("[data-why-gate]")).toHaveCount(0);
  await open(page, "PaymentPage a dispute to answer");
  await expect(page.getByRole("link", { name: "Open the dispute" })).toHaveAttribute("href", "/staff/money/disputes/one");
});
