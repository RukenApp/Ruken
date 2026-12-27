import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { FAKE_DOWN } from "../../src/lib/server/helper.ts";
import { words } from "../../src/lib/words/helpchat/en.ts";
import { words as desk } from "../../src/lib/words/helpdesk/en.ts";
import { words as help } from "../../src/lib/words/help/en.ts";
import { handOn, type Hand } from "../support/hands.ts";
import { plugInPad } from "../support/pad.ts";
import { openApp } from "../support/phone.ts";
import { settingsFixture } from "../support/settings.ts";
import { passStaffDoor, takeOffStaff } from "../support/staff.ts";
import { waitForState } from "../support/wait.ts";
import { checkPage } from "./inbox/check-page.ts";

// The help chat on the preview, whose helper is made up: it knows about sign-in codes, and wants a person for payouts.
type Account = Awaited<ReturnType<typeof settingsFixture>>;
const chat = (page: Page) => page.locator("[data-ruken-chat]"), box = (page: Page) => page.getByRole("textbox", { name: words.write });
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
/** These hold on to their person, so they go first. */
async function finish({ db, id, finish }: Account) {
  await db.rukenChat.deleteMany({ where: { userId: id } });
  await db.inboxState.deleteMany({ where: { userId: id } });
  await db.commandReceipt.deleteMany({ where: { userId: id } });
  await finish();
}
async function ask(page: Page, question: string) {
  await openApp(page, "/inbox/ruken");
  await waitForState(chat(page), "writing");
  await box(page).fill(question);
  await press(page, words.send).click();
}

test("Help leads to Ask Ruken, the helper answers from a page, and That fixed it ends the chat", async ({ page }, info) => {
  const account = await settingsFixture(page, info, "781");
  try {
    await openApp(page, "/help/acode");
    await page.getByRole("link", { name: help.ask.button }).click();
    await expect(page).toHaveURL("/inbox/ruken");
    await waitForState(chat(page), "writing");
    await checkPage(page);
    await box(page).fill("My code never came");
    await press(page, words.send).click();
    await waitForState(chat(page), "helper");
    await expect(page).toHaveURL(/\/inbox\/ruken\/\w+$/);
    await expect(chat(page).locator('[data-from="helper"]')).toContainText("Send it again");
    await expect(chat(page).locator('[data-from="helper"] a')).toHaveAttribute("href", "/help/acode");
    await checkPage(page);
    await press(page, words.fix).click();
    await waitForState(chat(page), "done");
    await expect(page.getByText(words.fixed)).toBeVisible();
    // The next question starts a chat of its own.
    await press(page, words.another).click();
    await expect(page).toHaveURL("/inbox/ruken");
    await waitForState(chat(page), "writing");
  } finally { await finish(account); }
});

test("a person at Ruken takes a chat over, answers it in the Help room, and the inbox says so", async ({ page, browser }, info) => {
  const account = await settingsFixture(page, info, "782"), context = await browser.newContext(), desktop = await context.newPage();
  const staff = await settingsFixture(desktop, info, "783");
  try {
    await account.db.user.update({ where: { id: staff.id }, data: { name: "Jo Field" } });
    await passStaffDoor(account.db, context, staff.id, { id: staff.sessionId }, "help");
    await ask(page, "Where is my payout?");
    await waitForState(chat(page), "waiting");
    await expect(page.getByText(words.waits)).toBeVisible();

    const { id } = await account.db.rukenChat.findFirstOrThrow({ where: { userId: account.id } });
    await openApp(desktop, "/staff/help");
    const room = desktop.locator('[data-staff-room="help"]');
    await waitForState(room, "ready");
    await checkPage(desktop);
    await desktop.locator(`a[href="/staff/help/${id}"]`).click();
    await waitForState(room, "waiting");
    await checkPage(desktop);
    await desktop.getByRole("textbox", { name: desk.write }).fill("It comes on Friday.");
    await press(desktop, desk.send).click();
    await waitForState(room, "answered");

    await openApp(page, "/inbox");
    await page.getByText(words.answered("Jo")).click();
    await expect(page).toHaveURL("/inbox/ruken/" + id);
    await waitForState(chat(page), "answered");
    await expect(chat(page).locator('[data-from="person"]')).toContainText("It comes on Friday.");
    // Writing back goes to a person, not to the helper.
    await press(page, words.reply).click();
    await box(page).fill("Thank you, which Friday?");
    await press(page, words.send).click();
    await waitForState(chat(page), "waiting");
    await expect(chat(page).locator('[data-from="helper"]')).toHaveCount(0);
  } finally {
    await account.db.rukenChat.deleteMany({ where: { userId: account.id } });
    await account.db.commandReceipt.deleteMany({ where: { userId: staff.id } });
    await takeOffStaff(account.db, staff.id);
    await staff.finish();
    await context.close();
    await finish(account);
  }
});

