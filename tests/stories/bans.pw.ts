// Gone for good and a refund's second yes, where the journeys can't go: the one person who can answer an ask is alone, which staff who share one
// preview never are. The catalogue has no server, so its answers are made up here. tests/features/staff/bans.pg.ts holds
// what the server does.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as {
  entries: Record<string, StoryEntry>;
};
async function open(page: Page, name: string) {
  const story = Object.values(entries).find(
    entry => entry.type === "story" && entry.title === "Staff" && entry.name === name,
  )!;
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
}

const none = { next: "warning", onStaff: false, strikes: [], holds: [], hold: null, ask: null, bans: null };
const gone = { id: "h9", reason: "threats", at: "2026-12-17T18:00Z", until: null, state: "now" };
const closed = { ...none, holds: [gone], hold: gone };
const waits = {
  ...none,
  ask: {
    id: "k".repeat(24),
    kind: "ban",
    about: { id: "a".repeat(24), name: "Dana Marsh" },
    by: "Ava",
    mine: true,
    reason: "threats",
    why: "Said where they live.",
    at: "2026-12-17T18:00Z",
    seat: "alone",
  },
};
const call = (page: Page) => page.locator("[data-account-call]");

test("the owner alone confirms it while solo", async ({ page }) => {
  const sent: string[] = [];
  let lost = true;
  await page.route("**/api/staff/asks**", async route => {
    const request = route.request();
    sent.push(request.method() + " " + request.postData());
    if (request.method() === "POST") return route.fulfill({ json: { standing: waits } });
    // The first yes gets no answer.
    if (lost) {
      lost = false;
      return route.abort();
    }
    return route.fulfill({ json: { standing: closed } });
  });
  await open(page, "AccountCall ban alone");
  const card = page.getByRole("dialog"),
    close = card.getByRole("button", { name: "Close it for good" });
  await expect(card).toContainText("It's just you, so your yes is enough.");
  await close.click();
  await expect(card.getByRole("alert")).toHaveText("We couldn’t confirm your decision. Try again.");
  // The same button only answers what was already asked.
  await close.click();
  await expect(card).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText("Gone for good.");
  await expect(call(page)).toContainText("This account is gone for good.");
  await expect(call(page)).toBeFocused();
  const ask =
    "POST " + JSON.stringify({ kind: "ban", account: "a".repeat(24), reason: "threats", why: "Said where they live." });
  expect(sent).toEqual([ask, 'PUT {"do":"yes"}', 'PUT {"do":"yes"}']);
});

test("another reason after a lost yes takes the first ask back, so the record says the new one", async ({ page }) => {
  const sent: string[] = [];
  let asks = 0;
  await page.route("**/api/staff/asks**", async route => {
    const request = route.request(),
      body = request.postDataJSON() as { do?: string; reason?: string; why?: string };
    sent.push([request.method(), body.do ?? body.reason, body.why].filter(Boolean).join(" "));
    if (request.method() === "POST")
      return route.fulfill({
        json: {
          standing: {
            ...waits,
            ask: { ...waits.ask, reason: body.reason, why: body.why, id: String(++asks).repeat(24) },
          },
        },
      });
    if (body.do === "take-back") return route.fulfill({ json: { standing: { ...none, bans: "alone" } } });
    return asks === 1 ? route.abort() : route.fulfill({ json: { standing: closed } });
  });
  await open(page, "AccountCall ban alone");
  const card = page.getByRole("dialog"),
    close = card.getByRole("button", { name: "Close it for good" });
  await close.click();
  await expect(card.getByRole("alert")).toBeVisible();
  await card.getByRole("radio", { name: "Fraud" }).click();
  await close.click();
  await expect(card).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText("Gone for good.");
  const why = "Said where they live.";
  expect(sent).toEqual(["POST threats " + why, "PUT yes", "PUT take-back", "POST fraud " + why, "PUT yes"]);
});

