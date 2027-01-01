import { expect, test, type Page } from "@playwright/test";
import { accountFixture, birthdayOf, somewhereElse } from "../support/accounts.ts";
import { settingsFixture } from "../support/settings.ts";
import { openApp } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";
import { words } from "../../src/lib/words/en.ts";
import { words as settingsWords } from "../../src/lib/words/settings/en.ts";
import { words as emailWords } from "../../src/lib/words/email/en.ts";
import { words as newsWords } from "../../src/lib/words/playernews/en.ts";

// Joining, signing in and the rest with an email address and no phone number.
const w = words.gettingIn,
  by = emailWords.gettingIn,
  mail = emailWords.settings;
/** A box by its label, which can also hold a Show button, a count or what is wrong. */
const field = (page: Page, name: string) => page.getByLabel(name).and(page.locator("input"));
const byEmail = (page: Page) =>
  page.getByRole("group", { name: emailWords.way }).getByRole("button", { name: emailWords.ways.email }).click();
/** A made-up inbox no other journey running now can have: `phone` is this journey's own. */
const inboxFor = (phone: string, name: string) => `${name}${phone.slice(1)}@example.com`;
async function pick(page: Page, label: string | RegExp, choice: string) {
  await page.getByRole("dialog").getByRole("button", { name: label, exact: true }).click();
  await page.getByRole("searchbox").fill(choice);
  await page.locator(".choice").filter({ hasText: choice }).first().click();
}

test("a teen joins with an email, asks a parent by email, forgets the password and signs back in", async ({
  page,
  baseURL,
}, info) => {
  const { db, phone, readCode, text, button, state, cleanup } = accountFixture(page, info, "616");
  await page.setExtraHTTPHeaders({ "cf-connecting-ip": "203.0.113." + Number(phone.slice(-2)) });
  const email = inboxFor(phone, "river"),
    parent = inboxFor(phone, "parent");
  try {
    await openApp(page, "/sign-up?next=%2Ffeed");
    await byEmail(page);
    await field(page, words.field.email).fill("river@");
    await field(page, w.pickPassword).fill("eight123");
    const born = birthdayOf(15);
    await pick(page, words.field.month, born.month);
    await pick(page, words.field.day, born.day);
    await pick(page, words.field.year, born.year);
    await pick(page, new RegExp("^" + emailWords.live), "United States");
    await button(by.text).click();
    await state("signup", "badphone");
    await expect(page.getByRole("alert")).toHaveText(emailWords.wrong);
    await field(page, words.field.email).fill(" " + email.toUpperCase());
    await button(by.text).click();
    await state("code", "waiting");
    await expect(page.getByRole("dialog").getByRole("heading")).toHaveText(by.title.code);
    await field(page, emailWords.code.label).fill(await readCode(email));
    await state("name", "blank");
    await field(page, w.display).fill("River");
    await page.getByLabel(w.address).fill("mail" + phone.slice(-2));
    await button(w.next).click();
    await state("about", "blank");
    await pick(page, /^State/, "Texas");
    await button(w.next).click();
    await state("parent", "blank");
    await field(page, by.parentPhone).fill(email);
    await button(by.parent).click();
    await state("parent", "own");
    await field(page, by.parentPhone).fill(parent);
    await button(by.parent).click();
    await state("parentsent", "blank");
    await expect.poll(async () => (await text(parent))?.body).toContain(baseURL + "/parent/");
    await button(w.games).click();
    await expect(page).toHaveURL(/\/feed$/);
    expect(await db.user.findUniqueOrThrow({ where: { email } })).toMatchObject({
      phoneNumber: null,
      emailVerified: true,
      countryCode: "US",
      regionCode: "TX",
    });

    await page.context().clearCookies();
    await openApp(page, "/sign-in?next=%2Ffeed");
    await byEmail(page);
    await button(w.title.forgot).click();
    await state("forgot", "blank");
    // The email side stays picked from one card to the next.
    await field(page, words.field.email).fill(email);
    await button(by.text).click();
    await state("newpw", "waiting");
    await expect(page.getByText(by.sentIf(email))).toBeVisible();
    await field(page, emailWords.code.label).fill(await readCode(email));
    await field(page, w.newPassword).fill("newpassword");
    await button(w.save).click();
    await expect(page).toHaveURL(/\/feed$/);
    await expect.poll(async () => (await text(email))?.subject).toBe("Your Ruken password changed");
  } finally {
    const where = { user: { email } };
    await db.parentAsk.deleteMany({ where: { teen: { email } } });
    await db.makerPage.deleteMany({ where });
    await db.user.deleteMany({ where: { email } });
    await cleanup();
  }
});

