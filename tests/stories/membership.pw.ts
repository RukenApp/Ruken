// Membership in Settings, where the journeys can't go: answers that are lost, and presses that come too fast. The catalogue has no
// server, so its answers are made up here. tests/features/membership/cancel.pg.ts holds what the server does.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { waitForState } from "../support/wait.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const canceling = { state: "canceling", until: "2027-01-11T12:00:00Z" };
const screen = (page: Page) => page.locator("[data-membership]");
const button = (page: Page, name: string) => page.getByRole("dialog").getByRole("button", { name, exact: true });

/** Opens a story and answers its presses in turn. An answer of null is lost on the way. Gives back what was sent. */
async function open(page: Page, name: string, answers: (object | number | null)[]) {
  const sent: string[] = [];
  await page.route("**/api/membership/*", route => {
    sent.push(new URL(route.request().url()).pathname.split("/").at(-1)! + " " + route.request().postData());
    const answer = answers.shift() ?? null;
    return answer === null
      ? route.abort()
      : typeof answer === "number"
        ? route.fulfill({ status: answer })
        : route.fulfill({ json: answer });
  });
  const story = Object.values(entries).find(
    entry => entry.type === "story" && entry.title === "Accounts/Settings" && entry.name === name,
  )!;
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
  return sent;
}

test("Keep after a cancel whose answer was lost says what is true now", async ({ page }) => {
  // The first cancel ended it, and only its answer never came.
  const sent = await open(page, "smem free", [null, { state: "none", before: true }]);
  await button(page, "Cancel membership").click();
  await waitForState(screen(page), "asking-cancel");
  await button(page, "Cancel membership").click();
  await waitForState(screen(page), "failed");
  await expect(page.getByRole("alert")).toContainText("We couldn't tell if that went through.");
  await button(page, "Keep my membership").click();
  await waitForState(screen(page), "none");
  await expect(page.getByRole("status")).toBeFocused();
  await expect(page.getByRole("status")).toContainText("Not a member");
  await expect(button(page, "Join again")).toBeVisible();
  expect(sent).toEqual(["cancel {}", "keep {}"]);
});

test("a double click on Cancel asks once, sends once, and never reaches Keep", async ({ page }) => {
  const sent = await open(page, "smem paid", [canceling]);
  await button(page, "Cancel membership").dblclick();
  await waitForState(screen(page), "asking-cancel");
  expect(sent).toEqual([]);
  await button(page, "Cancel membership").dblclick();
  await waitForState(screen(page), "canceling");
  await expect(page.getByRole("status")).toBeFocused();
  await expect(button(page, "Keep my membership")).toBeVisible();
  expect(sent).toEqual(["cancel {}"]);
});

test("the second click of a double one leaves the focus on the words when the answer came before it", async ({
  page,
}) => {
  const sent = await open(page, "smem paid", [canceling]);
  await button(page, "Cancel membership").click();
  await waitForState(screen(page), "asking-cancel");
  // Hovering waits until the card stands still.
  await button(page, "Cancel membership").hover();
  const { x, y, width, height } = (await button(page, "Cancel membership").boundingBox())!;
  await button(page, "Cancel membership").click();
  await waitForState(screen(page), "canceling");
  await expect(page.getByRole("status")).toBeFocused();
  // Wherever it lands: where Cancel was, and on Keep.
  const keep = (await button(page, "Keep my membership").boundingBox())!;
  for (const at of [
    { x: x + width / 2, y: y + height / 2 },
    { x: keep.x + keep.width / 2, y: keep.y + keep.height / 2 },
  ]) {
    await page.mouse.move(at.x, at.y);
    await page.mouse.down({ clickCount: 2 });
    await page.mouse.up({ clickCount: 2 });
    await expect(page.getByRole("status")).toBeFocused();
  }
  expect(sent).toEqual(["cancel {}"]);
});

