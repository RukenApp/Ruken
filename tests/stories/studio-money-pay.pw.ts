// How someone is paid, where the catalogue test cannot see: one main action a screen, a whole wallet at every size, and what each answer leads to.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { PAD, plugInPad, pressPad } from "../support/pad.ts";
import { LAYOUTS } from "../support/phone.ts";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const stories = Object.values(entries).filter(entry => entry.title === "Studio/How you're paid");
const WALLET = "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed";
/** The main button of each story. One where only a form is open has none, nor has one where someone under 18 can only wait, nor a tax form that is done. */
const MAIN: Record<string, string> = {
  "paid to a bank": "Save",
  "paid to a bank, a large amount": "Save",
  "paid to a bank, with no day that is sure": "Save",
  "paid to a bank, where Money doesn't open": "Save",
  "paid to a wallet, with a payday that is set": "Save",
  "paid, picking the other one": "Save",
  "paid, picking a wallet with none added": "Add a wallet",
  "paid, nothing added yet": "Add a bank",
  "paid, the bank said no": "Try this bank again",
  "paid, the wallet said no": "Try this wallet again",
  "paid, is this wallet yours": "Yes, that's mine",
  "paid, is their first wallet theirs": "Yes, that's mine",
  "paid, picking the bank while a wallet is asked about": "Save",
  "paid, under 18 with a wallet": "Save",
  "paid, signed out": "Sign in",
  "paid, never checked": "Open the form",
  "paid, being checked": "Save",
  "paid, the check failed": "Try again",
  "paid, the check can't be asked about yet": "Try again",
  "paid, no tax form yet": "Fill it in",
  "paid, the tax form needs fixing": "Fix it",
  "paid, it didn't save": "Try again",
  "paid, saved": "Save",
  "add a bank": "Open Coinflow's form",
  "add a wallet": "Save",
  "add, is it you": "Save",
  "add, is it you with the wrong password": "Save",
  "add, is it you with a texted code": "Save",
  "add, is it you with a code by email": "Save",
  "add, is it you, signed out": "Sign in",
  "add, signed out": "Sign in",
  "add, saved a wallet, under 18": "Done",
  "add, the bank isn't saved yet": "Try again",
  "add, is it you with no way to send a code": "Save",
  "add, the wallet a second time": "Yes, that's mine",
  "add, checking": "Coinflow is checking",
  "add, saving a wallet": "Saving",
  "add, saved": "Done",
  "add, saved again": "Done",
  "add, saved a wallet": "Done",
  "add, saved before the tax form": "Fill it in",
  "add, saved before the tax form is fixed": "Fix it",
  "add, saved before the check": "Done",
  "add, Coinflow is down": "Try again",
  "add, it didn't save": "Try again",
  "add, the form isn't finished": "Open Coinflow's form",
  "add, a bank that said no": "Try this bank again",
  "add, a bank from before": "Use this bank",
  "tax form": "Open the form",
  "tax form, somewhere else": "Open the form",
  "tax form, to fix": "Open the form",
  "tax form, not done yet": "Open the form",
  "tax form, it didn't load": "Try again",
  "tax form, changing it": "Open the form",
  "tax form, signed out": "Sign in",
};

async function open(page: Page, name: string) {
  await page.goto(storyPath(stories.find(story => story.name === name)!.id));
  await storyHasSettled(page);
}
/** Answers each press in turn, and says what was sent. */
async function answers(page: Page, ...said: (object | "offline")[]) {
  const sent: { path: string; method: string; body: Record<string, unknown> }[] = [];
  await page.route("**/api/money/**", route => {
    const request = route.request(),
      next = said.shift();
    sent.push({
      path: new URL(request.url()).pathname.replace("/api/money/", ""),
      method: request.method(),
      body: request.postDataJSON(),
    });
    return next === "offline" || !next ? route.abort() : route.fulfill({ json: next });
  });
  return sent;
}
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const way = (page: Page) => page.locator("[data-pay-way]");
async function itsMe(page: Page) {
  await page.getByLabel("Your password").fill("eight123");
  await page.getByRole("dialog").locator(".button.main").click();
}

for (const story of stories)
  test(`How you're paid / ${story.name}`, async ({ page }) => {
    await open(page, story.name);
    const card = page.getByRole("dialog"),
      main = ((await card.count()) ? card : page.locator(".studio")).locator(".button.main:visible"),
      label = MAIN[story.name];
    await expect(main).toHaveText(label ? [label] : []);
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      expect(
        await page
          .locator(".studio :is(h1, h2, h3, p, b, small, strong, .button), [role=dialog] :is(p, .label, .button)")
          .evaluateAll(all =>
            all
              .filter(one => one.scrollWidth > one.clientWidth + 1 && getComputedStyle(one).display !== "inline")
              .map(one => one.textContent),
          ),
      ).toEqual([]);
      await checkAxe(page);
    }
  });