test("asking for a new password with an email no account uses never says a code went, and sends nothing", async ({
  page,
}, info) => {
  const { phone, text, button, state, mayAskAgain, cleanup } = accountFixture(page, info, "623");
  await somewhereElse(page);
  const email = inboxFor(phone, "nobody");
  try {
    await page.clock.install();
    await openApp(page, "/forgot-password");
    await byEmail(page);
    await field(page, words.field.email).fill(email);
    await button(by.text).click();
    await state("newpw", "waiting");
    await expect(page.getByText(by.sentIf(email))).toBeVisible();
    await page.clock.runFor(31_000);
    await mayAskAgain(email);
    await button(words.code.again).click();
    await state("newpw", "resent");
    await expect(page.getByText(by.resentIf)).toBeVisible();
    expect(await text(email)).toBeNull();
  } finally {
    await cleanup();
  }
});

test("someone with a phone number adds an email in Settings, then signs in with it", async ({ page }, info) => {
  const { db, id, phone, password, readCode, text, button, finish } = await settingsFixture(page, info, "617");
  // Five changes an hour come from one place, so each browser is somewhere else.
  await page.setExtraHTTPHeaders({ "cf-connecting-ip": "203.0.113." + (100 + Number(phone.slice(-2))) });
  const email = inboxFor(phone, "dana");
  const row = page
    .locator("dialog[open] button.row")
    .filter({ hasText: words.field.email, hasNotText: newsWords.title });
  try {
    await openApp(page, "/settings");
    await expect(row).toContainText(settingsWords.add);
    await row.click();
    await expect(page.getByText(mail.why)).toBeVisible();
    await field(page, w.yourPassword).fill(password);
    await button(w.next).click();
    await field(page, mail.field).fill(email);
    await button(by.text).click();
    await waitForState(page.locator('[data-settings="confirm"]'), "code");
    await field(page, emailWords.code.label).fill(await readCode(email));
    await button(words.code.check).click();
    await waitForState(page.locator("form[data-settings]"), "saved");
    await expect(page.getByText(mail.addedLine.phone(email))).toBeVisible();
    await expect.poll(async () => (await text())?.body).toContain("email changed");
    await button(words.common.done).click();
    await expect(row).toContainText("da•••@example.com");

    await page.context().clearCookies();
    await openApp(page, "/sign-in?next=%2Ffeed");
    await byEmail(page);
    await field(page, words.field.email).fill(email);
    await field(page, w.password).fill(password);
    await button(w.signIn).click();
    await expect(page).toHaveURL(/\/feed$/);
    expect(await db.user.findUniqueOrThrow({ where: { id } })).toMatchObject({
      phoneNumber: phone,
      email,
      emailVerified: true,
    });
  } finally {
    await finish();
  }
});

test("a closed country takes an email to tell, and China points to email", async ({ page }, info) => {
  const { db, phone, text, button, state, cleanup } = accountFixture(page, info, "618");
  const email = inboxFor(phone, "waits");
  try {
    await openApp(page, "/sign-up");
    await pick(page, /^Country code/, "China");
    await button(emailWords.useEmail).press("Enter");
    // The button goes away with the press, so the keys go on from the box it made.
    await expect(field(page, words.field.email)).toBeFocused();
    await expect(page.getByRole("dialog").getByRole("button", { name: emailWords.live + ", China" })).toBeVisible();
    await field(page, words.field.email).fill(email);
    await button(by.text).click();
    await state("nocountry", "country-closed");
    await button(w.tell).click();
    await state("nocountry", "told");
    await expect(page.getByText(by.wait(email))).toBeVisible();
    expect(await db.countryWaitlist.count({ where: { email, countryCode: "CN" } })).toBe(1);
    expect(await text(email)).toBeNull();
  } finally {
    await db.countryWaitlist.deleteMany({ where: { email } });
    await cleanup();
  }
});

