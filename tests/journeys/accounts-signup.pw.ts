import { createHmac } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { accountFixture, phoneOf, secret } from "../support/accounts.ts";
import { openApp, pageRoot } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";
import { words } from "../../src/lib/words/en.ts";

const w = words.gettingIn;
async function pick(page: Page, label: string | RegExp, choice: string) {
  await page.getByRole("dialog").getByRole("button", { name: label, exact: true }).click();
  await page.getByRole("searchbox").fill(choice);
  await page.locator(".choice").filter({ hasText: choice }).first().click();
}

async function signup(page: Page, phone: string, year?: string) {
  await openApp(page, "/sign-up?next=%2Fsearch%3Fq%3Dorbit");
  await page.getByLabel(words.field.phone, { exact: true }).fill(phone);
  if (!year) return;
  await page.getByLabel(w.pickPassword).and(page.locator("input")).fill("eight123");
  await pick(page, words.field.month, "March");
  await pick(page, words.field.day, "14");
  await pick(page, words.field.year, year);
}

test("an adult visitor signs up with code, name, handle suggestions, and country then returns to their destination", async ({
  page,
}, info) => {
  const { db, phone, readCode, button, state, cleanup } = accountFixture(page, info, "202");
  // Each browser and layout gets its own signup rate limit.
  // An address with a zero in front, as in 192.0.2.04, isn't one, and all of those share one limit.
  await page.setExtraHTTPHeaders({ "cf-connecting-ip": "192.0.2." + Number(phone.slice(-2)) });
  const handle = "dana" + phone.slice(-2);
  const id = crypto.randomUUID();
  try {
    await db.user.create({
      data: { id, name: "Dana", email: id + "@test.ruken.invalid", makerPage: { create: { handle, name: "Dana" } } },
    });
    await signup(page, phone, "1990");
    await button(w.text).click();
    await state("code", "waiting");
    expect((await page.context().cookies()).find(c => c.name === "rk_signup_browser")?.httpOnly).toBe(true);
    // A code that could not be sent stays in its boxes. A seventh number at either end neither changes it nor sends it again.
    const typed = page.getByLabel(words.code.label, { exact: true }),
      texted = await readCode(),
      route = "**/api/accounts/getting-in";
    let sent = 0;
    await page.route(route, request => {
      sent++;
      return request.abort();
    });
    await typed.fill(texted);
    await state("code", "noconn");
    await expect(typed).toHaveValue(texted);
    for (const at of [0, 6]) {
      await typed.focus();
      await typed.evaluate((el: HTMLInputElement, caret) => el.setSelectionRange(caret, caret), at);
      await page.keyboard.type("9");
      await expect(typed).toHaveValue(texted);
    }
    expect(sent).toBe(1);
    await page.unroute(route);
    await button(words.code.check).click();
    await state("name", "blank");
    await page.getByLabel(w.display).and(page.locator("input")).fill("River");
    await page.getByLabel(w.address).fill(handle);
    await button(w.next).click();
    await state("name", "taken");
    const choices = page.getByRole("group", { name: words.field.tryOne }).getByRole("button");
    await expect(choices).toHaveCount(3);
    await choices.first().click();
    await state("name", "picked");
    await button(w.next).click();
    await state("about", "blank");
    await expect(page.getByText("March 14, 1990")).toBeVisible();
    await page.reload();
    await expect(page.getByText(w.adult)).toBeVisible();
    // The page starts with the place the test computer is really in, which on a shared runner can be Canada already.
    await pick(page, /^Country, /, "Canada");
    await pick(page, /^Province/, "Ontario");
    await button(w.done).click();
    await expect(page).toHaveURL("/search?q=orbit");
    const user = await db.user.findUniqueOrThrow({ where: { phoneNumber: phone }, include: { makerPage: true } });
    expect(user).toMatchObject({
      name: "River",
      countryCode: "CA",
      regionCode: "ON",
      makerPage: { listed: true, handle: handle + "1" },
    });
    expect(user.adultOn?.toISOString().slice(0, 10)).toBe("2008-03-14");
  } finally {
    await db.makerPage.deleteMany({ where: { userId: id } });
    await db.user.deleteMany({ where: { id } });
    await cleanup();
  }
});

