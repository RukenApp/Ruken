import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { verifyPassword } from "better-auth/crypto";
import { notTheCode, somewhereElse } from "../support/accounts.ts";
import { handOn, type Hand } from "../support/hands.ts";
import { plugInPad } from "../support/pad.ts";
import { openApp, pageRoot } from "../support/phone.ts";
import { settingsFixture, typeCode } from "../support/settings.ts";
import { putOnStaff, takeOffStaff } from "../support/staff.ts";
import { pageHasSettled, waitForState } from "../support/wait.ts";
import { checkPage } from "./inbox/check-page.ts";
import { sections } from "../../src/features/accounts/settings.ts";
import { words as computers } from "../../src/lib/words/computers/en.ts";
import { words } from "../../src/lib/words/en.ts";
import { words as settingsWords } from "../../src/lib/words/settings/en.ts";
import { words as emailWords } from "../../src/lib/words/email/en.ts";
import { words as newsWords } from "../../src/lib/words/playernews/en.ts";

// Settings when something is wrong with what somebody typed, or with the connection.
const w = settingsWords,
  a = words.gettingIn,
  mail = emailWords.settings;
type Account = Awaited<ReturnType<typeof settingsFixture>>;
/** A box by its label, which can also hold a Show button, a count or what is wrong. */
const field = (page: Page, name: string) => page.getByLabel(name).and(page.locator("input"));
const row = (page: Page, name: string) =>
  page.locator("dialog[open] button.row").filter({ hasText: name, hasNotText: newsWords.title });
/** Opens a row's card, which is a page of its own. What is typed there before its script is ready can be lost. */
const openRow = async (page: Page, name: string) => {
  await row(page, name).click();
  await expect(page).not.toHaveURL("/settings");
  await waitForState(pageRoot(page), "ready");
};
const step = (page: Page, name: string) => page.locator(`[data-settings="${name}"]`);
const says = (page: Page, line: string) => expect(page.getByRole("alert")).toHaveText(line);
const teen = ({ db, id }: Account) =>
  db.user.update({ where: { id }, data: { adultOn: new Date(Date.now() + 500 * 86400_000) } });
const passwordIs = async ({ db, id }: Account, password: string) =>
  verifyPassword({ password, hash: (await db.account.findFirstOrThrow({ where: { userId: id } })).password! });

test("every row of Settings opens its card, and Back returns to Settings", async ({ page }, info) => {
  const account = await settingsFixture(page, info, "831");
  try {
    await teen(account);
    for (const section of sections) {
      // An adult's alone, and a child's old link leads back.
      const adults = section === "texts" || section === "emails",
        shown = adults ? "/settings" : "/settings/" + section;
      await openApp(page, "/settings/" + section);
      await expect(page).toHaveURL(shown);
      await expect(page.getByRole("dialog").last()).toBeVisible();
      await pageHasSettled(page, "dialog[open]");
      await checkPage(page);
      if (adults) continue;
      await page
        .getByRole("dialog")
        .last()
        .getByRole("button", { name: section === "language" ? words.common.close : words.common.back, exact: true })
        .click();
      await expect(page).toHaveURL("/settings");
      await waitForState(step(page, "settings"), "rest");
    }
    await page.context().clearCookies({ name: "rk_session" });
    await openApp(page, "/settings/name");
    await expect(page).toHaveURL("/sign-in?next=/settings/name");
  } finally {
    await account.finish();
  }
});

test("a new phone number is turned down for a wrong password, a taken number or a wrong code, and nothing changes until it is right", async ({
  page,
}, info) => {
  // The browser is signed in as the last of the two.
  const other = await settingsFixture(page, info, "833"),
    account = await settingsFixture(page, info, "832");
  const { db, id, phone, password, button, text, readCode, mayAskAgain } = account,
    next = phone.replace("+1832", "+1834");
  try {
    await somewhereElse(page);
    await openApp(page, "/settings/phone");
    await waitForState(step(page, "current"), "rest");
    await field(page, a.yourPassword).fill("notright");
    await button(a.next).click();
    await says(page, a.wrongpw);
    await field(page, a.yourPassword).fill(password);
    await button(a.next).click();
    await waitForState(step(page, "phone"), "rest");
    await field(page, w.newPhone).fill("555");
    await button(a.text).click();
    await says(page, words.field.phoneTooShort);
    await field(page, w.newPhone).fill(other.phone);
    await button(a.text).click();
    await says(page, w.usedph);
    await field(page, w.newPhone).fill(next);
    await button(a.text).click();
    await waitForState(step(page, "confirm"), "code");
    const code = await readCode(next);
    await field(page, words.code.label).fill(notTheCode(code));
    await button(words.code.check).click();
    await says(page, words.code.wrong);
    await expect(field(page, words.code.label)).toHaveValue("");
    expect((await db.user.findUniqueOrThrow({ where: { id } })).phoneNumber).toBe(phone);
    // Back is for a mistyped number.
    await button(words.common.back).click();
    await waitForState(step(page, "phone"), "rest");
    await expect(field(page, w.newPhone)).toHaveValue(next);
    await mayAskAgain(next);
    await button(a.text).click();
    await waitForState(step(page, "confirm"), "code");
    await expect.poll(() => readCode(next)).not.toBe(code);
    await field(page, words.code.label).fill(await readCode(next));
    await button(words.code.check).click();
    await waitForState(page.locator("form[data-settings]"), "saved");
    await expect(page.getByText(w.changedPhone(next))).toBeVisible();
    await expect.poll(async () => (await text())?.body).toContain("phone number changed");
    expect((await db.user.findUniqueOrThrow({ where: { id } })).phoneNumber).toBe(next);
  } finally {
    await other.finish();
    await account.finish();
  }
});