test("an adult in Australia joins with an email, and someone of 17 can't", async ({ page }, info) => {
  const { db, phone, readCode, text, button, state, cleanup } = accountFixture(page, info, "619");
  await somewhereElse(page);
  const email = inboxFor(phone, "bay");
  try {
    await openApp(page, "/sign-up?next=%2Ffeed");
    await pick(page, /^Country code/, "Australia");
    await expect(page.getByRole("dialog").getByText(emailWords.noTexts("Australia"))).toBeVisible();
    await button(emailWords.useEmail).press("Enter");
    await expect(field(page, words.field.email)).toBeFocused();
    await expect(page.getByRole("dialog").getByRole("button", { name: emailWords.live + ", Australia" })).toBeVisible();
    // Hidden on a phone held sideways, where there is no room for it.
    await expect(page.getByText(by.hint(18))).toBeAttached();
    const fill = async (years: number) => {
      await field(page, words.field.email).fill(email);
      await field(page, w.pickPassword).fill("eight123");
      const born = birthdayOf(years);
      await pick(page, words.field.month, born.month);
      await pick(page, words.field.day, born.day);
      await pick(page, words.field.year, born.year);
      await button(by.text).click();
    };
    await fill(17);
    await state("young", "too-young");
    await expect(page.getByRole("dialog").getByRole("heading")).toHaveText(w.title.young(18));
    expect(await text(email)).toBeNull();

    await openApp(page, "/sign-up?next=%2Ffeed");
    await byEmail(page);
    await pick(page, new RegExp("^" + emailWords.live), "Australia");
    await fill(30);
    await state("code", "waiting");
    await field(page, emailWords.code.label).fill(await readCode(email));
    await state("name", "blank");
    // Kept already, so somebody who leaves here still gets their own help line.
    expect(await db.user.findUniqueOrThrow({ where: { email } })).toMatchObject({ countryCode: "AU" });
    await field(page, w.display).fill("Bay");
    await page.getByLabel(w.address).fill("bay" + phone.slice(-2));
    await button(w.next).click();
    // Where they said they live is picked already, and Australia asks for no state.
    await state("about", "blank");
    await expect(page.getByRole("dialog").getByRole("button", { name: w.country + ", Australia" })).toBeVisible();
    await button(w.done).click();
    await expect(page).toHaveURL(/\/feed$/);
    expect(await db.user.findUniqueOrThrow({ where: { email } })).toMatchObject({
      phoneNumber: null,
      countryCode: "AU",
      regionCode: null,
    });
  } finally {
    await db.makerPage.deleteMany({ where: { user: { email } } });
    await db.user.deleteMany({ where: { email } });
    await cleanup();
  }
});

test("a right code whose answer was lost, joining or with a new password, still gets in on the next try", async ({
  page,
}, info) => {
  const { db, phone, readCode, button, state, cleanup } = accountFixture(page, info, "617");
  await page.setExtraHTTPHeaders({ "cf-connecting-ip": "203.0.113." + Number(phone.slice(-2)) });
  const email = inboxFor(phone, "lost"),
    route = "**/api/accounts/getting-in";
  /** The server does its part, and the browser hears nothing of it, cookies included. */
  const loseAnswer = () =>
    page.route(route, async request => {
      const kept = await page.context().cookies();
      await request.fetch();
      await page.context().clearCookies();
      await page.context().addCookies(kept);
      await request.abort();
    });
  try {
    await openApp(page, "/sign-up?next=%2Ffeed");
    await byEmail(page);
    await field(page, words.field.email).fill(email);
    await field(page, w.pickPassword).fill("eight123");
    await pick(page, words.field.month, "January");
    await pick(page, words.field.day, "1");
    await pick(page, words.field.year, "1990");
    await pick(page, new RegExp("^" + emailWords.live), "United States");
    await button(by.text).click();
    await state("code", "waiting");
    const first = await readCode(email);
    await loseAnswer();
    await field(page, emailWords.code.label).fill(first);
    await state("code", "noconn");
    expect(await db.user.count({ where: { email } })).toBe(1);
    await page.unroute(route);
    await button(words.code.check).click();
    await state("name", "blank");

    await page.context().clearCookies();
    await openApp(page, "/forgot-password?next=%2Ffeed");
    await byEmail(page);
    await field(page, words.field.email).fill(email);
    await button(by.text).click();
    await state("newpw", "waiting");
    await expect.poll(() => readCode(email)).not.toBe(first);
    await field(page, w.newPassword).fill("another123");
    await loseAnswer();
    await field(page, emailWords.code.label).fill(await readCode(email));
    await button(w.save).click();
    await state("newpw", "noconn");
    await page.unroute(route);
    await button(w.save).click();
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page).not.toHaveURL(/forgot-password/);
  } finally {
    await db.makerPage.deleteMany({ where: { user: { email } } });
    await db.user.deleteMany({ where: { email } });
    await cleanup();
  }
});
