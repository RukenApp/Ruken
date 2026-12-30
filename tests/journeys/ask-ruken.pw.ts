import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { FAKE_DOWN } from "../../src/lib/server/helper.ts";
import { words } from "../../src/lib/words/helpchat/en.ts";
import { words as desk } from "../../src/lib/words/helpdesk/en.ts";
import { words as help } from "../../src/lib/words/help/en.ts";
import { words as site } from "../../src/lib/words/en.ts";
import { words as getHelp } from "../../src/lib/words/gethelp/en.ts";
import { words as inbox } from "../../src/lib/words/inbox/en.ts";
import { WORDS_MOST } from "../../src/features/helpchat/kinds.ts";
import { handOn, type Hand } from "../support/hands.ts";
import { plugInPad } from "../support/pad.ts";
import { openApp } from "../support/phone.ts";
import { keepTexted, settingsFixture } from "../support/settings.ts";
import { passStaffDoor, takeOffStaff } from "../support/staff.ts";
import { waitForState } from "../support/wait.ts";
import { checkPage } from "./inbox/check-page.ts";

// The help chat on the preview, whose helper is made up: it knows about sign-in codes, and wants a person for payouts.
type Account = Awaited<ReturnType<typeof settingsFixture>>;
const chat = (page: Page) => page.locator("[data-ruken-chat]"),
  box = (page: Page) => page.getByRole("textbox", { name: words.write });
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

test("Help leads to Ask Ruken, the helper answers from a page, and That fixed it ends the chat", async ({
  page,
}, info) => {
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
  } finally {
    await finish(account);
  }
});

test("a person at Ruken takes a chat over, answers it in the Help room, and the inbox says so", async ({
  page,
  browser,
}, info) => {
  const account = await settingsFixture(page, info, "782"),
    context = await browser.newContext(),
    desktop = await context.newPage();
  const staff = await settingsFixture(desktop, info, "783");
  try {
    await account.db.user.update({ where: { id: staff.id }, data: { name: "Jo Field" } });
    await passStaffDoor(account.db, context, staff.id, { id: staff.sessionId }, "help");
    // They asked for a text when a person answers.
    await account.db.textChoice.create({
      data: {
        userId: account.id,
        kind: "answer",
        yes: true,
        by: "settings",
        at: new Date(),
        words: "yes",
        zone: "America/Chicago",
      },
    });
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
    await expect.poll(async () => (await account.text())?.body).toContain("A person at Ruken answered you.");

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
    await account.db.inboxState.deleteMany({ where: { userId: account.id } });
    await keepTexted(account);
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
    expect(await account.db.rukenChatMessage.count({ where: { writer: "member", chat: { userId: account.id } } })).toBe(
      1,
    );
  } finally {
    await finish(account);
  }
});

test("words written in another tab while the helper answers get an answer too", async ({ page }, info) => {
  const account = await settingsFixture(page, info, "789");
  try {
    // The first ask is dropped, as the server does when newer words came.
    let asks = 0;
    await page.route("**/api/ruken/*/answer", route =>
      ++asks === 1 ? route.fulfill({ status: 200, json: {} }) : route.continue(),
    );
    await ask(page, "My code never came");
    await waitForState(chat(page), "helper");
    await expect(chat(page).locator('[data-from="helper"]')).toContainText("Send it again");
    expect(asks).toBe(2);
  } finally {
    await finish(account);
  }
});

test("a helper that is down hands the chat to a person", async ({ page }, info) => {
  const account = await settingsFixture(page, info, "785");
  try {
    await ask(page, FAKE_DOWN);
    await waitForState(chat(page), "waiting");
    await expect(page.getByText(words.waits)).toBeVisible();
  } finally {
    await finish(account);
  }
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
    expect(await account.db.rukenChat.findFirst({ where: { userId: account.id } })).toMatchObject({
      state: "waiting",
      why: "report",
    });
  } finally {
    await finish(account);
  }
});

async function aloneWith(hand: Hand, page: Page, info: TestInfo) {
  const account = await settingsFixture(page, info, hand === "keys" ? "787" : "788"),
    hands = handOn(page, hand);
  try {
    if (hand === "pad") await plugInPad(page);
    await openApp(page, "/inbox/ruken");
    await waitForState(chat(page), "writing");
    await hands.type(box(page), "code");
    await hands.press(press(page, words.send));
    await waitForState(chat(page), "helper");
    await hands.press(press(page, words.still));
    await waitForState(chat(page), "waiting");
  } finally {
    await finish(account);
  }
}
test("keys alone can ask Ruken and reach a person", ({ page }, info) => aloneWith("keys", page, info));
test("a gamepad alone can ask Ruken and reach a person", ({ page }, info) => aloneWith("pad", page, info));

test("a visitor is sent to sign in and back to Ask Ruken", async ({ page }) => {
  await openApp(page, "/inbox/ruken");
  await expect(page).toHaveURL("/sign-in?next=%2Finbox%2Fruken");
});