test("names the next pay's day only with its amount, as Money does", async ({ page }) => {
  await open(page, "paid to a bank");
  await expect(page.locator(".studio")).toContainText(/Your next pay\s*January 15\s*\$353\.04 in your bank/);
  // Someone who shares nobody's money any more still has a bank to add, and no page called Money.
  for (const [story, back, path] of [
    ["paid to a bank", "Back to Money", "/studio/money"],
    ["paid to a bank, where Money doesn't open", "Back to Studio", "/studio"],
  ] as const) {
    await open(page, story);
    await expect(page.getByRole("link", { name: back, exact: true })).toHaveAttribute("href", path);
  }
  await open(page, "paid to a bank, with no day that is sure");
  await expect(page.locator(".studio")).toContainText("Cash to your bank, ending 4410");
  await expect(page.locator(".studio")).not.toContainText(/Your next pay|January/);
  await expect(button(page, "Change the bank")).toBeVisible();
});

test("shows a wallet whole at every size, before it is saved and when staff ask about it", async ({ page }) => {
  for (const name of ["add, the wallet a second time", "paid, is this wallet yours"])
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      await open(page, name);
      const address = page.locator("[data-address]");
      expect(await address.evaluate(one => one.textContent)).toBe(WALLET);
      const parts = await address
        .locator("span")
        .evaluateAll(all =>
          all.map(one => one.getBoundingClientRect()).map(({ left, right }) => left >= 0 && right <= innerWidth),
        );
      expect(parts).toEqual(Array(11).fill(true));
    }
});

test("asks for the password before Coinflow's form opens, and goes back to it when Coinflow was down", async ({
  page,
}) => {
  await open(page, "add a bank");
  const form = { outcome: "form", url: "data:text/html,Coinflow", proof: "hour" };
  const sent = await answers(page, { outcome: "ok", proof: "ten" }, { outcome: "down" }, form);
  await button(page, "Open Coinflow's form").click();
  await expect(way(page)).toHaveAttribute("data-pay-way", "is-it-you");
  expect(sent).toEqual([]);
  await itsMe(page);
  await expect(way(page)).toHaveAttribute("data-pay-way", "down");
  await expect(page.getByRole("alert")).toHaveText(
    "Coinflow's form didn't load. Check your Wi-Fi or data, then try again.",
  );
  // The proof still stands, so they aren't asked again.
  await button(page, "Try again").click();
  await expect(way(page)).toHaveAttribute("data-pay-way", "form");
  await expect(page.getByTitle("Coinflow's form for your bank")).toHaveAttribute("src", form.url);
  expect(sent.map(({ method, path, body }) => [method, path, body])).toEqual([
    ["POST", "sure", { password: "eight123" }],
    ["POST", "pay/bank", { proof: "ten" }],
    ["POST", "pay/bank", { proof: "ten" }],
  ]);
  // Escape never gets out of a frame, so it does nothing outside it either. The button closes the form, and saves nothing.
  await page.getByRole("heading", { level: 1 }).focus();
  await page.keyboard.press("Escape");
  await expect(way(page)).toHaveAttribute("data-pay-way", "form");
  await button(page, "Close the form").click();
  await expect(way(page)).toHaveAttribute("data-pay-way", "pick");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  expect(sent).toHaveLength(3);
});

test("says that a gamepad can't be used in Coinflow's form, and brings whoever is in it out with B before B closes it", async ({
  page,
}) => {
  await plugInPad(page);
  await page.setViewportSize(LAYOUTS.sideways.viewport);
  await open(page, "add, the form");
  const line = page.getByText("You can't use a gamepad in this form. Use touch, a mouse or a keyboard.");
  await expect(line).toBeHidden();
  await page.getByTitle("Coinflow's form for your bank").focus();
  await pressPad(page, PAD.b);
  await expect(button(page, "Close the form")).toBeFocused();
  await expect(line).toBeVisible();
  await expect(way(page)).toHaveAttribute("data-pay-way", "form");
  await pressPad(page, PAD.b);
  await expect(way(page)).toHaveAttribute("data-pay-way", "pick");
});

