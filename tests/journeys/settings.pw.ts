import { expect, test } from "@playwright/test";
import { verifyPassword } from "better-auth/crypto";
import { settingsFixture } from "../support/settings.ts";
import { openApp } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";
import { words } from "../../src/lib/words/en.ts";
import { words as settingsWords } from "../../src/lib/words/settings/en.ts";

test("Settings updates name, handle, phone with old-number notice, password, language, and cookies", async ({
  page,
}, info) => {
  const { db, id, sessionId, phone, numberHash, text, password, button, another, finish } = await settingsFixture(
    page,
    info,
    "415",
  );
  const w = settingsWords,
    a = words.gettingIn;
  const next = phone.replace("+1415", "+1416");
  const handle = "river" + phone.slice(-2);
  const field = (name: string) => page.getByLabel(name).and(page.locator("input"));
  const row = (name: string) => page.locator("dialog[open] button.row").filter({ hasText: name });
  const saved = async () => {
    await waitForState(page.locator("form[data-settings]"), "saved");
    await button(words.common.done).click();
    await waitForState(page.locator('[data-settings="settings"]'), "rest");
  };
  try {
    await db.user.update({ where: { id }, data: { adultOn: new Date(Date.now() + 365 * 86400000) } });
    await openApp(page, "/feed");
    await page.getByRole("button", { name: words.menu.you, exact: true }).click();
    await waitForState(page.locator('[data-you="home"]'), "empty");
    await page.getByRole("button", { name: words.feed.settings, exact: true }).click();
    await row(w.name).click();
    await field(w.display).first().fill("River");
    await field(a.address).fill(handle);
    await button(words.cookies.save).click();
    await saved();
    await expect(row(w.name)).toContainText("River");
    expect((await db.makerPage.findUniqueOrThrow({ where: { userId: id } })).handle).toBe(handle);

    await row(w.feed).click();
    await button(a.title.parent).click();
    await field(a.parentPhone).fill(phone.replace("+1415", "+1417"));
    await button(a.parent).click();
    await expect(page.getByText(w.parent.waiting)).toBeVisible();
    await button(w.cancel).click();
    await expect(button(a.title.parent)).toBeVisible();
    await button(words.common.back).click();

    await row(w.phone).click();
    await field(a.yourPassword).fill(password);
    await button(a.next).click();
    await field(w.newPhone).fill(next);
    await button(a.text).click();
    await waitForState(page.locator('[data-settings="confirm"]'), "code");
    const code = async () =>
      (await (await page.request.get("/api/test-sink/texts", { params: { number: next } })).json())?.code;
    await expect.poll(code).toMatch(/^\d{6}$/);
    await field(words.code.label).fill(await code());
    await button(words.code.check).click();
    await saved();
    await expect.poll(async () => (await text())?.body).toContain("phone number changed");
    expect(await db.user.findUnique({ where: { id } })).toMatchObject({
      phoneNumber: next,
      phoneConfirmedAt: expect.any(Date),
    });

    await another("iPad");
    await db.computerKey.create({ data: { userId: id, name: "Other", keyHash: numberHash } });
    await row(a.password).click();
    await field(w.current).fill(password);
    await field(a.newPassword).fill("newpass1");
    await button(words.cookies.save).click();
    await saved();
    const account = await db.account.findFirstOrThrow({ where: { userId: id } });
    expect(await verifyPassword({ password: "newpass1", hash: account.password! })).toBe(true);
    expect(await db.session.findMany({ where: { userId: id }, select: { id: true } })).toEqual([{ id: sessionId }]);
    expect(await db.computerKey.count({ where: { userId: id } })).toBe(0);

    await row(words.languageCard.title).click();
    await button(words.language.name).click();
    await expect
      .poll(async () => (await db.user.findUniqueOrThrow({ where: { id }, select: { language: true } })).language)
      .toBe("en");
    await row(words.cookies.title).click();
    await page.getByRole("switch").first().click();
    await button(words.cookies.save).click();
    await expect(row(words.cookies.title)).toContainText(w.cookies(1));
    const cookies = await page.context().cookies();
    expect(cookies.find(c => c.name === "rk_lang")?.value).toBe("en.account");
    expect(cookies.find(c => c.name === "rk_consent")?.value).toMatch(/\.10$/);
    await button(w.signOut).click();
    await expect(page).toHaveURL("/feed");
    expect(await db.session.count({ where: { userId: id } })).toBe(0);
  } finally {
    await finish();
  }
});

test("signed-out You in the shared frame restores focus for keys and clears it for taps", async ({
  page,
  hasTouch,
}) => {
  // A staff address that isn't there keeps the app's own menu for a visitor.
  await openApp(page, "/staff/missing");
  const you = page.getByRole("button", { name: words.menu.you, exact: true });
  const ask = page.getByRole("dialog", { name: words.signInAsk.title });
  await you.click();
  await expect(ask).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(you).toBeFocused();
  await you.press("Enter");
  const close = ask.getByRole("button", { name: words.common.close });
  if (hasTouch) await close.tap();
  else await close.click();
  await expect(ask).toBeHidden();
  await expect(you).not.toBeFocused();
  await expect(you).toHaveCSS("outline-style", "none");
});

test("signed-out You in the feed continues to /me after sign-in", async ({ page }) => {
  await openApp(page, "/feed");
  await page.getByRole("button", { name: words.menu.you, exact: true }).click();
  await page.getByRole("button", { name: words.common.signIn, exact: true }).click();
  await waitForState(page.locator("[data-sheet]"), "blank");
  expect(new URL(page.url()).searchParams.get("next")).toBe("/me");
});