test("someone who forgot their password gets a code in Settings and picks a new one", async ({ page }, info) => {
  const account = await settingsFixture(page, info, "835"),
    { db, id, sessionId, another, button, readCode, finish } = account;
  try {
    await another("iPad");
    await somewhereElse(page);
    await openApp(page, "/settings/password");
    await field(page, w.current).fill("notright");
    await field(page, a.newPassword).fill("newpass1");
    await button(words.cookies.save).click();
    await says(page, a.wrongpw);
    expect(await passwordIs(account, account.password)).toBe(true);
    await button(a.title.forgot).click();
    await waitForState(step(page, "forgot"), "rest");
    await expect(page.getByText(w.forgot(account.phone.slice(-4)))).toBeVisible();
    await button(a.text).click();
    await waitForState(step(page, "check"), "code");
    const code = await readCode();
    await field(page, words.code.label).fill(notTheCode(code));
    await button(words.code.check).click();
    await says(page, words.code.wrong);
    await field(page, words.code.label).fill(code);
    await button(words.code.check).click();
    await waitForState(step(page, "reset"), "rest");
    await field(page, a.newPassword).fill("short");
    await button(words.cookies.save).click();
    await says(page, a.short);
    await field(page, a.newPassword).fill("newpass1");
    await button(words.cookies.save).click();
    await waitForState(page.locator("form[data-settings]"), "saved");
    await expect(page.getByText(w.nextPassword)).toBeVisible();
    expect(await passwordIs(account, "newpass1")).toBe(true);
    // Everywhere else is signed out, and here stays signed in.
    expect(await db.session.findMany({ where: { userId: id }, select: { id: true } })).toEqual([{ id: sessionId }]);
    await button(words.common.done).click();
    await waitForState(step(page, "settings"), "rest");
  } finally {
    await finish();
  }
});

test("a name or address that can't be used says why, and what was typed waits for the connection", async ({
  page,
}, info) => {
  const other = await settingsFixture(page, info, "837"),
    account = await settingsFixture(page, info, "836");
  const { db, id, button, finish } = account,
    taken = "river" + id.slice(0, 8),
    address = page.getByLabel(a.address).and(page.locator("input"));
  try {
    await db.makerPage.create({ data: { userId: other.id, name: "River", handle: taken } });
    await openApp(page, "/settings/name");
    await address.fill("ab");
    await says(page, w.badaddr);
    await address.fill(taken);
    await says(page, words.field.addressTaken);
    const free = page.getByRole("group", { name: words.field.tryOne }).getByRole("button").first(),
      picked = (await free.textContent())!.slice(1);
    await free.click();
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(address).toHaveValue(picked);
    await field(page, w.display).first().fill(" ");
    await button(words.cookies.save).click();
    await says(page, w.invalid);
    await field(page, w.display).first().fill("River");
    await page.route("**/api/accounts/settings", route => route.abort());
    await button(words.cookies.save).click();
    await says(page, a.noconn);
    await expect(address).toHaveValue(picked);
    await page.unroute("**/api/accounts/settings");
    await button(words.cookies.save).click();
    await waitForState(page.locator("form[data-settings]"), "saved");
    await expect(page.getByText(w.page(picked))).toBeVisible();
    expect(await db.makerPage.findUniqueOrThrow({ where: { userId: id } })).toMatchObject({
      name: "River",
      handle: picked,
    });
  } finally {
    await other.finish();
    await finish();
  }
});

