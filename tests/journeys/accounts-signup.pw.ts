import { expect, test, type Page } from "@playwright/test";
import { accountFixture } from "../support/accounts.ts";
import { openApp } from "../support/phone.ts";
import { words } from "../../src/lib/words/en.ts";

const w = words.gettingIn;
async function pick(page: Page, label: string, choice: string) {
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

test("an adult visitor signs up with code, name, handle suggestions, and country then returns to their destination", async ({ page }, info) => {
  const { db, phone, readCode, button, state, cleanup } = accountFixture(page, info, "202");
  // Each browser and layout gets its own signup rate limit.
  await page.setExtraHTTPHeaders({ "cf-connecting-ip": "192.0.2." + phone.slice(-2) });
  const handle = "dana" + phone.slice(-2);
  const id = crypto.randomUUID();
  try {
    await db.user.create({ data: { id, name: "Dana", email: id + "@test.ruken.invalid",
      makerPage: { create: { handle, name: "Dana" } } } });
    await signup(page, phone, "1990");
    await button(w.text).click();
    await state("code", "waiting");
    expect((await page.context().cookies()).find(c => c.name === "rk_signup_browser")?.httpOnly).toBe(true);
    await page.getByLabel(words.code.label, { exact: true }).fill(await readCode());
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
    await pick(page, "Country, United States", "Canada");
    await pick(page, w.province, "Ontario");
    await button(w.done).click();
    await expect(page).toHaveURL("/search?q=orbit");
    const user = await db.user.findUniqueOrThrow({ where: { phoneNumber: phone }, include: { makerPage: true } });
    expect(user).toMatchObject({ name: "River", countryCode: "CA", regionCode: "ON", makerPage: { listed: true, handle: handle + "1" } });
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
    expect(await db.verification.count({ where: { identifier: phone } })).toBe(0);
    expect(await db.user.count({ where: { phoneNumber: phone } })).toBe(0);
    expect(await db.countryWaitlist.count({ where: { phoneNumber: phone } })).toBe(0);
  } finally { await cleanup(); }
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
  } finally { await cleanup(); }
});