test("says that a bank isn't saved yet when Coinflow can't be asked about a finished form, and asks again", async ({
  page,
}) => {
  await open(page, "add a bank");
  await page.route("**/studio/money/pay/done", route =>
    route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Done</title>" }),
  );
  const sent = await answers(
    page,
    { outcome: "ok", proof: "ten" },
    { outcome: "form", url: "/studio/money/pay/done", proof: "hour" },
    { outcome: "down" },
    { outcome: "saved", kind: "bank", last4: "4410", from: "2027-01-15" },
  );
  await button(page, "Open Coinflow's form").click();
  await itsMe(page);
  await expect(page.getByRole("alert")).toHaveText(
    "We couldn't reach Coinflow, so your bank isn't saved yet. Try again.",
  );
  await button(page, "Try again").click();
  await expect(way(page)).toHaveAttribute("data-pay-way", "saved");
  expect(sent.slice(2)).toEqual(Array(2).fill({ method: "PUT", path: "pay/bank", body: { proof: "hour" } }));
});

test("says that the Studio inbox has a changed way too, only when it does", async ({ page }) => {
  const told = page.getByText("We told you in your Studio inbox too.");
  await open(page, "add, saved");
  await expect(told).toBeVisible();
  await open(page, "add, saved again");
  await expect(told).toHaveCount(0);
});

