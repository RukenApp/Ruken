// The private beta, on the copy of the app that is invite only (playwright.config.ts): a link lets someone straight in, and whoever joins
// without one waits until the Owner lets them in. What each refusal says is in tests/features/accounts/invites.pg.ts.
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { createHmac, randomBytes } from "node:crypto";
import { rolesOf } from "../../src/features/staff/jobs.ts";
import { words } from "../../src/lib/words/en.ts";
import { words as emailWords } from "../../src/lib/words/email/en.ts";
import { words as invites } from "../../src/lib/words/invites/en.ts";
import { words as settingsWords } from "../../src/lib/words/settings/en.ts";
import { words as staffWords } from "../../src/lib/words/staff/en.ts";
import { phoneOf, secret, somewhereElse } from "../support/accounts.ts";
import { BOOKS_ORIGIN } from "../support/books-app.ts";
import { withOwnBooks } from "../support/own-books.ts";
import { openApp } from "../support/phone.ts";
import { pageHasSettled, waitForState } from "../support/wait.ts";
import { checkPage } from "./inbox/check-page.ts";

test.use({ baseURL: BOOKS_ORIGIN });

const w = words.gettingIn,
  o = staffWords.owner;
const card = (page: Page) => page.getByRole("dialog"),
  button = (page: Page, name: string) => card(page).getByRole("button", { name, exact: true });
const field = (page: Page, name: string) => card(page).getByLabel(name).and(page.locator("input"));
const sheet = (page: Page, name: string, state = "blank") =>
  waitForState(page.locator(`[data-sheet="${name}"]`), state);
async function pick(page: Page, label: string | RegExp, choice: string) {
  await card(page).getByRole("button", { name: label, exact: true }).click();
  await page.getByRole("searchbox").fill(choice);
  await page.locator(".choice").filter({ hasText: choice }).first().click();
}
async function checkCard(page: Page) {
  await pageHasSettled(page, "dialog[open]");
  await checkPage(page);
}
/** A visitor in a browser of their own. */
async function visitor(page: Page, info: TestInfo) {
  const context = await page
      .context()
      .browser()!
      .newContext({ ...info.project.use, baseURL: BOOKS_ORIGIN }),
    guest = await context.newPage();
  await somewhereElse(guest);
  return { guest, leave: () => context.close() };
}
/** The code that went to their number or address. */
async function codeFor(page: Page, to: string) {
  const read = async () =>
    (await (await page.request.get("/api/test-sink/texts", { params: { number: to } })).json())?.code as string;
  await expect.poll(read).toMatch(/^\d{6}$/);
  return read();
}
/** Fills in the rest of the card, and the two after it, up to the last press. */
async function join(page: Page, to: string, name: string) {
  const byEmail = to.includes("@"),
    by = byEmail ? emailWords.gettingIn.text : w.text;
  await field(page, w.pickPassword).fill("eight123");
  await pick(page, words.field.month, "March");
  await pick(page, words.field.day, "14");
  await pick(page, words.field.year, "1990");
  await button(page, by).click();
  await sheet(page, "code", "waiting");
  await card(page)
    .getByLabel(byEmail ? emailWords.code.label : words.code.label, { exact: true })
    .fill(await codeFor(page, to));
  await sheet(page, "name");
  await field(page, w.display).fill(name);
  await card(page).getByLabel(w.address).fill(name.toLowerCase());
  await button(page, w.next).click();
  await sheet(page, "about");
  // The card starts with the place the test computer is really in, and a shared one can be in Quebec.
  await pick(page, /^Country, /, "United States");
  await pick(page, /^State/, "Texas");
}