test("an under-13 birth date shows the age refusal and stores nothing", async ({ page }, info) => {
  const { db, phone, numberHash, button, state, text, cleanup } = accountFixture(page, info, "303");
  try {
    await signup(page, phone, String(new Date().getFullYear() - 8));
    await button(w.text).click();
    await state("young", "too-young");
    expect(await text()).toBeNull();
    expect(await db.pendingSignUp.count({ where: { numberHash } })).toBe(0);
    expect(await db.verification.count({ where: { identifier: { endsWith: phone } } })).toBe(0);
    expect(await db.user.count({ where: { phoneNumber: phone } })).toBe(0);
    expect(await db.countryWaitlist.count({ where: { phoneNumber: phone } })).toBe(0);
  } finally {
    await cleanup();
  }
});

test("a 13-year-old in Quebec sees the age refusal, which says 14, and nothing is stored or texted", async ({
  page,
}, info) => {
  const { db, phone, numberHash, button, state, text, cleanup } = accountFixture(page, info, "506");
  try {
    await signup(page, phone);
    await page.getByLabel(w.pickPassword).and(page.locator("input")).fill("eight123");
    // The page starts with the place the test computer is really in, which on a shared runner can be Quebec already. Another country
    // first clears the province.
    await pick(page, words.field.countryCode("+1"), "United States");
    await pick(page, words.field.countryCode("+1"), "Canada");
    // Born on 1 January, so they are 13 for the whole of this year.
    await pick(page, words.field.month, "January");
    await pick(page, words.field.day, "1");
    await pick(page, words.field.year, String(new Date().getFullYear() - 13));
    await button(w.text).click();
    await state("signup", "noprovince");
    await expect(page.getByRole("alert")).toHaveText(w.noprovince);
    await pick(page, /^Province/, "Quebec");
    await expect(page.getByRole("alert")).toHaveCount(0);
    await button(w.text).click();
    await state("young", "too-young");
    await expect(page.getByRole("dialog").getByRole("heading")).toHaveText(w.title.young(14));
    expect(await text()).toBeNull();
    expect(await db.pendingSignUp.count({ where: { numberHash } })).toBe(0);
    expect(await db.verification.count({ where: { identifier: { endsWith: phone } } })).toBe(0);
    expect(await db.user.count({ where: { phoneNumber: phone } })).toBe(0);
  } finally {
    await cleanup();
  }
});

/** Signs up as a 13-year-old in the United States, then picks Quebec on "About you". */
async function thirteenPicksQuebec(page: Page, { phone, readCode, button, state }: ReturnType<typeof accountFixture>) {
  await page.setExtraHTTPHeaders({ "cf-connecting-ip": "198.51.100." + Number(phone.slice(-2)) });
  await signup(page, phone);
  await page.getByLabel(w.pickPassword).and(page.locator("input")).fill("eight123");
  await pick(page, words.field.countryCode("+1"), "United States");
  await pick(page, words.field.month, "January");
  await pick(page, words.field.day, "1");
  await pick(page, words.field.year, String(new Date().getFullYear() - 13));
  await button(w.text).click();
  await state("code", "waiting");
  await page.getByLabel(words.code.label, { exact: true }).fill(await readCode());
  await state("name", "blank");
  await page.getByLabel(w.display).and(page.locator("input")).fill("River");
  await page.getByLabel(w.address).fill("river" + phone.slice(-2));
  await button(w.next).click();
  await state("about", "blank");
  await pick(page, /^Country, /, "Canada");
  await pick(page, /^Province/, "Quebec");
}

