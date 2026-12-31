import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { hashPassword } from "better-auth/crypto";
import { accountFixture, notTheCode, phoneOf, somewhereElse } from "../support/accounts.ts";
import { handOn, type Hand } from "../support/hands.ts";
import { plugInPad } from "../support/pad.ts";
import { openApp } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";
import { words } from "../../src/lib/words/en.ts";
import { words as settingsWords } from "../../src/lib/words/settings/en.ts";
import { words as parents } from "../../src/lib/words/parents/en.ts";

// Getting in when something goes wrong on the way, and with one hand alone.
const w = words.gettingIn,
  password = "eight123";
type Account = ReturnType<typeof accountFixture>;
/** A box by its label, which can also hold a Show button, a count or what is wrong. */
const field = (page: Page, name: string) => page.getByLabel(name).and(page.locator("input"));
const phoneBox = (page: Page) => page.getByLabel(words.field.phone, { exact: true });
const codeBox = (page: Page) => page.getByLabel(words.code.label, { exact: true });
/** On the page's own clock, the 30 seconds before another code may be sent. */
const waitOver = (page: Page) => page.clock.runFor(31_000);

/** Somebody who joined before, with the phone number of this journey. */
const joined = async ({ db, phone }: Account, their = password) => {
  const id = crypto.randomUUID();
  await db.user.create({
    data: {
      id,
      name: "Dana",
      email: id + "@test.ruken.invalid",
      phoneNumber: phone,
      phoneNumberVerified: true,
      adultOn: new Date("2008-03-14"),
      accounts: { create: { providerId: "credential", accountId: id, password: await hashPassword(their) } },
    },
  });
  return id;
};
/** The code that came after this one. */
async function nextCode({ readCode }: Account, last: string) {
  await expect.poll(() => readCode()).not.toBe(last);
  return readCode();
}
async function pick(page: Page, label: string | RegExp, choice: string) {
  await page.getByRole("dialog").getByRole("button", { name: label, exact: true }).click();
  await page.getByRole("searchbox").fill(choice);
  await page.locator(".choice").filter({ hasText: choice }).first().click();
}
async function fillSignUp(page: Page, phone: string) {
  await openApp(page, "/sign-up?next=%2Fsearch%3Fq%3Dorbit");
  await phoneBox(page).fill(phone);
  await field(page, w.pickPassword).fill(password);
  await pick(page, words.field.month, "March");
  await pick(page, words.field.day, "14");
  await pick(page, words.field.year, "1990");
}

test("a mistyped number is changed, a wrong code says so, and only the newest code joins", async ({ page }, info) => {
  const account = accountFixture(page, info, "821"),
    mistyped = accountFixture(page, info, "822");
  const { phone, readCode, button, state, mayAskAgain, cleanup } = account;
  try {
    await somewhereElse(page);
    await page.clock.install();
    await fillSignUp(page, mistyped.phone);
    await button(w.text).click();
    await state("code", "waiting");
    await button(words.code.changeNumber).click();
    await state("signup", "blank");
    // What they typed is still there, so only the number is typed again.
    await expect(field(page, w.pickPassword)).toHaveValue(password);
    await expect(phoneBox(page)).toHaveValue(mistyped.phone);
    await phoneBox(page).fill(phone);
    await button(w.text).click();
    await state("code", "waiting");
    await expect(page.getByText(w.sent(phone))).toBeVisible();

    const first = await readCode();
    await codeBox(page).fill(notTheCode(first));
    await state("code", "wrong");
    await expect(page.getByRole("alert")).toHaveText(words.code.wrong);
    await expect(codeBox(page)).toHaveValue("");
    await waitOver(page);
    await mayAskAgain();
    await button(words.code.again).click();
    await state("code", "resent");
    await expect(page.getByText(words.code.resent)).toBeVisible();
    const second = await nextCode(account, first);
    await codeBox(page).fill(first);
    await state("code", "wrong");
    await codeBox(page).fill(second);
    await state("name", "blank");
    expect(await account.db.user.count({ where: { phoneNumber: { in: [phone, mistyped.phone] } } })).toBe(1);
  } finally {
    await mistyped.cleanup();
    await cleanup();
  }
});