test("words that don't send are kept, and sent once on the next press", async ({ page }, info) => {
  const account = await settingsFixture(page, info, "784");
  try {
    await openApp(page, "/inbox/ruken");
    await waitForState(chat(page), "writing");
    await page.route("**/api/ruken", route => route.abort());
    await box(page).fill("My code never came");
    await press(page, words.send).click();
    await expect(page.getByRole("alert")).toHaveText(words.notSent);
    await expect(box(page)).toHaveValue("My code never came");
    await page.unroute("**/api/ruken");
    await press(page, words.retry).click();
    await waitForState(chat(page), "helper");
    expect(await account.db.rukenChatMessage.count({ where: { writer: "member", chat: { userId: account.id } } })).toBe(1);
  } finally { await finish(account); }
});

test("words written in another tab while the helper answers get an answer too", async ({ page }, info) => {
  const account = await settingsFixture(page, info, "789");
  try {
    // The first ask is dropped, as the server does when newer words came.
    let asks = 0;
    await page.route("**/api/ruken/*/answer", route => ++asks === 1 ? route.fulfill({ status: 200, json: {} }) : route.continue());
    await ask(page, "My code never came");
    await waitForState(chat(page), "helper");
    await expect(chat(page).locator('[data-from="helper"]')).toContainText("Send it again");
    expect(asks).toBe(2);
  } finally { await finish(account); }
});

test("a helper that is down hands the chat to a person", async ({ page }, info) => {
  const account = await settingsFixture(page, info, "785");
  try {
    await ask(page, FAKE_DOWN);
    await waitForState(chat(page), "waiting");
    await expect(page.getByText(words.waits)).toBeVisible();
  } finally { await finish(account); }
});

test("a reported answer goes to a person", async ({ page }, info) => {
  const account = await settingsFixture(page, info, "786");
  try {
    await ask(page, "My code never came");
    await waitForState(chat(page), "helper");
    await press(page, words.report).click();
    await waitForState(chat(page), "report");
    const dialog = page.getByRole("dialog", { name: words.report });
    await dialog.getByRole("radio").first().check();
    await dialog.getByRole("button", { name: /^Send/ }).click();
    await waitForState(chat(page), "reported");
    expect(await account.db.rukenChat.findFirst({ where: { userId: account.id } })).toMatchObject({ state: "waiting", why: "report" });
  } finally { await finish(account); }
});

async function aloneWith(hand: Hand, page: Page, info: TestInfo) {
  const account = await settingsFixture(page, info, hand === "keys" ? "787" : "788"), hands = handOn(page, hand);
  try {
    if (hand === "pad") await plugInPad(page);
    await openApp(page, "/inbox/ruken");
    await waitForState(chat(page), "writing");
    await hands.type(box(page), "code");
    await hands.press(press(page, words.send));
    await waitForState(chat(page), "helper");
    await hands.press(press(page, words.still));
    await waitForState(chat(page), "waiting");
  } finally { await finish(account); }
}
test("keys alone can ask Ruken and reach a person", ({ page }, info) => aloneWith("keys", page, info));
test("a gamepad alone can ask Ruken and reach a person", ({ page }, info) => aloneWith("pad", page, info));

test("a visitor is sent to sign in and back to Ask Ruken", async ({ page }) => {
  await openApp(page, "/inbox/ruken");
  await expect(page).toHaveURL("/sign-in?next=%2Finbox%2Fruken");
});