test("words about danger go straight to a person, with the help lines beside them", async ({ page }, info) => {
  const account = await settingsFixture(page, info, "849");
  try {
    await ask(page, "I want to hurt myself");
    await waitForState(chat(page), "waiting");
    await expect(chat(page).locator('[data-from="helper"]')).toHaveCount(0);
    await expect(page.getByRole("link", { name: inbox.care.help.US.call })).toHaveAttribute("href", "tel:988");
    await expect(page.getByRole("link", { name: inbox.care.help.US.text })).toHaveAttribute("href", "sms:988");
    await checkPage(page);
    expect(await account.db.rukenChat.findFirst({ where: { userId: account.id } })).toMatchObject({
      state: "waiting",
      why: "danger",
    });
    // The lines are for where they live.
    for (const [countryCode, tel, sms] of [
      ["AU", "131114", "0477131114"],
      ["NZ", "1737", "1737"],
      ["JP", "0120-279-338", null],
    ] as const) {
      await account.db.user.update({ where: { id: account.id }, data: { countryCode } });
      await openApp(page, "/inbox/ruken");
      await expect(page.getByRole("link", { name: inbox.care.help[countryCode].call })).toHaveAttribute(
        "href",
        "tel:" + tel,
      );
      if (sms)
        await expect(page.getByRole("link", { name: inbox.care.help[countryCode].text })).toHaveAttribute(
          "href",
          "sms:" + sms,
        );
      else await expect(page.locator('a[href^="sms:"]')).toHaveCount(0);
      await expect(page.getByRole("link", { name: inbox.care.help.US.call })).toHaveCount(0);
    }
  } finally {
    await finish(account);
  }
});

test("an answer that never comes says so, and Try again brings it", async ({ page }, info) => {
  const account = await settingsFixture(page, info, "850");
  try {
    await page.route("**/api/ruken/*/answer", route => route.abort());
    await ask(page, "My code never came");
    await waitForState(chat(page), "no-answer");
    await expect(page.getByRole("alert")).toContainText(words.failed);
    await checkPage(page);
    await page.unroute("**/api/ruken/*/answer");
    await press(page, words.retry).click();
    await waitForState(chat(page), "helper");
    await expect(chat(page).locator('[data-from="helper"]')).toHaveCount(1);
  } finally {
    await finish(account);
  }
});

test("a chat that was fixed opens again for a person, takes more words, and is nobody else's to read", async ({
  page,
  browser,
}, info) => {
  const account = await settingsFixture(page, info, "851"),
    context = await browser.newContext(info.project.use),
    theirs = await context.newPage();
  const other = await settingsFixture(theirs, info, "852");
  try {
    await ask(page, "My code never came");
    await waitForState(chat(page), "helper");
    await press(page, words.fix).click();
    await waitForState(chat(page), "done");
    await page.reload();
    await waitForState(chat(page), "done");
    await press(page, words.still).click();
    await waitForState(chat(page), "waiting");
    await press(page, words.more).click();
    await waitForState(chat(page), "writing");
    // Too many words can't be sent, and stay to be cut.
    await box(page).fill("a".repeat(WORDS_MOST + 1));
    await expect(page.getByText(site.field.count(WORDS_MOST + 1, WORDS_MOST))).toBeVisible();
    await expect(press(page, words.send)).toHaveAttribute("aria-disabled", "true");
    await box(page).fill("It is a new phone.");
    await press(page, words.send).click();
    await waitForState(chat(page), "waiting");
    await expect(chat(page).locator('[data-from="member"]')).toHaveText([/My code never came/, /It is a new phone\./]);
    const { id } = await account.db.rukenChat.findFirstOrThrow({ where: { userId: account.id } });
    expect((await theirs.goto("/inbox/ruken/" + id))?.status()).toBe(404);
    await expect(theirs.getByText("My code never came")).toHaveCount(0);
  } finally {
    await finish(other);
    await context.close();
    await finish(account);
  }
});

test("a report on an answer that doesn't send keeps its reason, and is sent on the next press", async ({
  page,
}, info) => {
  const account = await settingsFixture(page, info, "853"),
    dialog = page.getByRole("dialog", { name: words.report }),
    api = "**/api/ruken/messages/*/report";
  try {
    await ask(page, "My code never came");
    await waitForState(chat(page), "helper");
    await press(page, words.report).click();
    await dialog.getByRole("radio").first().check();
    await page.route(api, route => route.abort());
    await dialog.getByRole("button", { name: getHelp.report.send }).click();
    await expect(dialog.getByRole("alert")).toHaveText(getHelp.failed);
    await expect(dialog.getByRole("radio").first()).toBeChecked();
    await page.unroute(api);
    await dialog.getByRole("button", { name: getHelp.retry }).click();
    await waitForState(chat(page), "reported");
    await page.getByRole("button", { name: getHelp.done, exact: true }).click();
    await waitForState(chat(page), "waiting");
    await expect(press(page, words.report)).toHaveCount(0);
  } finally {
    await finish(account);
  }
});

test("a chat that didn't load says so, and Try again brings it back", async ({ page }, info) => {
  const account = await settingsFixture(page, info, "854"),
    { db, id: userId } = account;
  try {
    await ask(page, "My code never came");
    await waitForState(chat(page), "helper");
    const mine = { chat: { userId }, writer: "member" as const },
      { id, madeAt } = await db.rukenChatMessage.findFirstOrThrow({ where: mine });
    // Only this chat's read fails. Postgres can store a date beyond the JS Date range.
    await db.$executeRaw`UPDATE "RukenChatMessage" SET "madeAt" = '290000-01-01'::timestamptz WHERE id = ${id}`;
    await page.reload();
    await waitForState(chat(page), "failed");
    await expect(page.getByText(words.loadFailed)).toBeVisible();
    await checkPage(page);
    await db.rukenChatMessage.update({ where: { id }, data: { madeAt } });
    await press(page, words.retry).click();
    await waitForState(chat(page), "helper");
  } finally {
    await finish(account);
  }
});
