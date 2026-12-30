import { expect, test, type APIRequestContext, type Page, type TestInfo } from "@playwright/test";
import { handOn, type Hand } from "../support/hands.ts";
import { plugInPad } from "../support/pad.ts";
import { keepTexted, settingsFixture } from "../support/settings.ts";
import { openApp } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";
import { checkAxe } from "./inbox/check-page.ts";
import { twilioSignature } from "../../src/features/texts/twilio.ts";
import { words } from "../../src/lib/words/texts/en.ts";

type Account = Awaited<ReturnType<typeof settingsFixture>>;

/** These hold on to their person, so they go first. */
async function finish({ db, id, finish }: Account) {
  await db.textChoice.deleteMany({ where: { userId: id } });
  await db.textStop.deleteMany({ where: { userId: id } });
  await db.commandReceipt.deleteMany({ where: { userId: id } });
  await finish();
}

const choices = ({ db, id }: Account) =>
  db.textChoice.findMany({
    where: { userId: id },
    orderBy: { id: "asc" },
    select: { kind: true, yes: true, by: true },
  });

/** A place where it is this hour now. The sign of these zones is the other way round: Etc/GMT-5 is five hours ahead. */
function zoneAt(hour: number) {
  const ahead = ((hour - new Date().getUTCHours() + 36) % 24) - 12;
  return "Etc/GMT" + (ahead > 0 ? "-" : "+") + Math.abs(ahead);
}

/** A text to our news number, as Twilio sends it: a signed form with no origin. */
async function textUs(
  request: APIRequestContext,
  baseURL: string,
  from: string,
  body: string,
  token = "ruken-synthetic-preview-texts-only",
) {
  const url = baseURL + "/webhooks/twilio";
  const form = { From: from, Body: body, MessagingServiceSid: "preview-news" };
  return (
    await request.post(url, {
      form,
      headers: { "x-twilio-signature": twilioSignature(token, url, new URLSearchParams(form)) },
    })
  ).status();
}

test("Settings turns a text on and off, and a texted STOP turns them all off until START", async ({
  page,
  request,
}, info) => {
  const account = await settingsFixture(page, info, "771");
  const baseURL = info.project.use.baseURL!;
  const kind = (name: keyof typeof words.kinds) => page.getByRole("switch", { name: words.kinds[name].title });
  const card = page.locator("[data-texts]");
  try {
    await openApp(page, "/settings");
    const row = page.locator("button.row").filter({ hasText: words.title });
    await expect(row).toContainText(words.count(0));
    await row.click();
    await expect(page).toHaveURL("/settings/texts");
    await waitForState(card, "rest");
    for (const name of Object.keys(words.kinds) as (keyof typeof words.kinds)[])
      await expect(kind(name)).not.toBeChecked();
    await checkAxe(page);

    await kind("wishlist").click();
    await expect.poll(() => choices(account)).toEqual([{ kind: "wishlist", yes: true, by: "settings" }]);
    await kind("extra").click();
    await expect.poll(async () => (await choices(account)).length).toBe(2);
    await waitForState(card, "rest");
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await expect(row).toContainText(words.count(2));

    expect(await textUs(request, baseURL, account.phone, "STOP", "someone-else")).toBe(403);
    expect(await choices(account)).toHaveLength(2);
    expect(await textUs(request, baseURL, account.phone, "Stop")).toBe(200);
    await openApp(page, "/settings/texts");
    await expect(page.getByText(words.stopped.title)).toBeVisible();
    await expect(kind("wishlist")).not.toBeChecked();
    await expect(kind("extra")).not.toBeChecked();
    await checkAxe(page);

    expect(await textUs(request, baseURL, account.phone, "START")).toBe(200);
    await page.reload();
    await waitForState(card, "rest");
    await expect(page.getByText(words.stopped.title)).toHaveCount(0);
    await expect(kind("wishlist")).not.toBeChecked();
  } finally {
    await finish(account);
  }
});

test("a text choice that doesn't save goes back, says so, and saves on the next press", async ({ page }, info) => {
  const account = await settingsFixture(page, info, "772");
  const card = page.locator("[data-texts]");
  const playtest = page.getByRole("switch", { name: words.kinds.playtest.title });
  try {
    await openApp(page, "/settings/texts");
    await page.route("**/api/texts", route => route.abort());
    await playtest.click();
    await waitForState(card, "failed");
    await expect(page.getByText(words.failed)).toBeVisible();
    await expect(playtest).not.toBeChecked();
    expect(await choices(account)).toEqual([]);
    await page.unroute("**/api/texts");
    await playtest.click();
    await waitForState(card, "rest");
    await expect(playtest).toBeChecked();
    expect(await choices(account)).toEqual([{ kind: "playtest", yes: true, by: "settings" }]);
  } finally {
    await finish(account);
  }
});

