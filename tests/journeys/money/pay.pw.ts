import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { player } from "../../support/feed-actions.ts";
import { handOn, type Hand } from "../../support/hands.ts";
import { plugInPad } from "../../support/pad.ts";
import { openApp, pageRoot } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

// The money is pretend here, so the form in the frame is the test form (slice 10, section 6.3).

const WALLET = "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed";
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const way = (page: Page, step: string) => expect(page.locator("[data-pay-way]")).toHaveAttribute("data-pay-way", step);
async function payee(page: Page, info: Parameters<typeof player>[1], area: string) {
  const { db, id, password, finish } = await player(page, info, area);
  return {
    db,
    id,
    password,
    async finish() {
      await db.payoutWay.deleteMany({ where: { userId: id } });
      await db.payoutPerson.deleteMany({ where: { userId: id } });
      await finish();
    },
  };
}

test("a maker adds a bank after their password", async ({ page }, info) => {
  const { db, id, password, finish } = await payee(page, info, "821"),
    paid = page.locator("[data-pay]");
  try {
    await openApp(page, "/studio/money/pay");
    await expect(paid).toHaveAttribute("data-pay", "no-way");
    await checkPage(page);
    await button(page, "Add a bank").click();
    await way(page, "pick");
    await waitForState(pageRoot(page), "ready");
    await checkPage(page);
    await button(page, "Open Coinflow's form").click();
    await way(page, "is-it-you");
    const field = page.getByLabel("Your password");
    await field.fill("not my password");
    await button(page, "Go on").click();
    await expect(page.getByRole("alert")).toHaveText("That's not your password. Try again.");
    await field.fill(password);
    await button(page, "Go on").click();
    await way(page, "form");
    const form = page.frameLocator("iframe");
    await form.getByLabel("The last 4 numbers of a made-up bank").fill("4410");
    await form.getByLabel("The ID check").selectOption("passed");
    await form.getByRole("button", { name: "Save the bank" }).click();
    await way(page, "saved");
    await expect(page.locator("[data-pay-way]")).toContainText(
      "Your share goes to the bank ending 4410 once the tax form is in.",
    );
    await checkPage(page);
    expect(await db.payoutWay.findMany({ where: { userId: id } })).toMatchObject([
      { kind: "bank", token: "fake-bank-4410", last4: "4410", country: "US" },
    ]);
    await expect(button(page, "Fill it in")).toBeVisible();
    await button(page, "Later").click();
    await expect(paid).toHaveAttribute("data-pay", "tax");
    await expect(paid).toContainText("Cash to your bank, ending 4410");
    await waitForState(pageRoot(page), "ready");
    await checkPage(page);
    // Leaving the form saves nothing, and the page says that it isn't finished only when there is no bank.
    await button(page, "Change the bank").click();
    await way(page, "pick");
    await waitForState(pageRoot(page), "ready");
    await button(page, "Open Coinflow's form").click();
    await field.fill(password);
    await button(page, "Go on").click();
    await way(page, "form");
    await button(page, "Close the form").click();
    await way(page, "pick");
    expect(await db.payoutWay.count({ where: { userId: id } })).toBe(1);
  } finally {
    await finish();
  }
});

test("a maker adds a wallet and sees it twice", async ({ page }, info) => {
  const { db, id, password, finish } = await payee(page, info, "822"),
    field = page.getByLabel("Your USDC wallet address");
  try {
    await openApp(page, "/studio/money/pay/add?wallet");
    await way(page, "address");
    await checkPage(page);
    // Two numbers that swapped places. The address's own letters say so.
    await field.fill(WALLET.replace("6053", "0653"));
    await button(page, "Save").click();
    await expect(page.getByRole("alert")).toHaveText(
      "That wallet address doesn't look right. Check it, then try again.",
    );
    await field.fill(WALLET);
    await button(page, "Save").click();
    await way(page, "twice");
    expect(await page.locator("[data-address]").evaluate(one => one.textContent)).toBe(WALLET);
    await checkPage(page);
    expect(await db.payoutWay.count({ where: { userId: id } })).toBe(0);
    await button(page, "Yes, that's mine").click();
    await page.getByLabel("Your password").fill(password);
    await page.getByRole("dialog").getByRole("button", { name: "Save", exact: true }).click();
    await way(page, "saved");
    await expect(page.locator("[data-pay-way]")).toContainText("One more thing: Coinflow checks who you are");
    await checkPage(page);
    expect(page.url()).not.toContain(WALLET);
    expect(await db.payoutWay.findMany({ where: { userId: id } })).toMatchObject([
      { kind: "usdc", address: WALLET, network: "Base", last4: "eAed" },
    ]);

    // Their page opens the form for the check, and what it says of a bank changes nothing.
    await button(page, "Done").click();
    const paid = page.locator("[data-pay]");
    await expect(paid).toHaveAttribute("data-pay", "check-no");
    await waitForState(pageRoot(page), "ready");
    await button(page, "Open the form").click();
    await page.getByLabel("Your password").fill(password);
    await button(page, "Go on").click();
    await page.frameLocator("iframe").getByRole("button", { name: "Send the ID check only" }).click();
    await expect(paid).toHaveAttribute("data-pay", "tax");
    await expect(paid).toContainText("USDC to your wallet, ending eAed");
    expect(await db.payoutWay.count({ where: { userId: id } })).toBe(1);
  } finally {
    await finish();
  }
});