test("someone with only an email changes it, forgets the password and adds a phone, with every code by email", async ({
  page,
}, info) => {
  const account = await settingsFixture(page, info, "838"),
    { db, id, phone, password, button, text, readCode, mayAskAgain, finish } = account;
  const [first, second] = ["rosa", "rosa.new"].map(name => name + phone.slice(1) + "@example.com") as [string, string];
  const enter = async (code: string) => {
    await field(page, words.code.label).or(field(page, emailWords.code.label)).fill(code);
    await button(words.code.check).click();
  };
  try {
    await db.user.update({
      where: { id },
      data: { phoneNumber: null, phoneNumberVerified: false, email: first, emailVerified: true },
    });
    await somewhereElse(page);
    await openApp(page, "/settings");
    await expect(row(page, w.phone)).toContainText(w.add);
    await openRow(page, words.field.email);
    await field(page, a.yourPassword).fill(password);
    await button(a.next).click();
    await expect(page.getByText(mail.now("ro•••@example.com"))).toBeVisible();
    await field(page, mail.field).fill("rosa@");
    await button(emailWords.gettingIn.text).click();
    await says(page, emailWords.wrong);
    await field(page, mail.field).fill(second);
    await button(emailWords.gettingIn.text).click();
    await waitForState(step(page, "confirm"), "code");
    await enter(await readCode(second));
    await waitForState(page.locator("form[data-settings]"), "saved");
    await expect(page.getByText(mail.changedLine(second))).toBeVisible();
    // The old address hears of it, so nobody can take an account in silence.
    await expect.poll(async () => (await text(first))?.body).toContain("email changed");
    await button(words.common.done).click();

    await openRow(page, a.password);
    await button(a.title.forgot).click();
    await expect(page.getByText(mail.forgot("ro•••@example.com"))).toBeVisible();
    await mayAskAgain(second);
    const old = await readCode(second);
    await button(emailWords.gettingIn.text).click();
    await waitForState(step(page, "check"), "code");
    await expect.poll(() => readCode(second)).not.toBe(old);
    await enter(await readCode(second));
    await waitForState(step(page, "reset"), "rest");
    await field(page, a.newPassword).fill("newpass1");
    await button(words.cookies.save).click();
    await waitForState(page.locator("form[data-settings]"), "saved");
    await button(words.common.done).click();

    await openRow(page, w.phone);
    await expect(page.getByText(mail.whyNoPhone)).toBeVisible();
    await field(page, a.yourPassword).fill("newpass1");
    await button(a.next).click();
    await field(page, w.newPhone).fill(phone);
    await button(a.text).click();
    await waitForState(step(page, "confirm"), "code");
    await enter(await readCode(phone));
    await waitForState(page.locator("form[data-settings]"), "saved");
    await expect(page.getByText(mail.addedLine.email(phone))).toBeVisible();
    await button(words.common.done).click();
    await expect(row(page, w.phone)).toContainText(phone.slice(-4));
    expect(await db.user.findUniqueOrThrow({ where: { id } })).toMatchObject({
      phoneNumber: phone,
      phoneNumberVerified: true,
      email: second,
      emailVerified: true,
    });
  } finally {
    await finish();
  }
});

test("a teen whose parent said yes turns learning off, and a choice that doesn't save goes back", async ({
  page,
}, info) => {
  const account = await settingsFixture(page, info, "839"),
    { db, id, finish } = account;
  const learn = page.getByRole("switch", { name: w.learn }),
    feed = page.locator('[data-you="feed"]');
  try {
    await teen(account);
    const at = new Date();
    await db.parentAsk.create({
      data: {
        teenUserId: id,
        askedAt: at,
        answeredAt: at,
        answer: "yes",
        phoneHash: "d".repeat(64),
        tokenHash: id.replaceAll("-", "").repeat(2),
      },
    });
    await openApp(page, "/settings");
    await openRow(page, w.feed);
    await expect(learn).toBeChecked();
    await page.route("**/api/me/feed/learning", route => route.abort());
    await learn.click();
    await waitForState(feed, "failed");
    await expect(learn).toBeChecked();
    await page.unroute("**/api/me/feed/learning");
    await learn.click();
    await waitForState(feed, "ready");
    await expect(learn).not.toBeChecked();
    await page.reload();
    await expect(learn).not.toBeChecked();
    await learn.click();
    await waitForState(feed, "ready");
    await page.reload();
    await expect(learn).toBeChecked();
  } finally {
    await db.parentAsk.deleteMany({ where: { teenUserId: id } });
    await finish();
  }
});

test("a deletion can be backed out of, says when it didn't go through, and waits for a staff role to go", async ({
  page,
}, info) => {
  const { db, id, password, button, finish } = await settingsFixture(page, info, "840");
  const active = async () => expect((await db.user.findUniqueOrThrow({ where: { id } })).status).toBe("active");
  try {
    await openApp(page, "/settings");
    await button(w.delete).click();
    await waitForState(step(page, "delete"), "rest");
    await button(w.keep).click();
    await waitForState(step(page, "settings"), "rest");
    await active();
    await button(w.delete).click();
    await field(page, a.yourPassword).fill("notright");
    await button(w.delete).click();
    await says(page, a.wrongpw);
    await active();
    await field(page, a.yourPassword).fill(password);
    await page.route("**/api/accounts/settings", route => route.abort());
    await button(w.delete).click();
    await waitForState(step(page, "delete"), "failed");
    await says(page, a.noconn);
    await page.unroute("**/api/accounts/settings");
    await putOnStaff(db, id, "help");
    await button(w.delete).click();
    await says(page, w.staff);
    await active();
    await takeOffStaff(db, id);
    await button(w.delete).click();
    await waitForState(step(page, "settings"), "deleting");
  } finally {
    await takeOffStaff(db, id);
    await finish();
  }
});