test("the Owner's link lets someone in, and someone without one waits until the Owner lets them in", async ({
  page,
}, info) => {
  test.slow();
  await withOwnBooks(page, info, async ({ db, noor }) => {
    await db.staffMember.updateMany({ where: { userId: noor.id }, data: { job: "owner" } });
    await db.staffAssignment.createMany({
      data: rolesOf("owner").map(role => ({ userId: noor.id, role })),
      skipDuplicates: true,
    });
    await db.invite.deleteMany();
    const room = page.locator('[data-staff-room="owner"]'),
      email = `dana${phoneOf(info, "830").slice(1)}@example.com`,
      phone = phoneOf(info, "831");

    await openApp(page, "/staff/owner");
    await waitForState(room, "ready");
    await expect(room).toContainText(o.waiting.none);
    await room.getByRole("button", { name: o.invites.make }).click();
    await card(page)
      .getByRole("radio", { name: o.invites.people(5), exact: true })
      .click();
    await checkCard(page);
    await button(page, o.invites.go).click();
    await expect(card(page)).toContainText(o.invites.ready);
    const { token } = await db.invite.findFirstOrThrow();
    await expect(card(page)).toContainText("/i/" + token);
    await checkCard(page);
    await button(page, o.invites.done).click();

    // Someone with the link is in at once.
    const dana = await visitor(page, info),
      river = await visitor(page, info);
    try {
      await openApp(dana.guest, "/i/" + token);
      await expect(card(dana.guest).getByRole("heading")).toHaveText(invites.signUp.invited);
      await checkCard(dana.guest);
      await field(dana.guest, words.field.email).fill(email);
      await join(dana.guest, email, "Dana");
      await button(dana.guest, w.done).click();
      await expect(dana.guest).toHaveURL(/\/feed$/);
      expect(await db.user.findUniqueOrThrow({ where: { email } })).toMatchObject({ name: "Dana", waitingSince: null });
      expect(await db.invite.findUniqueOrThrow({ where: { token } })).toMatchObject({ used: 1 });

      // Someone without it says so with their phone number, and lands on the wait list.
      await openApp(river.guest, "/sign-up");
      await expect(card(river.guest).getByRole("heading")).toHaveText(invites.join);
      await expect(card(river.guest)).toContainText(invites.waiting.email);
      await card(river.guest)
        .getByRole("group", { name: emailWords.way })
        .getByRole("button", { name: emailWords.ways.phone })
        .click();
      await checkCard(river.guest);
      await card(river.guest).getByLabel(words.field.phone, { exact: true }).fill(phone);
      await join(river.guest, phone, "River");
      await button(river.guest, w.done).click();
      await expect(river.guest).toHaveURL(/\/waiting$/);
      const waiting = river.guest.locator("[data-waiting]");
      await expect(waiting).toContainText(invites.waiting.thanks("River"));
      await expect(waiting).toContainText(invites.waiting.phone);
      await pageHasSettled(river.guest);
      await checkPage(river.guest);
      // They look around as a visitor does, and the ways in lead back here.
      await openApp(river.guest, "/feed");
      await expect(river.guest).toHaveURL(/\/feed$/);
      for (const path of ["/sign-in", "/settings"]) {
        await openApp(river.guest, path);
        await expect(river.guest, path).toHaveURL(/\/waiting$/);
      }

      await openApp(page, "/staff/owner");
      await waitForState(room, "ready");
      await expect(room.locator("[data-invite]")).toContainText(o.invites.joined(1));
      await expect(room.locator("[data-waiting]")).toHaveCount(1);
      await pageHasSettled(page);
      await checkPage(page);
      await room.getByRole("button", { name: o.waiting.go("River") }).click();
      await expect(page.locator(".toast")).toContainText(o.waiting.done);
      await expect(room.locator("[data-waiting]")).toHaveCount(0);

      await openApp(river.guest, "/waiting");
      await expect(river.guest).toHaveURL(/\/feed$/);
      await openApp(river.guest, "/settings");
      await expect(river.guest).toHaveURL(/\/settings$/);
    } finally {
      await Promise.all([dana.leave(), river.leave()]);
    }
  });
});

/** Noor runs Ruken, with nobody asked yet. */
async function owns({ db, noor }: Parameters<Parameters<typeof withOwnBooks>[2]>[0]) {
  await db.staffMember.updateMany({ where: { userId: noor.id }, data: { job: "owner" } });
  await db.staffAssignment.createMany({
    data: rolesOf("owner").map(role => ({ userId: noor.id, role })),
    skipDuplicates: true,
  });
  await db.invite.deleteMany();
}

test("a link the Owner turned off lets nobody else in", async ({ page }, info) => {
  await withOwnBooks(page, info, async crew => {
    const { db } = crew,
      token = randomBytes(16).toString("base64url");
    await owns(crew);
    await db.invite.create({ data: { token, places: 5, madeAt: new Date() } });
    const { guest, leave } = await visitor(page, info);
    try {
      await openApp(guest, "/i/" + token);
      await expect(card(guest).getByRole("heading")).toHaveText(invites.signUp.invited);

      const room = page.locator('[data-staff-room="owner"]'),
        row = room.locator(`[data-invite="${token}"]`);
      await openApp(page, "/staff/owner");
      await waitForState(room, "ready");
      await row.getByRole("button", { name: o.invites.end }).click();
      await expect(page.locator(".toast")).toContainText(o.invites.ended);
      await expect(row).toContainText(o.invites.off);
      await expect(row.getByRole("button")).toHaveCount(0);

      await openApp(guest, "/i/" + token);
      await expect(card(guest)).toContainText(invites.signUp.old);
    } finally {
      await leave();
    }
  });
});

test("someone on the wait list deletes their account, changes their mind, and still waits", async ({ page }, info) => {
  await withOwnBooks(page, info, async ({ db }) => {
    const { guest, leave } = await visitor(page, info),
      id = "w" + crypto.randomUUID().replaceAll("-", "").slice(0, 23),
      session = crypto.randomUUID(),
      s = settingsWords;
    const status = async () => (await db.user.findUniqueOrThrow({ where: { id } })).status;
    try {
      await db.user.create({
        data: {
          id,
          name: "River",
          email: id + "@test.ruken.invalid",
          adultOn: new Date("2015-01-01"),
          waitingSince: new Date(),
          sessions: { create: { token: session, expiresAt: new Date(Date.now() + 3600_000) } },
        },
      });
      await guest.context().addCookies([
        {
          name: "rk_session",
          url: BOOKS_ORIGIN,
          httpOnly: true,
          value: encodeURIComponent(session + "." + createHmac("sha256", secret).update(session).digest("base64")),
        },
      ]);
      await openApp(guest, "/waiting");
      const ask = guest.locator("[data-waiting]").getByRole("button", { name: s.delete }),
        question = guest.getByRole("dialog", { name: s.question });
      await ask.click();
      await checkCard(guest);
      await question.getByRole("button", { name: s.keep }).click();
      await expect(question).toHaveCount(0);
      expect(await status()).toBe("active");

      await ask.click();
      await question.getByRole("button", { name: s.delete }).click();
      await expect(guest).toHaveURL("/settings");
      await waitForState(guest.locator('[data-settings="settings"]'), "deleting");
      expect(await status()).toBe("pending_deletion");

      await guest.getByRole("button", { name: s.keep }).click();
      await expect(guest).toHaveURL("/waiting");
      expect(await db.user.findUniqueOrThrow({ where: { id } })).toMatchObject({
        status: "active",
        waitingSince: expect.any(Date),
      });
    } finally {
      await leave();
    }
  });
});