test("never tells someone who finished the check's form to do it again, or that it didn't work, while Coinflow can't be asked", async ({
  page,
}) => {
  await open(page, "paid, the check can't be asked about yet");
  const standing = page.locator("[data-standing]");
  await expect(standing).toContainText("We couldn't reach Coinflow yet");
  await expect(standing).not.toContainText(/checks who you are|couldn't check|Open/);
  // Trying again only asks. It opens no form and asks for no password.
  const sent = await answers(page);
  await button(page, "Try again").click();
  await expect(page.locator("[data-pay]")).toHaveAttribute("data-state", "ready");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(standing).toContainText("We couldn't reach Coinflow yet");
  expect(sent).toEqual([]);
});

test("tells someone under 18 that their money is safe, names no day and opens no form", async ({ page }) => {
  for (const name of [
    "paid, under 18",
    "paid, under 18 with a wallet",
    "add a bank, under 18",
    "add, saved a wallet, under 18",
    "tax form, under 18",
  ]) {
    await open(page, name);
    const studio = page.locator(".studio");
    await expect(studio, name).toContainText("Your money is safe.");
    await expect(studio, name).toContainText("We can't pay people under 18 yet.");
    await expect(studio, name).not.toContainText(/January|10th|Your next pay|Open/);
    await expect(page.getByRole("button", { name: /form|add a bank|change the bank/i }), name).toHaveCount(0);
  }
});

test("saves the one on the screen after a save of the other one failed", async ({ page }) => {
  await open(page, "paid, the wallet said no");
  const sent = await answers(page, { outcome: "ok", proof: "ten" }, "offline", {
    outcome: "saved",
    kind: "bank",
    last4: "4410",
    from: "2027-01-15",
  });
  await button(page, "Try this wallet again").click();
  await itsMe(page);
  await expect(page.getByRole("alert")).toHaveText("It didn't save. Check your Wi-Fi or data, then try again.");
  await page.getByRole("radio", { name: /^Cash/ }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(button(page, "Try again")).toHaveCount(0);
  await button(page, "Save").click();
  await expect(page.getByRole("status")).toHaveText("Saved");
  expect(sent.slice(1).map(({ body }) => body)).toEqual([
    { way: "wallet-1", proof: "ten", tryAgain: true },
    { way: "bank-1", proof: "ten", tryAgain: false },
  ]);
  // What was saved was the bank, so the line goes with it.
  await page.getByRole("radio", { name: /^USDC/ }).click();
  await expect(page.getByRole("status")).toHaveCount(0);
});

test("offers to sign in, not to try again, once someone is signed out", async ({ page }) => {
  await open(page, "add a bank");
  await answers(page, { outcome: "gone" });
  await button(page, "Open Coinflow's form").click();
  await itsMe(page);
  const card = page.getByRole("dialog");
  await expect(card.getByRole("alert")).toHaveText("You're signed out, so nothing was saved. Sign in, then try again.");
  await expect(card.locator(".button.main")).toHaveText(["Sign in"]);
});

test("uses a bank that said no again only with its own press", async ({ page }) => {
  await open(page, "add, a bank that said no");
  await expect(page.getByRole("alert")).toHaveText("That bank said no last time. Add another one, or try it again.");
  const sent = await answers(
    page,
    { outcome: "ok", proof: "ten" },
    { outcome: "saved", kind: "bank", last4: "4410", from: "2027-01-15" },
  );
  await button(page, "Try this bank again").click();
  await itsMe(page);
  await expect(way(page)).toHaveAttribute("data-pay-way", "saved");
  await expect(way(page)).toContainText("From January 15 we pay to the bank ending 4410.");
  expect(sent[1]).toEqual({ method: "PUT", path: "pay/again", body: { way: "bank-1", proof: "ten", tryAgain: true } });
});

test("shows a wallet a second time, and sends nothing to be saved before the yes and the password", async ({
  page,
}) => {
  await open(page, "add a wallet");
  const sent = await answers(
    page,
    { outcome: "address" },
    { outcome: "expired" },
    { outcome: "ok", proof: "ten" },
    { outcome: "expired" },
    { outcome: "ok", proof: "new" },
    "offline",
    { outcome: "saved", kind: "usdc", last4: "eAed", from: "2027-01-15" },
  );
  const field = page.getByLabel("Your USDC wallet address");
  // Nothing may change a letter of it.
  for (const [name, value] of [
    ["spellcheck", "false"],
    ["autocorrect", "off"],
    ["autocapitalize", "off"],
    ["autocomplete", "off"],
  ] as const)
    await expect(field).toHaveAttribute(name, value);
  await button(page, "Save").click();
  await expect(page.getByRole("alert")).toHaveText("That wallet address doesn't look right. Check it, then try again.");
  expect(sent).toEqual([]);
  await field.fill(WALLET.replace("6053", "6054"));
  await button(page, "Save").click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(field).toHaveValue(WALLET.replace("6053", "6054"));
  // A copied address can have a space or a line end in it.
  await field.fill(` ${WALLET.slice(0, 20)} ${WALLET.slice(20)}\n`);
  await button(page, "Save").click();
  await expect(way(page)).toHaveAttribute("data-pay-way", "twice");
  await expect(page.getByRole("heading", { name: "Is this wallet yours?" })).toBeFocused();
  await button(page, "Yes, that's mine").click();
  await expect(way(page)).toHaveAttribute("data-pay-way", "is-it-you");
  await itsMe(page);
  // It took too long, so they are asked once more, and told why.
  await expect(page.getByRole("dialog").getByRole("alert")).toHaveText("That took a while, so we have to check again.");
  await itsMe(page);
  await expect(way(page)).toHaveAttribute("data-pay-way", "failed");
  await button(page, "Try again").click();
  await expect(way(page)).toHaveAttribute("data-pay-way", "saved");
  expect(sent.filter(({ path }) => path !== "sure").map(({ body }) => body)).toEqual([
    { address: WALLET.replace("6053", "6054"), proof: "" },
    { address: WALLET, proof: "" },
    ...["ten", "new", "new"].map(proof => ({ address: WALLET, proof })),
  ]);
  expect(page.url()).not.toContain(WALLET);
});

test("says where a code went, and takes the password when none could be sent", async ({ page }) => {
  await open(page, "add a bank");
  await answers(
    page,
    { outcome: "sent", end: "0142" },
    { outcome: "emailed" },
    { outcome: "wrong" },
    { outcome: "unsent" },
  );
  await button(page, "Open Coinflow's form").click();
  await button(page, "Text me a code instead").click();
  // The boxes have the focus, so someone can type at once, and hears that the code is on its way.
  await expect(page.getByLabel("The 6 numbers we texted to the phone ending in 0142")).toBeFocused();
  await expect(page.getByRole("status")).toHaveText("We sent your code.");
  await button(page, "Send me a new code").click();
  const boxes = page.getByLabel("The 6 numbers we sent to your email");
  await expect(boxes).toBeFocused();
  await expect(page.getByRole("status")).toHaveText("We sent a new code. Use the newest one.");
  await boxes.fill("000000");
  await button(page, "Go on").click();
  await expect(page.getByRole("dialog").getByRole("alert")).toHaveText("Those numbers don't match. Try again.");
  await button(page, "Use my password instead").click();
  await expect(page.getByLabel("Your password")).toBeFocused();
  await button(page, "Text me a code instead").click();
  await expect(page.getByRole("dialog").getByRole("alert")).toHaveText(
    "We can't text you a code right now. Use your password.",
  );
  await expect(page.getByLabel("Your password")).toBeVisible();
});

test("saves the one they picked, confirms the wallet they were shown, and opens the check's form for the check alone", async ({
  page,
}) => {
  await open(page, "paid, picking the other one");
  let sent = await answers(
    page,
    { outcome: "ok", proof: "ten" },
    { outcome: "saved", kind: "bank", last4: "4410", from: "2027-01-15" },
  );
  await button(page, "Save").click();
  await itsMe(page);
  await expect(page.getByRole("status")).toHaveText("Saved. We pay you this way from January 15.");
  expect(sent[1]!.body).toEqual({ way: "bank-1", proof: "ten", tryAgain: false });
  for (const [name, press, line, method, path, body, answer] of [
    [
      "paid, is this wallet yours",
      "Yes, that's mine",
      "Your yes lets us pay to this wallet, so we check first.",
      "PUT",
      "pay/confirm",
      { way: "wallet-1", proof: "ten" },
      { outcome: "confirmed" },
    ],
    [
      "paid, never checked",
      "Open the form",
      "This form says who gets paid, so we check first.",
      "POST",
      "pay/bank",
      { proof: "ten" },
      { outcome: "form", url: "data:text/html,Coinflow", proof: "hour" },
    ],
  ] as const) {
    await page.unroute("**/api/money/**");
    await open(page, name);
    sent = await answers(page, { outcome: "ok", proof: "ten" }, answer);
    await button(page, press).click();
    await expect(page.getByRole("dialog")).toContainText(line);
    await itsMe(page);
    await expect.poll(() => sent[1]).toEqual({ method, path, body });
  }
  await expect(page.getByTitle("Coinflow's form for your bank")).toBeVisible();
});

test("asks who they are before the tax form, sends where they pay tax, and keeps the proof when the form didn't load", async ({
  page,
}) => {
  await open(page, "tax form");
  const tax = page.locator("[data-tax]"),
    form = { outcome: "form", url: "data:text/html,Tax" };
  const sent = await answers(
    page,
    { outcome: "ok", proof: "ten" },
    { outcome: "down" },
    { outcome: "expired" },
    { outcome: "ok", proof: "new" },
    form,
  );
  await page.getByRole("radio", { name: "Somewhere else" }).click();
  await button(page, "Open the form").click();
  await expect(page.getByRole("dialog")).toContainText("This form says who gets paid, so we check first.");
  expect(sent).toEqual([]);
  await itsMe(page);
  await expect(page.getByRole("alert")).toHaveText("The form didn't load. Check your Wi-Fi or data, then try again.");
  await button(page, "Try again").click();
  await expect(page.getByRole("dialog").getByRole("alert")).toHaveText("That took a while, so we have to check again.");
  await itsMe(page);
  await expect(tax).toHaveAttribute("data-tax", "form");
  await expect(page.getByTitle("The tax form")).toHaveAttribute("src", form.url);
  expect(sent.filter(({ path }) => path !== "sure")).toEqual(
    ["ten", "ten", "new"].map(proof => ({ method: "POST", path: "tax", body: { where: "other", proof } })),
  );
  // Escape closes the form, and what they picked is still picked.
  await button(page, "Close the form").click();
  await expect(tax).toHaveAttribute("data-tax", "none");
  await expect(page.getByRole("alert")).toHaveText(
    "We haven't heard that the form is done. If you sent it, come back a little later. If you didn't, open it again.",
  );
  await expect(page.getByRole("radio", { name: "Somewhere else" })).toHaveAttribute("data-state", "on");
});

test("shows a done tax form with where they pay tax, and opens it again only after Change", async ({ page }) => {
  await open(page, "tax form, done");
  const tax = page.locator("[data-tax]");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tax form done");
  await expect(tax).toContainText("If anything changed, change it here.");
  await expect(tax).toContainText("The United States");
  await expect(button(page, "Open the form")).toHaveCount(0);
  await button(page, "Change").click();
  await expect(tax).toHaveAttribute("data-tax", "change");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expect(button(page, "Open the form")).toBeVisible();
  // They can leave it as it is, which says nothing about a form.
  await button(page, "Keep it as it is").click();
  await expect(tax).toHaveAttribute("data-tax", "done");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expect(page.getByRole("status")).toHaveCount(0);
  // Nobody tells Ruken whether a form that was closed had been sent.
  await answers(page, { outcome: "ok", proof: "ten" }, { outcome: "form", url: "data:text/html,Tax" });
  await button(page, "Change").click();
  await button(page, "Open the form").click();
  await itsMe(page);
  await button(page, "Close the form").click();
  await expect(tax).toHaveAttribute("data-tax", "done");
  await expect(page.getByRole("status")).toHaveText("If you didn't send the new form, the old one stays.");
});
