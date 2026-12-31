// Writing to Ruken with no account (/contact): a private picture, copied work, and the answer from the staff room Letters.
import { expect, type Page } from "@playwright/test";
import { numberOf } from "../../src/features/letters/number.ts";
import { words as w } from "../../src/lib/words/contact/en.ts";
import { words as staff } from "../../src/lib/words/staff/en.ts";
import { layoutProblems } from "../support/layout.ts";
import { openApp } from "../support/phone.ts";
import { settingsFixture } from "../support/settings.ts";
import { endOwner, passAsOwner } from "../support/staff.ts";
import { pageHasSettled, waitForState } from "../support/wait.ts";
import { checkPage } from "./inbox/check-page.ts";
import { test } from "./people/member-test.ts";

const body = (page: Page) => page.locator("#the-page");
const field = (page: Page, name: string) => body(page).getByRole("textbox", { name });
const form = (page: Page) => page.locator("[data-contact]");

test("someone without an account reports a private picture, and staff answer it", async ({ page, browser }, info) => {
  // Only for the database: nobody is signed in here.
  const account = await settingsFixture(page, info, "251"),
    { db } = account,
    session = crypto.randomUUID(),
    email = `letter.${crypto.randomUUID()}@example.test`;
  await page.context().clearCookies({ name: "rk_session" });
  const desk = await browser.newContext({ ...info.project.use }),
    room = await desk.newPage();
  try {
    await openApp(page, "/");
    await page.getByRole("link", { name: "Contact", exact: true }).last().click();
    await expect(page).toHaveURL("/contact");
    await pageHasSettled(page);
    await checkPage(page);
    await body(page)
      .getByRole("link", { name: new RegExp(w.kinds["private-picture"].row) })
      .click();
    await expect(page).toHaveURL("/contact/private-picture");
    await pageHasSettled(page);
    await checkPage(page);

    // Nothing filled in: it says what is missing and goes to the first of it.
    const send = body(page).getByRole("button", { name: w.send, exact: true });
    await send.click();
    await expect(field(page, w.fields.where)).toBeFocused();
    await expect(body(page).getByText(w.missing.empty)).toHaveCount(3);
    await expect(body(page).getByText(w.missing.tick)).toHaveCount(2);
    await checkPage(page);

    await field(page, w.fields.where).fill("ruken.io/@someone, the second clip");
    await field(page, w.fields.name).fill("Sam Reed");
    await field(page, w.fields.email).fill(email);
    for (const oath of [w.swears.about_me, w.swears.no_yes])
      await body(page).getByRole("checkbox", { name: oath }).check();
    await expect(body(page).getByText(w.missing.empty)).toHaveCount(0);
    await send.click();
    await waitForState(form(page), "sent");
    const letter = await db.letter.findFirstOrThrow({ where: { email } });
    await expect(body(page)).toContainText(w.done.number(numberOf(letter.id)));
    await expect(body(page)).toContainText(w.done.picture);
    expect(letter.dueAt!.getTime() - letter.at.getTime()).toBe(48 * 3_600_000);
    await checkPage(page);

    await passAsOwner(db, desk, session);
    await openApp(room, "/staff/letters/" + letter.id);
    const shown = room.locator('[data-staff-room="letters"]');
    await waitForState(shown, "waits");
    await expect(shown).toContainText("ruken.io/@someone, the second clip");
    await expect(shown.getByRole("link", { name: "Open ruken.io/@someone" })).toHaveAttribute("href", "/@someone");
    await shown.getByRole("radio", { name: staff.letters.outcomes.took_down.did }).click();
    await expect(shown.getByRole("textbox", { name: staff.letters.answer })).not.toHaveValue("");
    await checkPage(room);
    await shown.getByRole("button", { name: staff.letters.send, exact: true }).click();
    await waitForState(shown, "answered");
    await expect
      .poll(async () => (await db.letter.findUnique({ where: { id: letter.id } }))?.outcome)
      .toBe("took_down");
    await openApp(room, "/staff/letters");
    await checkPage(room);
  } finally {
    await desk.close();
    await endOwner(db, session);
    await db.letter.deleteMany({ where: { email } });
    await account.finish();
  }
});

test("copied work leads to its notice, which says what it needs by keys alone", async ({ page }) => {
  await openApp(page, "/copyright");
  await pageHasSettled(page);
  expect(await layoutProblems(page)).toEqual([]);
  await body(page).getByRole("link", { name: w.copyright.tell }).click();
  await expect(page).toHaveURL("/contact/copying");
  await pageHasSettled(page);
  await field(page, w.fields.work).fill("My game Moss Garden");
  await body(page).getByRole("button", { name: w.send, exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(field(page, w.fields.where)).toBeFocused();
  await expect(field(page, w.fields.work)).toHaveValue("My game Moss Garden");
  await expect(form(page)).toHaveAttribute("data-state", "rest");
  expect(await layoutProblems(page)).toEqual([]);
});

test("the contact and copied work pages give the address to email", async ({ page }) => {
  for (const path of ["/contact", "/copyright"]) {
    await openApp(page, path);
    await expect(page.getByRole("link", { name: "hello@ruken.io" })).toHaveAttribute("href", "mailto:hello@ruken.io");
  }
});

test("every way to write fits, and so does the page about using Ruken with a disability", async ({ page }) => {
  for (const path of [
    "/accessibility",
    "/licenses",
    "/contact/put-back",
    "/contact/police",
    "/contact/security",
    "/contact/other",
  ]) {
    await openApp(page, path);
    await pageHasSettled(page);
    expect(await layoutProblems(page), path).toEqual([]);
  }
  expect((await page.request.get("/contact/nothing")).status()).toBe(404);
  const file = await page.request.get("/.well-known/security.txt");
  expect(file.headers()["content-type"]).toContain("text/plain");
  expect(await file.text()).toContain("/contact/security");
});

test("the lists of other people's code open from the Licenses page", async ({ page, request }) => {
  await openApp(page, "/licenses");
  const links = page.locator('main a[href$=".txt"]');
  await expect(links).toHaveCount(3);
  // The site's names what PostHog had built in, too.
  for (const [nth, one] of [/^fflate \d/m, /^tauri \d/m, /^@capacitor\/android \d/m].entries()) {
    const answer = await request.get((await links.nth(nth).getAttribute("href"))!);
    expect(answer.status()).toBe(200);
    expect(answer.headers()["content-type"]).toContain("text/plain");
    expect(await answer.text()).toMatch(one);
  }
});
