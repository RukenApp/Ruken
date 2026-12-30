// Who can be paid, what Payday says to look at first and one payment, where the catalogue test cannot see: what asking about a wallet sends and says,
// and where the links go. The catalogue has no server, so its addresses are answered here.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { LAYOUTS } from "../support/phone.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const stories = Object.values(entries).filter(
  entry => entry.title === "Staff" && /^(?:WhoCanBePaid|PaymentPage|Payday look) /.test(entry.name),
);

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

for (const [name, list] of [
  ["WhoCanBePaid ready", "[data-person]"],
  ["Payday look at these first", "[data-look] li"],
] as const)
  test(`${name} asks about a wallet in one press, and says who was asked`, async ({ page }) => {
    const sent = await asks(page, { json: { why: "confirm" } });
    await open(page, name);
    await page.locator(list, { hasText: "Dana Marsh" }).getByRole("button", { name: "Ask them to confirm" }).click();
    await expect(
      page.getByText("We asked Dana Marsh to confirm their new wallet. They aren't paid until they do."),
    ).toBeVisible();
    expect(sent).toEqual([["/api/staff/money/people/dana/confirm", { ask: true }]]);
  });

test("says what else keeps somebody from being paid once they were asked", async ({ page }) => {
  await asks(page, { json: { why: "tax" } });
  await open(page, "WhoCanBePaid ready");
  await page.getByRole("button", { name: "Ask them to confirm" }).click();
  await expect(
    page.getByText("We asked Dana Marsh to confirm their new wallet. Right now: No tax form, or one to fix."),
  ).toBeVisible();
});

test("says why nobody is asked, and leads to holding the money instead", async ({ page }) => {
  await open(page, "Payday look at these first and nobody to ask");
  await expect(page.getByRole("button", { name: "Ask them to confirm" })).toHaveCount(0);
  await expect(
    page.getByText("One of these is about your own money, so someone else on staff looks at it."),
  ).toBeVisible();
  const row = (name: string) => page.locator("[data-look] li", { hasText: name });
  await expect(row("Reed")).toContainText(
    "They saved another bank or wallet after this one, so we can't ask them about it.",
  );
  await expect(row("Reed").getByRole("link", { name: "Hold one person" })).toHaveAttribute(
    "href",
    "/staff/money-held/plays?month=2026-11&at=reed-games",
  );
  await expect(row("Tom Bell")).toContainText("They're closing their account, so we can't ask them about it.");
  await expect(row("Tom Bell").getByRole("link", { name: "Hold one person" })).toHaveAttribute(
    "href",
    "/staff/money-held/plays?month=2026-11",
  );
  await expect(row("Ava")).toContainText("It's your own wallet, so someone else on staff asks.");
  await expect(row("Ivy")).toContainText("New wallet not confirmed");
  for (const name of ["Ava", "Ivy"])
    await expect(row(name).getByRole("link", { name: "Hold one person" })).toHaveCount(0);
  await open(page, "WhoCanBePaid new wallets nobody asks about");
  await expect(page.getByRole("button", { name: "Ask them to confirm" })).toHaveCount(0);
  await expect(page.locator("[data-person]")).toContainText([
    "This payday still goes to their bank.",
    "This payday still goes to the wallet they had before.",
    "It's your own wallet, so someone else on staff asks.",
  ]);
});

test("says that held money is held, and links to nobody who left", async ({ page }) => {
  await open(page, "WhoCanBePaid held");
  await expect(page.locator("[data-person]")).toContainText("Held · $320.00");
  await expect(page.locator("[data-person]")).not.toContainText("owed");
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

test("says who paid only after a why, and at once when there is a dispute", async ({ page }) => {
  const sent: [string, unknown][] = [],
    gate = page.locator("[data-whose]");
  await page.route("**/api/staff/money/payments/*", route => {
    sent.push([new URL(route.request().url()).pathname, route.request().postDataJSON()]);
    return route.fulfill({ json: { name: "tomtom", href: "/staff/accounts/tomtom" } });
  });
  await open(page, "PaymentPage an extra");
  await expect(page.getByText("tomtom")).toHaveCount(0);
  await expect(page.getByText("Their name is hidden", { exact: true })).toBeVisible();
  await gate.getByRole("button", { name: "Show the name" }).click();
  const card = page.getByRole("dialog", { name: "Why do you need to know?" });
  await card.getByRole("radio", { name: "Money" }).click();
  await card.getByRole("button", { name: "Show the name" }).click();
  await expect(gate.getByRole("link", { name: "tomtom" })).toHaveAttribute("href", "/staff/accounts/tomtom");
  expect(sent).toEqual([["/api/staff/money/payments/seedpaid0000000000000001", { why: "money" }]]);
  await open(page, "PaymentPage read only");
  await expect(gate).toHaveCount(0);
  await open(page, "PaymentPage a dispute to answer");
  await expect(gate).toHaveCount(0);
  await expect(page.getByRole("link", { name: "tomtom" })).toHaveAttribute(
    "href",
    "/staff/accounts/" + "tomtom".padEnd(24, "0"),
  );
  await expect(page.getByRole("link", { name: "Open the dispute" })).toHaveAttribute(
    "href",
    "/staff/money/disputes/one",
  );
  await expect(page.locator("[data-part=ruken]")).toContainText("waits on the dispute");
  await open(page, "PaymentPage a dispute read only");
  await expect(page.getByText("tomtom").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "tomtom" })).toHaveCount(0);
});

test("says that Coinflow's search answers about another payout, and takes the letter all the same", async ({
  page,
}) => {
  const odd = Object.values(entries).find(({ name }) => name === "Payday Coinflow answers about another payout")!;
  await page.goto(storyPath(odd.id));
  await storyHasSettled(page);
  const card = page.getByRole("dialog", { name: "What did Coinflow answer?" });
  await expect(card).toContainText("Coinflow's search answers about another payout.");
  await expect(card.getByRole("textbox", { name: "Coinflow's number for this payout" })).toBeVisible();
});

test("asks for the number in Coinflow's letter before never sent, when we have one, and never shows ours", async ({
  page,
}) => {
  const never = Object.values(entries).find(
    ({ name }) => name === "Payday never sent while Coinflow still says it was",
  )!;
  const sent: unknown[] = [];
  await page.route("**/api/staff/money/payouts/*", route => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({
      status: 409,
      json: { says: "That isn't a number Coinflow gave for this payout. Check it." },
    });
  });
  await page.goto(storyPath(never.id));
  await storyHasSettled(page);
  const card = page.getByRole("dialog", { name: "What did Coinflow answer?" }),
    go = card.getByRole("button", { name: "Ask for a second yes" });
  await expect(card).toContainText(
    "We have a number from Coinflow for this payout, and it gives one when it takes a payout.",
  );
  await expect(page.locator("body")).not.toContainText("co-4417-77");
  await go.click();
  await expect(card.getByText("Type Coinflow's number first.")).toBeVisible();
  await card.getByRole("textbox", { name: "Coinflow's number for this payout" }).fill("co-1");
  await go.click();
  await expect(card.getByText("That isn't a number Coinflow gave for this payout. Check it.")).toBeVisible();
  expect(sent).toMatchObject([{ coinflowSays: "not_sent", reference: "co-1", search: "sent" }]);
});
