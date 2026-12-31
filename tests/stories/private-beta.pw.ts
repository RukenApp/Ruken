// While Ruken is invite only: what the sign-up card says and sends, and what someone on the wait list is offered.
import { expect, test, type Page } from "@playwright/test";
import { words } from "../../src/lib/words/en.ts";
import { words as email } from "../../src/lib/words/email/en.ts";
import { words as invites } from "../../src/lib/words/invites/en.ts";
import { words as site } from "../../src/lib/words/public/en.ts";
import { storyHasSettled, storyPath } from "./support/story.ts";

const PHONE = [360, 640] as const,
  SIDEWAYS = [844, 390] as const,
  SHORT = [667, 330] as const,
  COMPUTER = [1440, 900] as const;
async function open(page: Page, story: string, [width, height]: readonly [number, number] = COMPUTER) {
  await page.setViewportSize({ width, height });
  await page.goto(storyPath(story));
  await storyHasSettled(page);
}
const card = (page: Page) => page.getByRole("dialog");
const sheet = "accounts-gettinginsheets--";

for (const size of [PHONE, SIDEWAYS, SHORT, COMPUTER] as const)
  test(`the sign-up card says first that joining means waiting at ${size.join("x")}`, async ({ page }) => {
    await open(page, sheet + "signup-wait-list", size);
    await expect(card(page).getByRole("heading", { name: invites.join })).toBeVisible();
    await expect(card(page).getByText(invites.waiting.email)).toBeInViewport();
    await expect(card(page).getByRole("button", { name: email.gettingIn.text })).toBeInViewport();
  });

test("an invite's card has no wait in it, and one that is used up says so", async ({ page }) => {
  await open(page, sheet + "signup-invited");
  await expect(card(page).getByRole("heading", { name: invites.signUp.invited })).toBeVisible();
  await expect(card(page).locator("[data-queue]")).toHaveCount(0);
  await open(page, sheet + "signup-invite-used-up");
  await expect(card(page).locator("[data-queue]")).toHaveText(`${invites.signUp.old} ${invites.waiting.email}`);
});

test("the invite goes with the code, and not before it", async ({ page }) => {
  const sent: Record<string, unknown>[] = [];
  await page.route("**/api/accounts/getting-in", route => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    sent.push(body);
    return route.fulfill({
      json: body.step === "code" ? { outcome: "verified", adult: true, waits: false } : { outcome: "sent" },
    });
  });
  await open(page, sheet + "signup-invited");
  // Email comes first here: it surely arrives.
  await card(page).getByLabel(words.field.email).and(page.locator("input")).fill("dana@example.com");
  await card(page).locator('input[autocomplete="new-password"]').fill("eight123");
  for (const [label, choice] of [
    [words.field.month, "March"],
    [words.field.day, "14"],
    [words.field.year, "1990"],
  ] as const) {
    await card(page).getByRole("button", { name: label, exact: true }).click();
    await page.getByRole("searchbox").fill(choice);
    await page.locator(".choice").filter({ hasText: choice }).first().click();
  }
  await card(page).getByRole("button", { name: email.gettingIn.text }).click();
  await card(page).getByLabel(email.code.label).fill("481927");
  await expect.poll(() => sent.at(-1)?.step).toBe("code");
  expect(sent[0]).not.toHaveProperty("invite");
  expect(sent.at(-1)).toMatchObject({ code: "481927", invite: "aB3_-aB3_-aB3_-aB3_-aB" });
});

test("a card that asks someone to sign in offers the wait list, and to someone on it nothing they can't do", async ({
  page,
}) => {
  await open(page, "cards-shared-cards--sign-in-ask-card-private-beta");
  await expect(card(page).getByRole("button", { name: invites.join })).toBeVisible();
  await expect(card(page).getByText(words.signInAsk.make)).toHaveCount(0);
  await open(page, "cards-shared-cards--sign-in-ask-card-on-the-wait-list");
  await expect(card(page).getByRole("heading", { name: invites.waiting.title })).toBeVisible();
  await expect(card(page).getByText(invites.join)).toHaveCount(0);
  await expect(card(page).getByRole("button", { name: words.common.signIn, exact: true })).toHaveCount(0);
});

test("the opening screen and both tops of a public page say Private beta, and only while it is on", async ({
  page,
}) => {
  const label = page.getByText(invites.beta, { exact: true });
  await open(page, "pages-pages--opening-screen-private-beta", PHONE);
  await expect(label).toBeVisible();
  for (const size of [PHONE, SIDEWAYS, COMPUTER]) {
    await open(page, "pages-home--private-beta", size);
    await expect(label.filter({ visible: true })).toHaveCount(1);
  }
  await open(page, "pages-home--picked-today", PHONE);
  await expect(label).toHaveCount(0);
});

test("Home's main button joins the wait list, or opens the feed for someone who is on it, and Play is no dead end", async ({
  page,
}) => {
  const pick = page.locator("[data-pick]"),
    main = pick.locator("[data-pad-first]");
  for (const size of [PHONE, SIDEWAYS, COMPUTER]) {
    await open(page, "pages-home--private-beta", size);
    await expect(main).toHaveText(invites.join);
    await expect(main).toHaveAttribute("href", /^\/sign-up\?next=%2Fplay%2F/);
    await expect(pick.getByRole("link", { name: site.home.watch })).toHaveAttribute("href", "/feed");
    await expect(pick.getByRole("link", { name: site.home.play, exact: true })).toHaveCount(0);
  }
  await open(page, "pages-home--private-beta-on-the-wait-list", PHONE);
  await expect(main).toHaveText(site.home.watch);
  await expect(main).toHaveAttribute("href", "/feed");
  await expect(pick.getByRole("link", { name: invites.join })).toHaveCount(0);
});

test("only someone who can be emailed is promised a message", async ({ page }) => {
  await open(page, "pages-pages--waiting-page-by-email", PHONE);
  await expect(page.locator("[data-waiting]")).toContainText(invites.waiting.email);
  await open(page, "pages-pages--waiting-page-by-phone-and-no-name-yet", PHONE);
  await expect(page.locator("[data-waiting]")).toContainText(invites.waiting.phone);
  await expect(page.locator("[data-waiting]")).not.toContainText(/text you/i);
});