test("a maker sends the tax form", async ({ page }, info) => {
  const { db, id, password, finish } = await payee(page, info, "823"),
    tax = page.locator("[data-tax]"),
    form = page.frameLocator("iframe");
  const isIt = (state: string) => expect(tax).toHaveAttribute("data-tax", state);
  try {
    // They have a wallet and were checked, so the tax form is all that is missing.
    await db.payoutWay.create({
      data: { userId: id, kind: "usdc", address: WALLET, network: "Base", last4: "eAed", addedAt: new Date() },
    });
    await db.payoutPerson.create({ data: { userId: id, check: "passed", checkAt: new Date() } });
    await openApp(page, "/studio/money/pay");
    await waitForState(pageRoot(page), "ready");
    await button(page, "Fill it in").click();
    await isIt("none");
    await waitForState(pageRoot(page), "ready");
    await checkPage(page);
    await page.getByRole("radio", { name: "Somewhere else" }).click();
    await button(page, "Open the form").click();
    await page.getByLabel("Your password").fill(password);
    await button(page, "Go on").click();
    await isIt("form");
    // A form that is left sends nothing.
    await form.getByRole("button", { name: "Leave the form" }).click();
    await isIt("none");
    await expect(page.getByRole("alert")).toHaveText(
      "We haven't heard that the form is done. If you sent it, come back a little later. If you didn't, open it again.",
    );
    // The proof still stands, so the form opens at once.
    await button(page, "Open the form").click();
    await form.getByLabel("What happens to the form").selectOption("fix");
    await form.getByRole("button", { name: "Send the form" }).click();
    await isIt("fix");
    await expect(tax).toContainText("Your tax form needs fixing");
    await checkPage(page);
    await button(page, "Open the form").click();
    await form.getByLabel("What happens to the form").selectOption("done");
    await form.getByRole("button", { name: "Send the form" }).click();
    await isIt("done");
    await expect(tax).toContainText("Somewhere else");
    await checkPage(page);
    expect(await db.payoutPerson.findUnique({ where: { userId: id } })).toMatchObject({
      check: "passed",
      tax: "done",
      taxWhere: "other",
    });

    // Nothing stands in the way now.
    await openApp(page, "/studio/money/pay");
    await expect(page.locator("[data-pay]")).toHaveAttribute("data-pay", "ready");
  } finally {
    await finish();
  }
});

test("a maker adds a bank with the keyboard alone", async ({ page }, info) => {
  const { db, id, password, finish } = await payee(page, info, "806"),
    keys = handOn(page, "keys");
  try {
    await openApp(page, "/studio/money/pay/add");
    await waitForState(pageRoot(page), "ready");
    await keys.press(button(page, "Open Coinflow's form"));
    await keys.type(page.getByLabel("Your password"), password);
    await keys.press(button(page, "Go on"));
    await way(page, "form");
    // Tab goes into the frame. A gamepad can't, and the page says so to whoever holds one (tests/stories/studio-money-pay.pw.ts).
    const end = page.frameLocator("iframe").getByLabel("The last 4 numbers of a made-up bank");
    await keys.type(end, "4410");
    await page.keyboard.press("Enter");
    await way(page, "saved");
    expect(await db.payoutWay.findMany({ where: { userId: id } })).toMatchObject([{ kind: "bank", last4: "4410" }]);
  } finally {
    await finish();
  }
});

async function walletWith(hand: Hand, area: string, page: Page, info: TestInfo) {
  // All small, so it has no checksum, and quick to type one key at a time.
  const { db, id, password, finish } = await payee(page, info, area),
    at = handOn(page, hand),
    plain = "0x" + "1".repeat(38) + "2a";
  try {
    if (hand === "pad") await plugInPad(page);
    await openApp(page, "/studio/money/pay/add");
    await waitForState(pageRoot(page), "ready");
    const wallet = page.getByRole("radio", { name: "A USDC wallet" });
    if (hand === "keys") {
      // The two are one stop for Tab, and the arrows go between them.
      await at.to(page.getByRole("radio", { name: "A bank" }));
      await page.keyboard.press("ArrowRight");
      await expect(wallet).toBeFocused();
    }
    await at.press(wallet);
    await way(page, "address");
    await at.type(page.getByLabel("Your USDC wallet address"), plain);
    await at.press(button(page, "Save"));
    await way(page, "twice");
    await at.press(button(page, "Yes, that's mine"));
    await at.type(page.getByLabel("Your password"), password);
    await at.press(page.getByRole("dialog").getByRole("button", { name: "Save", exact: true }));
    await way(page, "saved");
    expect(await db.payoutWay.findMany({ where: { userId: id } })).toMatchObject([
      { kind: "usdc", address: plain, last4: "112a" },
    ]);
  } finally {
    await finish();
  }
}

test("a maker adds a wallet with the keyboard alone", async ({ page }, info) => {
  await walletWith("keys", "818", page, info);
});

test("a maker adds a wallet with a gamepad alone", async ({ page }, info) => {
  await walletWith("pad", "819", page, info);
});