test("someone who already has an account is led from joining to signing in", async ({ page }, info) => {
  const account = accountFixture(page, info, "823"),
    { db, phone, button, state, text, cleanup } = account;
  try {
    const id = await joined(account);
    await somewhereElse(page);
    await fillSignUp(page, phone);
    await button(w.text).click();
    await state("signup", "taken");
    await expect(page.getByRole("alert")).toHaveText(w.taken);
    // Their phone hears of it, and gets no code that could never work.
    await expect.poll(async () => (await text())?.body).toContain("already");
    expect((await text()).code ?? null).toBeNull();
    await button(w.instead).click();
    await state("signin", "blank");
    await expect(phoneBox(page)).toHaveValue(phone);
    await field(page, w.password).fill(password);
    await button(w.signIn).click();
    await expect(page).toHaveURL("/search?q=orbit");
    expect(await db.session.count({ where: { userId: id } })).toBe(1);
  } finally {
    await cleanup();
  }
});

test("three wrong codes stop a new password until another code is sent", async ({ page }, info) => {
  const account = accountFixture(page, info, "824"),
    { phone, button, state, readCode, mayAskAgain, cleanup } = account;
  try {
    await joined(account);
    await somewhereElse(page);
    await page.clock.install();
    await openApp(page, "/sign-in?next=%2Fsearch%3Fq%3Dorbit");
    await phoneBox(page).fill(phone);
    await button(w.title.forgot).click();
    await state("forgot", "blank");
    await expect(phoneBox(page)).toHaveValue(phone);
    await button(w.text).click();
    await state("newpw", "waiting");
    const first = await readCode();
    await field(page, w.newPassword).fill("short");
    await codeBox(page).fill(first);
    await button(w.save).click();
    await state("newpw", "short");
    await expect(page.getByRole("alert")).toHaveText(w.short);
    await field(page, w.newPassword).fill("newpassword");
    for (const says of ["wrong", "wrong", "many"]) {
      await codeBox(page).fill(notTheCode(first));
      await button(w.save).click();
      await state("newpw", says);
    }
    await expect(page.getByRole("alert")).toHaveText(words.code.tooMany);
    await expect(codeBox(page)).toBeDisabled();
    await waitOver(page);
    await mayAskAgain();
    await button(words.code.again).click();
    await state("newpw", "resent");
    await codeBox(page).fill(await nextCode(account, first));
    await button(w.save).click();
    await expect(page).toHaveURL("/search?q=orbit");
  } finally {
    await cleanup();
  }
});

test("keys alone can join", async ({ page }, info) => {
  const { db, phone, readCode, state, button, cleanup } = accountFixture(page, info, "825"),
    hands = handOn(page, "keys");
  const choose = async (label: string | RegExp, choice: string) => {
    await hands.press(page.getByRole("dialog").getByRole("button", { name: label, exact: true }));
    await hands.type(page.getByRole("searchbox"), choice);
    await hands.press(page.locator(".choice").filter({ hasText: choice }).first());
  };
  try {
    await somewhereElse(page);
    await openApp(page, "/sign-up?next=%2Fsearch%3Fq%3Dorbit");
    await hands.type(phoneBox(page), phone);
    await hands.type(field(page, w.pickPassword), password);
    await choose(words.field.month, "March");
    await choose(words.field.day, "14");
    await choose(words.field.year, "1990");
    await hands.press(button(w.text));
    await state("code", "waiting");
    await hands.to(codeBox(page));
    // The sixth number sends it.
    await page.keyboard.type(await readCode());
    await state("name", "blank");
    await hands.type(field(page, w.display), "River");
    await hands.type(page.getByLabel(w.address), "keys" + phone.slice(-2));
    await hands.press(button(w.next));
    await state("about", "blank");
    await choose(/^Country, /, "United States");
    await choose(/^State/, "Texas");
    await hands.press(button(w.done));
    await expect(page).toHaveURL("/search?q=orbit");
    expect(await db.user.findUniqueOrThrow({ where: { phoneNumber: phone } })).toMatchObject({
      name: "River",
      countryCode: "US",
      regionCode: "TX",
    });
  } finally {
    await cleanup();
  }
});