test("someone who asked for it is texted once when they get into a playtest, and not at night or after a no", async ({
  page,
  request,
}, info) => {
  const account = await settingsFixture(page, info, "855"),
    { db, id: userId, text } = account,
    longAgo = new Date(Date.now() - 3600_000);
  const playtest = page.getByRole("switch", { name: words.kinds.playtest.title });
  const run = async () =>
    expect(
      (
        await request.post("/jobs/texts", {
          headers: { authorization: "Bearer local-journeys-only", "content-type": "application/json" },
        })
      ).status(),
    ).toBe(200);
  const sent = () => db.textSent.count({ where: { userId } });
  // What Settings keeps for a yes, from somebody who lives where it is this hour now.
  const yesFrom = (hour: number) =>
    db.textChoice.create({
      data: {
        userId,
        kind: "playtest",
        yes: true,
        by: "settings",
        at: longAgo,
        words: words.title,
        zone: zoneAt(hour),
      },
    });
  const letIn = () =>
    db.playtester.create({
      data: { gameId: "seed-game-soon", userId, state: "in", via: "invite", decidedAt: new Date() },
    });
  try {
    await yesFrom(2);
    await letIn();
    await run();
    expect(await sent()).toBe(0);

    // Another journey's run may text them as soon as they may be, so they get in again only after their no.
    await db.playtester.deleteMany({ where: { userId } });
    await yesFrom(13);
    await openApp(page, "/settings/texts");
    await waitForState(page.locator("[data-texts]"), "rest");
    await playtest.click();
    await expect.poll(async () => (await choices(account)).at(-1)?.yes).toBe(false);
    await letIn();
    await run();
    expect(await sent()).toBe(0);

    await yesFrom(13);
    await run();
    expect(await sent()).toBe(1);
    await expect
      .poll(async () => (await text())?.body)
      .toMatch(/^Ruken: You're in the Test Solar Hop playtest\. \S+\/g\/test-soon Reply STOP to stop\.$/);
    await run();
    expect(await sent()).toBe(1);
  } finally {
    await db.playtester.deleteMany({ where: { userId } });
    await keepTexted(account);
  }
});

async function aloneWith(hand: Hand, page: Page, info: TestInfo) {
  const account = await settingsFixture(page, info, hand === "keys" ? "773" : "774");
  const wishlist = page.getByRole("switch", { name: words.kinds.wishlist.title });
  try {
    if (hand === "pad") await plugInPad(page);
    await openApp(page, "/settings/texts");
    await waitForState(page.locator("[data-texts]"), "rest");
    await handOn(page, hand).press(wishlist);
    await expect(wishlist).toBeChecked();
    await expect.poll(() => choices(account)).toEqual([{ kind: "wishlist", yes: true, by: "settings" }]);
  } finally {
    await finish(account);
  }
}
test("keys alone can turn on a text", ({ page }, info) => aloneWith("keys", page, info));
test("a gamepad alone can turn on a text", ({ page }, info) => aloneWith("pad", page, info));

test("a child isn't offered texts, and can't turn one on", async ({ page }, info) => {
  const account = await settingsFixture(page, info, "775");
  try {
    await account.db.user.update({
      where: { id: account.id },
      data: { adultOn: new Date(Date.now() + 3 * 365 * 86400000) },
    });
    await openApp(page, "/settings");
    await expect(page.locator("button.row").first()).toBeVisible();
    await expect(page.locator("button.row").filter({ hasText: words.title })).toHaveCount(0);
    expect(
      (
        await page.request.put("/api/texts", {
          data: { kind: "extra", on: true, zone: "America/Chicago" },
          headers: { origin: info.project.use.baseURL!, "idempotency-key": crypto.randomUUID() },
        })
      ).status(),
    ).toBe(403);
    expect(await choices(account)).toEqual([]);
  } finally {
    await finish(account);
  }
});

test("someone with only an email is offered no texts, and an old link leads back to Settings", async ({
  page,
}, info) => {
  const account = await settingsFixture(page, info, "791");
  const row = page.locator("button.row").filter({ hasText: words.title });
  try {
    await openApp(page, "/settings");
    await expect(row).toBeVisible();
    await account.db.user.update({
      where: { id: account.id },
      data: {
        phoneNumber: null,
        phoneNumberVerified: false,
        email: `texts${account.phone.slice(1)}@example.com`,
        emailVerified: true,
      },
    });
    await openApp(page, "/settings/texts");
    await expect(page).toHaveURL("/settings");
    await expect(page.locator("button.row").first()).toBeVisible();
    await expect(row).toHaveCount(0);
  } finally {
    await finish(account);
  }
});