test("a 13-year-old who picks Quebec only after signing up has the new account removed", async ({ page }, info) => {
  const account = accountFixture(page, info, "707");
  const { db, phone, button, state, cleanup } = account;
  try {
    await thirteenPicksQuebec(page, account);
    expect(await db.user.count({ where: { phoneNumber: phone } })).toBe(1);
    await button(w.next).click();
    await state("young", "too-young");
    await expect(page.getByRole("dialog").getByRole("heading")).toHaveText(w.title.young(14));
    expect(await db.user.count({ where: { phoneNumber: phone } })).toBe(0);
    expect(await db.makerPage.count({ where: { handle: "river" + phone.slice(-2) } })).toBe(0);
    expect(
      (await page.context().cookies()).map(({ name }) => name).filter(name => name.endsWith("rk_session")),
    ).toEqual([]);
    await button(w.clips).click();
    // The whole page is loaded afresh. The address alone can change first, and going on then cuts that load off.
    await page.waitForURL(/\/feed$/);
    await waitForState(pageRoot(page), "ready");
    await page.goto("/sign-up?step=about");
    await state("signup", "blank");
  } finally {
    await cleanup();
  }
});

test("a new account removed while the connection drops starts over on the next try", async ({ page }, info) => {
  const account = accountFixture(page, info, "708");
  const { db, phone, button, state, cleanup } = account;
  const route = "**/api/accounts/getting-in";
  try {
    await thirteenPicksQuebec(page, account);
    const cookies = await page.context().cookies();
    await page.route(route, async request => {
      await request.fetch();
      // The browser never saw the answer, so it still holds the cookie the answer took away.
      await page.context().addCookies(cookies);
      await request.abort();
    });
    await button(w.next).click();
    await state("about", "noconn");
    expect(await db.user.count({ where: { phoneNumber: phone } })).toBe(0);
    await page.unroute(route);
    await button(w.next).click();
    await state("signup", "blank");
  } finally {
    await cleanup();
  }
});

test("a closed country shows Tell me when and records the waitlist request without texting", async ({ page }, info) => {
  const { db, phone, numberHash, button, state, text, cleanup } = accountFixture(page, info, "404");
  try {
    await signup(page, phone);
    await pick(page, words.field.countryCode("+1"), "Singapore");
    await button(w.text).click();
    await state("nocountry", "country-closed");
    const where = { countryCode: "SG", phoneNumber: phone };
    expect(await db.countryWaitlist.count({ where })).toBe(0);
    await button(w.tell).click();
    await state("nocountry", "told");
    expect(await db.countryWaitlist.count({ where })).toBe(1);
    expect(await db.pendingSignUp.count({ where: { numberHash } })).toBe(0);
    expect(await text()).toBeNull();
  } finally {
    await cleanup();
  }
});

test("a parent's text whose answer was lost is not called a failure on the next try", async ({
  page,
  baseURL,
}, info) => {
  const { db, phone, button, state, cleanup } = accountFixture(page, info, "812");
  const token = crypto.randomUUID(),
    parent = phoneOf(info, "813"),
    route = "**/api/accounts/parent-ask";
  try {
    await db.user.create({
      data: {
        name: "River",
        email: token + "@test.ruken.invalid",
        phoneNumber: phone,
        phoneNumberVerified: true,
        adultOn: new Date(Date.now() + 500 * 86400000),
        countryCode: "US",
        regionCode: "IL",
        sessions: { create: { token, expiresAt: new Date(Date.now() + 3600000) } },
      },
    });
    await page.context().addCookies([
      {
        name: "rk_session",
        url: baseURL!,
        value: encodeURIComponent(token + "." + createHmac("sha256", secret).update(token).digest("base64")),
      },
    ]);
    await openApp(page, "/sign-up?step=parent");
    await page.getByLabel(w.parentPhone, { exact: true }).fill(parent);
    await page.route(route, async request => {
      await request.fetch();
      await request.abort();
    });
    await button(w.parent).click();
    await state("parent", "noconn");
    await page.unroute(route);
    await button(w.parent).click();
    await state("parentsent", "blank");
    await expect(page.getByRole("dialog").getByRole("heading")).toHaveText(w.title.parentsent);
    expect(await db.parentAsk.count({ where: { teen: { phoneNumber: phone } } })).toBe(1);
  } finally {
    await cleanup();
  }
});