test("a device that wasn't signed out stays on the list, and says so", async ({ page }, info) => {
  const { db, another, finish } = await settingsFixture(page, info, "841"),
    device = page.locator(".device").filter({ hasText: w.device.tablet });
  try {
    const { id } = await another("iPad");
    await openApp(page, "/settings/devices");
    await page.route("**/api/accounts/settings", route => route.fulfill({ status: 503 }));
    await device.getByRole("button", { name: w.signOut }).click();
    await says(page, words.common.didntSave);
    await expect(device).toHaveCount(1);
    expect(await db.session.count({ where: { id } })).toBe(1);
    await page.unroute("**/api/accounts/settings");
    await device.getByRole("button", { name: w.signOut }).click();
    await expect(page.getByText(w.signedOut)).toBeVisible();
    await expect(page.getByText(w.only)).toBeVisible();
    expect(await db.session.count({ where: { id } })).toBe(0);
  } finally {
    await finish();
  }
});

test("No keeps a computer out, and a code that is wrong or was answered says so", async ({ page, request }, info) => {
  const { db, id, button, finish } = await settingsFixture(page, info, "842"),
    link = computers;
  try {
    await somewhereElse(page);
    await typeCode(page, "ZZZZ-ZZZZ");
    await says(page, link.problem.wrong);
    const start = await (await request.post("/api/v1/sign-in/start", { data: { name: "Not mine" } })).json();
    await typeCode(page, start.code);
    await expect(page.getByText(link.named("Not mine"))).toBeVisible();
    await button(link.no).click();
    await expect(page.getByText(link.stopped)).toBeVisible();
    await typeCode(page, start.code);
    await says(page, link.problem.answered);
    expect(
      (
        await request.post("/api/v1/sign-in/finish", { data: { code: start.code, deviceSecret: start.deviceSecret } })
      ).ok(),
    ).toBe(false);
    expect(await db.computerKey.count({ where: { userId: id } })).toBe(0);
    await button(link.back).click();
    await waitForState(step(page, "settings"), "rest");
  } finally {
    await finish();
  }
});

test("a Settings card whose code doesn't come says so, and Try again opens it", async ({ page }, info) => {
  const { button, finish } = await settingsFixture(page, info, "843"),
    code = /\/_app\/immutable\/.+\.js$/;
  try {
    // What friends see has its own code, so none of the other cards' is here yet.
    await openApp(page, "/settings/friends");
    await waitForState(page.locator("[data-friends-see]"), "rest");
    await page.route(code, route => route.abort());
    await page.getByRole("dialog").getByRole("button", { name: words.language.button }).click();
    await says(page, words.buy.loadFailedLine);
    await page.unroute(code);
    await button(words.common.tryAgain).click();
    await expect(button(words.language.name)).toBeVisible();
  } finally {
    await finish();
  }
});

async function nameWith(hand: Hand, page: Page, info: TestInfo) {
  const { db, id, button, finish } = await settingsFixture(page, info, hand === "keys" ? "844" : "845"),
    hands = handOn(page, hand);
  try {
    if (hand === "pad") await plugInPad(page);
    await openApp(page, "/settings");
    await waitForState(step(page, "settings"), "rest");
    await hands.press(row(page, w.name));
    await waitForState(step(page, "name"), "rest");
    // The server draws this card, and keys reach it once its script is there.
    await waitForState(pageRoot(page), "ready");
    await hands.type(field(page, w.display).first(), "river");
    await hands.type(page.getByLabel(a.address).and(page.locator("input")), "r" + id.slice(0, 5));
    await hands.press(button(words.cookies.save));
    await waitForState(page.locator("form[data-settings]"), "saved");
    await hands.press(button(words.common.done));
    await waitForState(step(page, "settings"), "rest");
    await expect(row(page, w.name)).toContainText("river");
    expect((await db.makerPage.findUniqueOrThrow({ where: { userId: id } })).handle).toBe("r" + id.slice(0, 5));
  } finally {
    await finish();
  }
}
test("keys alone can change a name in Settings", ({ page }, info) => nameWith("keys", page, info));
test("a gamepad alone can change a name in Settings", ({ page }, info) => nameWith("pad", page, info));