test("an answer takes the ask away, and the page under it can be pressed again", async ({ page }) => {
  await page.route("**/api/staff/asks/*", route =>
    route.fulfill({
      status: 409,
      json: { says: "Someone already answered this.", standing: { ...none, bans: "ask" } },
    }),
  );
  await open(page, "AskCard no");
  await page.getByRole("dialog").getByRole("button", { name: "No, keep it open" }).click();
  await expect(page.locator("[data-ask]")).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText("Someone already answered this.");
  await expect(call(page)).toBeFocused();
  await call(page).getByRole("button", { name: "Suspend" }).click();
  await expect(page.getByRole("dialog", { name: "Suspend Dana Marsh?" })).toBeVisible();
});

const nobody = { open: true, may: true, last: null, step: null, given: null, ask: null, waits: null };
test("a yes to a refund on the Desk takes the ask away, and an answer that was lost can be sent again", async ({
  page,
}) => {
  const sent: string[] = [];
  await page.route("**/api/staff/asks/*", route => {
    sent.push(route.request().method() + " " + route.request().postData());
    return sent.length === 1 ? route.abort() : route.fulfill({ json: { standing: null, refund: nobody } });
  });
  await open(page, "Desk refund yes");
  const card = page.getByRole("dialog"),
    yes = card.getByRole("button", { name: "Yes, refund it" });
  await expect(card).toContainText("Kai asks: refund $9.99 to Dana Marsh?");
  await yes.click();
  await expect(card.getByRole("alert")).toHaveText("We couldn’t confirm your decision. Try again.");
  await yes.click();
  await expect(card).toHaveCount(0);
  await expect(page.locator("[data-ask]")).toHaveCount(1);
  await expect(page.getByRole("status")).toHaveText("Refunded $9.99.");
  await expect(page.locator("main .list")).toBeFocused();
  expect(sent).toEqual(['PUT {"do":"yes"}', 'PUT {"do":"yes"}']);
  // Someone who can't look anyone up gets no way to an account that would not open.
  await expect(page.locator("[data-ask]").getByRole("link")).toHaveCount(1);
  await open(page, "Desk refund asks, read only");
  await expect(page.locator("[data-ask]")).toHaveCount(2);
  await expect(page.locator("[data-ask]").getByRole("link")).toHaveCount(0);
});

test("a no to a refund on the account shows who said it, and the button is back", async ({ page }) => {
  await page.route("**/api/staff/asks/*", route =>
    route.fulfill({
      json: {
        standing: null,
        refund: {
          ...nobody,
          last: { id: "p1", at: "2026-11-09T12:00Z", cents: 999 },
          step: "ask",
          given: "2026-12-17T12:00Z",
          ask: { state: "no", by: "Noor" },
        },
      },
    }),
  );
  await open(page, "AskCard refund no");
  await page.getByRole("dialog").getByRole("button", { name: "No, don't refund it" }).click();
  const tile = page.locator("[data-refund]");
  await expect(page.locator("[data-ask]")).toHaveCount(0);
  await expect(tile).toContainText("Noor said no");
  await expect(tile).toBeFocused();
  await expect(tile.getByRole("button", { name: "Refund last payment" })).toBeVisible();
});

test("a yes in Safety moves them to those gone for good", async ({ page }) => {
  await page.route("**/api/staff/asks/*", route => route.fulfill({ json: { standing: closed } }));
  await open(page, "Safety answering");
  await page.getByRole("dialog").getByRole("button", { name: "Yes, close it" }).click();
  await expect(page.locator("[data-ask]")).toHaveCount(1);
  await expect(page.locator(".tile", { hasText: "Gone for good" })).toContainText("Theo asked, Ava said yes");
  await expect(page.locator(".tile", { hasText: "Suspended now" })).not.toContainText("Dana Marsh");
  await expect(page.locator("main .list")).toBeFocused();
  // The other ask still opens its card.
  await page.getByRole("button", { name: "Take it back" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
});