test("a Keep that fails says so and can be tried again", async ({ page }) => {
  const sent = await open(page, "smem canceling", [
    404,
    429,
    { state: "paid", cents: 999, until: canceling.until, renews: true },
  ]);
  await button(page, "Keep my membership").click();
  await waitForState(screen(page), "failed");
  await expect(page.getByRole("alert")).toContainText("That didn't go through.");
  await expect(page.getByRole("status")).toContainText("Cancelled");
  await expect(page.getByRole("status")).toContainText("You're a member until");
  await button(page, "Try again").click();
  // Too many presses is not the Wi-Fi's fault.
  await expect(page.getByRole("alert")).toHaveText("Too many tries. Wait a little, then try again.");
  await button(page, "Try again").click();
  await waitForState(screen(page), "paid");
  await expect(page.getByRole("status")).toBeFocused();
  await expect(page.getByRole("status")).toContainText("$9.99 a month");
  expect(sent).toEqual(["keep {}", "keep {}", "keep {}"]);
});

test("changing your mind sends nothing and goes back to the same place", async ({ page }) => {
  const sent = await open(page, "smem paid", []);
  for (const leave of [
    () => page.keyboard.press("Escape"),
    () => button(page, "Back").click(),
    () => button(page, "Keep my membership").click(),
  ]) {
    await button(page, "Cancel membership").click();
    await waitForState(screen(page), "asking-cancel");
    await leave();
    await waitForState(screen(page), "paid");
    await expect(button(page, "Cancel membership")).toBeFocused();
  }
  expect(sent).toEqual([]);
});

test("a refund says what each answer means, and leaving it cancels and keeps nothing", async ({ page }) => {
  const sent = await open(page, "smem refund", [500, 409, 429, { state: "refunded", cents: 999 }]);
  await button(page, "Ask for your money back").dblclick();
  await waitForState(screen(page), "asking-refund");
  await button(page, "Keep my membership").click();
  await waitForState(screen(page), "paid");
  await expect(button(page, "Ask for your money back")).toBeFocused();
  expect(sent).toEqual([]);

  await button(page, "Ask for your money back").click();
  await button(page, "Get my $9.99 back").click();
  for (const says of [
    "We couldn't tell if that went through.",
    "Your money couldn't go back, so nothing changed.",
    "Too many tries.",
  ]) {
    await expect(page.getByRole("alert")).toContainText(says);
    // The way out promises nothing: the money may be on its way.
    await expect(button(page, "Keep my membership")).toHaveCount(0);
    await expect(page.getByRole("dialog").locator("[data-pad-first]")).toHaveText("Back");
    await button(page, "Try again").click();
  }
  await waitForState(screen(page), "refunded");
  await expect(page.getByRole("status")).toBeFocused();
  await expect(page.getByRole("status")).toContainText("$9.99 is on its way back");
  await expect(button(page, "Join again")).toBeVisible();
  expect(sent).toEqual(Array(4).fill("refund {}"));
});

test("a refund that started says so in place of a next payment or a last day", async ({ page }) => {
  for (const name of ["smem refund started", "smem canceling, refund started"]) {
    await open(page, name, []);
    await expect(page.getByRole("status")).toContainText("A refund has started, and isn't finished yet.");
    await expect(page.getByRole("status")).not.toContainText(/Next payment|until/);
  }
});

test("money back for one of two payments says they stay a member", async ({ page }) => {
  await open(page, "smem refund, paid twice", [{ state: "refunded", cents: 999, stays: true }]);
  await button(page, "Ask for your money back").click();
  await expect(page.getByRole("dialog")).toContainText("Another payment covers these days, so you stay a member.");
  await expect(page.getByRole("dialog")).not.toContainText("your membership ends now");
  await button(page, "Get my $9.99 back").click();
  await waitForState(screen(page), "refunded");
  await expect(page.getByRole("status")).toContainText("so you're still a member.");
  await expect(button(page, "Join again")).toHaveCount(0);
});

test("nobody is offered money that can't go back", async ({ page }) => {
  await open(page, "smem paid", []);
  await expect(button(page, "Cancel membership")).toBeVisible();
  await expect(button(page, "Ask for your money back")).toHaveCount(0);
  await expect(page.getByRole("dialog")).not.toContainText("can be refunded");
});

test.describe("in Auckland", () => {
  test.use({ timezoneId: "Pacific/Auckland" });
  test("the last day is the one it is where the person is", async ({ page }) => {
    await open(page, "smem canceling", []);
    // It is still January 11 in UTC.
    await expect(page.getByRole("status")).toContainText("You're a member until January 12, 2027");
  });
});