async function signInWith(hand: Hand, page: Page, info: TestInfo) {
  const account = accountFixture(page, info, hand === "keys" ? "826" : "827"),
    hands = handOn(page, hand);
  // One letter's key for the most part, as each step on the gamepad's keyboard waits for the page to draw.
  const right = "rrrrrrr1",
    wrong = "notright";
  try {
    const id = await joined(account, right);
    await somewhereElse(page);
    if (hand === "pad") {
      await plugInPad(page);
      // No clips play behind the card: without a graphics chip, WebKit takes seconds to draw each step over a moving, blurred one.
      await page.route(/\.mp4$/, route => route.abort());
    }
    await openApp(page, "/sign-in?next=%2Fsearch%3Fq%3Dorbit");
    if (hand === "pad") {
      // What a browser that saved an old password fills in by itself.
      await phoneBox(page).fill(account.phone.slice(2));
      await field(page, w.password).fill(wrong);
    } else {
      await hands.type(phoneBox(page), account.phone.slice(2));
      await hands.type(field(page, w.password), wrong);
    }
    await hands.press(account.button(w.signIn));
    await account.state("signin", "wrongpw");
    await expect(page.getByRole("dialog").getByRole("alert")).toHaveText(w.wrongpw);
    await hands.type(field(page, w.password), right);
    await hands.press(account.button(w.signIn));
    await expect(page).toHaveURL("/search?q=orbit");
    expect(await account.db.session.count({ where: { userId: id } })).toBe(1);
  } finally {
    await account.cleanup();
  }
}
test("keys alone can sign in after a wrong password", ({ page }, info) => signInWith("keys", page, info));
test("a gamepad alone can put a saved password right and sign in", ({ page }, info) => signInWith("pad", page, info));

test("a parent says no, the teen hears it, and only another parent can be asked", async ({
  page,
  browser,
  baseURL,
}, info) => {
  const account = accountFixture(page, info, "828"),
    { db, phone, text, button, cleanup } = account,
    parent = phoneOf(info, "829");
  const theirs = await browser.newPage({ baseURL, viewport: page.viewportSize() }),
    card = theirs.locator("[data-parent]");
  try {
    const id = await joined(account);
    await db.user.update({
      where: { id },
      data: { adultOn: new Date(Date.now() + 500 * 86400_000), countryCode: "US", regionCode: "IL" },
    });
    await somewhereElse(page);
    await openApp(page, "/sign-in?next=%2Fsettings%2Ffeed");
    await phoneBox(page).fill(phone);
    await field(page, w.password).fill(password);
    await button(w.signIn).click();
    await expect(page).toHaveURL("/settings/feed");
    await button(w.title.parent).click();
    await field(page, w.parentPhone).fill(parent);
    await button(w.parent).click();
    await expect(page.getByText(settingsWords.parent.waiting)).toBeVisible();

    const link = (await text(parent)).body.match(/\/parent\/[\w-]+$/)[0];
    await openApp(theirs, link);
    await waitForState(card, "ask");
    await theirs.route(
      "**/parent/*",
      route => (route.request().method() === "POST" ? route.abort() : route.continue()),
      { times: 1 },
    );
    await theirs.getByRole("button", { name: parents.no }).click();
    await waitForState(card, "failed");
    await expect(theirs.getByRole("alert")).toHaveText(parents.failed);
    await theirs.getByRole("button", { name: parents.no }).click();
    await waitForState(card, "nope");
    await expect(theirs.getByRole("heading", { name: parents.thanksNo })).toBeFocused();
    expect(await db.parentAsk.findFirstOrThrow({ where: { teenUserId: id } })).toMatchObject({ answer: "no" });

    await openApp(page, "/inbox");
    await expect(page.getByRole("listitem").filter({ hasText: "Your parent said no" })).toHaveCount(1);
    await openApp(page, "/settings/feed");
    await expect(page.getByText(settingsWords.parent.no)).toBeVisible();
    await button(settingsWords.again).click();
    // Whoever said no gets no more texts from this teen, and the card never says that this is why.
    await field(page, w.parentPhone).fill(parent);
    await button(w.parent).click();
    await expect(page.getByRole("alert")).toHaveText(w.parentFailed);
    expect((await text(parent)).body).toContain(link);
    await field(page, w.parentPhone).fill(phoneOf(info, "830"));
    await button(w.parent).click();
    await expect(page.getByText(settingsWords.parent.waiting)).toBeVisible();
    await openApp(theirs, link);
    await waitForState(card, "nope");
  } finally {
    await db.inboxState.deleteMany({ where: { user: { phoneNumber: phone } } });
    await db.parentAsk.deleteMany({ where: { teen: { phoneNumber: phone } } });
    await theirs.close();
    await cleanup();
  }
});
