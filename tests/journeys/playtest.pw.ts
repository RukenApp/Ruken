import { expect, test, type Page } from "@playwright/test";
import { hashPassword, makeSignature } from "better-auth/crypto";
import { accountFixture, secret } from "../support/accounts.ts";
import { clipLiesUnder } from "../support/game-page.ts";
import { openApp } from "../support/phone.ts";
import { playing } from "../support/playing.ts";
import { waitForState } from "../support/wait.ts";
import { words } from "../../src/lib/words/en.ts";
import { words as askToPlay } from "../../src/lib/words/asktoplay/en.ts";
import { words as makerWords } from "../../src/lib/words/maker/en.ts";
import type { PrismaClient } from "../support/generated/prisma/client.ts";

const w = askToPlay,
  m = makerWords.playtest;
const maker = "seed-maker-pixel";
const notes = (page: Page, state: string) => waitForState(page.locator("[data-playtest]"), state);
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const dialog = (page: Page, name: string) => page.getByRole("dialog").getByRole("button", { name, exact: true });

async function asUser(db: PrismaClient, page: Page, userId: string) {
  const token = crypto.randomUUID();
  await db.session.create({ data: { userId, token, expiresAt: new Date("2099-01-01") } });
  const signature = await makeSignature(token, secret);
  await page.context().addCookies([
    {
      name: "rk_session",
      value: encodeURIComponent(token + "." + signature),
      url: "http://localhost:4173",
      httpOnly: true,
    },
  ]);
  return token;
}

async function person(db: PrismaClient, phone?: string) {
  const id = crypto.randomUUID(),
    name = "Test " + id.slice(0, 6);
  await db.user.create({
    data: {
      id,
      name,
      email: id + "@test.ruken.invalid",
      adultOn: new Date("2000-01-01"),
      makerPage: { create: { name, handle: "player-" + id.slice(0, 8) } },
      ...(phone
        ? {
            phoneNumber: phone,
            phoneNumberVerified: true,
            accounts: { create: { providerId: "credential", accountId: id, password: await hashPassword("eight123") } },
          }
        : {}),
    },
  });
  return { id, name };
}

/** Each browser changes only its own game, even with all eight projects running together. */
async function soonGame(db: PrismaClient) {
  const publicId = Array.from(
    crypto.getRandomValues(new Uint8Array(10)),
    x => "abcdefghijklmnopqrstuvwxyz234567"[x % 32],
  ).join("");
  const slug = "playtest-" + publicId;
  const { id: gameId } = await db.game.create({
    data: {
      makerUserId: maker,
      slug,
      publicId,
      name: "Test Jump",
      oneLine: "Jump to the stars.",
      playsOn: "phone_and_computer",
      repoFullName: "preview-maker/game",
      ageRating: "age_3",
    },
  });
  const pull = await db.gamePull.create({
    data: {
      id: crypto.randomUUID(),
      gameId,
      commitSha: "a".repeat(40),
      fileCount: 1,
      totalBytes: 10n,
      connectHosts: [],
      pulledAt: new Date(),
    },
  });
  await db.game.update({
    where: { id: gameId },
    data: { state: "live", livePullId: pull.id, releasedAt: new Date("2099-01-01") },
  });
  return { gameId, slug };
}

async function retire(db: PrismaClient, gameId: string) {
  await db.playtester.deleteMany({ where: { gameId } });
  await db.playtestLink.deleteMany({ where: { gameId } });
  await db.playtestOldLink.deleteMany({ where: { gameId } });
  // GamePull is append-only. Retire this private fixture in the disposable journey database.
  await db.game.update({
    where: { id: gameId },
    data: { state: "thrown_away", livePullId: null, playtestAsking: false },
  });
}

test("a player asks to playtest, the maker lets them play, and they play free as a playtester", async ({
  page,
  browser,
}, info) => {
  const { db, phone } = accountFixture(page, info, "621");
  const studio = await browser.newPage({ viewport: page.viewportSize() });
  const user = await person(db, phone);
  const token = await asUser(db, studio, maker);
  try {
    await openApp(page, "/g/test-soon");
    await notes(page, "can-ask");
    await expect(page.getByRole("img", { name: words.playtest.badge, exact: true })).toBeVisible();
    await button(page, w.ask).click();
    await dialog(page, words.common.signIn).click();
    await page.getByLabel(words.field.phone, { exact: true }).fill(phone);
    await page.getByLabel(words.gettingIn.password).and(page.locator("input")).fill("eight123");
    await dialog(page, words.gettingIn.signIn).click();
    await notes(page, "asked");
    await button(page, w.stop).click();
    await page.route("**/api/playtest/*", route => route.abort(), { times: 1 });
    await dialog(page, w.stop).click();
    await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
    await dialog(page, w.keep).click();
    await expect(page.locator("[data-playtest]").getByRole("alert")).toHaveCount(0);
    await button(page, w.stop).click();
    await dialog(page, w.stop).click();
    await notes(page, "can-ask");
    await button(page, w.ask).click();
    await notes(page, "asked");
    await openApp(studio, "/make/test-soon/playtesters");
    await button(studio, m.yes(user.name)).click();
    await expect(studio.getByText(m.let(user.name))).toBeVisible();
    await openApp(page, "/g/test-soon");
    await notes(page, "picked");
    await button(page, words.play.startPlaytesting).click();
    await playing(page);
    expect(await db.playSession.findFirst({ where: { userId: user.id, gameId: "seed-game-soon" } })).toMatchObject({
      basis: "playtest",
    });
    expect(await db.premiumMembership.count({ where: { userId: user.id } })).toBe(0);
  } finally {
    await studio.close();
    await db.session.deleteMany({ where: { OR: [{ token }, { userId: user.id }] } });
    await db.playtester.deleteMany({ where: { userId: user.id } });
    await db.user.update({ where: { id: user.id }, data: { phoneNumber: null, phoneNumberVerified: false } });
    await db.$disconnect();
  }
});

test("asked signed out, and closed to asks by the time they are signed in, a playtest is never asked for later by itself", async ({
  page,
}, info) => {
  const { db, phone } = accountFixture(page, info, "624");
  const user = await person(db, phone);
  const { gameId, slug } = await soonGame(db);
  const asks = (playtestAsking: boolean) => db.game.update({ where: { id: gameId }, data: { playtestAsking } });
  try {
    await asks(true);
    await openApp(page, "/g/" + slug);
    await button(page, w.ask).click();
    await dialog(page, words.common.signIn).click();
    await page.getByLabel(words.field.phone, { exact: true }).fill(phone);
    await page.getByLabel(words.gettingIn.password).and(page.locator("input")).fill("eight123");
    await asks(false);
    await dialog(page, words.gettingIn.signIn).click();
    await expect(page).toHaveURL("/g/" + slug);
    await waitForState(page.locator("[data-game-page]"), "ready");
    await expect(page.locator("[data-playtest]")).toHaveCount(0);
    await asks(true);
    // To another game and back, with no reload, which would forget the press anyway.
    await page.getByRole("button", { name: "Test Orbit Hop" }).click();
    await expect(page).toHaveURL("/g/test-orbit-hop");
    await waitForState(page.locator("[data-game-page]"), "ready");
    // Its clip lies under its page, at the same address, so the second Back leaves it.
    await clipLiesUnder(page);
    await page.goBack();
    await waitForState(page.locator("[data-current=true] .clip"), "playing");
    await page.goBack();
    await expect(page).toHaveURL("/g/" + slug);
    await notes(page, "can-ask");
    await expect(button(page, w.ask)).toBeEnabled();
    expect(await db.playtester.count({ where: { gameId } })).toBe(0);
  } finally {
    await retire(db, gameId);
    await db.session.deleteMany({ where: { userId: user.id } });
    await db.user.update({ where: { id: user.id }, data: { phoneNumber: null, phoneNumberVerified: false } });
    await db.$disconnect();
  }
});

test("the invite link makes a playtester, a new link ends the old one, and No, Stop, and Leave each show the right page", async ({
  page,
  browser,
}, info) => {
  const { db } = accountFixture(page, info, "618");
  const studio = await browser.newPage({ viewport: page.viewportSize() });
  const user = await person(db),
    other = await person(db);
  const token = await asUser(db, studio, maker);
  const { gameId, slug } = await soonGame(db);
  const room = "/make/" + slug + "/playtesters";
  try {
    await db.makerPage.update({ where: { userId: other.id }, data: { listed: true } });
    await db.makerFollow.createMany({
      data: [
        { followerId: maker, makerId: other.id, followedAt: new Date() },
        { followerId: other.id, makerId: maker, followedAt: new Date() },
      ],
    });
    await studio.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: async (text: string) => {
            document.body.dataset.copied = text;
          },
        },
      });
    });
    await openApp(studio, room);
    expect((await studio.request.get("/api" + room)).status()).toBe(200);
    await waitForState(studio.locator("[data-playtesters]"), "empty");
    await studio.route("**/api/make/*/playtesters", route => route.abort(), { times: 1 });
    await studio.getByRole("switch").click();
    await waitForState(studio.locator("[data-playtesters]"), "failed");
    await expect(studio.getByRole("switch")).not.toBeChecked();
    await studio.getByRole("switch").click();
    await expect(studio.getByText(m.on("Test Jump"))).toBeVisible();
    await button(studio, m.invite).click();
    const address = studio.getByRole("dialog").locator("code");
    const path = async () => new URL("https://" + (await address.innerText())).pathname;
    const old = await path();
    await dialog(studio, m.copy).click();
    await expect(studio.locator("body")).toHaveAttribute("data-copied", new URL(old, studio.url()).href);
    await button(studio, m.rotate).click();
    await expect(studio.getByText(m.made)).toBeVisible();
    const current = await path();
    expect(current).not.toBe(old);
    await dialog(studio, words.common.done).click();
    await openApp(page, current);
    await expect(page).toHaveURL("/sign-in?next=" + current);
    await asUser(db, page, user.id);
    await openApp(page, old);
    await notes(page, "can-ask");
    // Navigating away from a slow ask must leave the destination alone.
    const stalled = Promise.withResolvers<void>();
    await page.route(
      "**/api/playtest/*",
      async route => {
        await stalled.promise;
        await route.abort();
      },
      { times: 1 },
    );
    await button(page, w.ask).click();
    await notes(page, "asking");
    try {
      await openApp(page, current);
    } finally {
      stalled.resolve();
    }
    await notes(page, "picked");
    await button(page, w.leave).click();
    await dialog(page, w.leave).click();
    await notes(page, "left");
    await button(page, w.ask).click();
    await notes(page, "asked");
    // The game's room says someone waits, before the maker opens the list.
    await openApp(studio, "/make/" + slug);
    await studio
      .getByRole("link", { name: makerWords.rooms.testers })
      .filter({ hasText: makerWords.rooms.askers("1", 1) })
      .click();
    await expect(studio).toHaveURL(room);
    await expect(studio.getByText(m.noHint)).toBeVisible();
    await button(studio, m.no).click();
    await expect(studio.getByText(m.declined(user.name))).toBeVisible();
    // A slip is taken back, and the player never sees it.
    await button(studio, words.common.undo).click();
    await expect(studio.getByText(m.wants(user.name))).toBeVisible();
    await openApp(page, "/g/" + slug);
    await notes(page, "asked");
    await button(studio, m.no).click();
    await expect(studio.getByText(m.declined(user.name))).toBeVisible();
    await openApp(studio, "/make/" + slug);
    await expect(studio.getByText(makerWords.rooms.invite)).toBeVisible();
    await openApp(page, current);
    await notes(page, "declined");
    await expect(page.getByText(w.declined)).toBeVisible();
    await asUser(db, page, other.id);
    await openApp(page, current);
    await notes(page, "picked");
    await openApp(studio, room);
    await button(studio, m.stop).click();
    await dialog(studio, m.stop).click();
    await expect(studio.getByText(m.stopped(other.name))).toBeVisible();
    await button(studio, words.common.undo).click();
    await expect(button(studio, m.stop)).toBeVisible();
    await openApp(page, "/g/" + slug);
    await notes(page, "picked");
    await button(studio, m.stop).click();
    await dialog(studio, m.stop).click();
    await expect(studio.getByText(m.stopped(other.name))).toBeVisible();
    await button(studio, m.invite).click();
    const friend = studio.getByRole("dialog").locator(".person").filter({ hasText: other.name });
    await expect(friend.getByRole("button", { name: m.inviteFriend, exact: true })).toBeVisible();
    await openApp(page, current);
    await waitForState(page.locator("[data-game-page]"), "ready");
    await expect(page.locator("[data-playtest]")).toHaveCount(0);
    await expect(button(page, w.ask)).toHaveCount(0);
  } finally {
    await studio.close();
    await db.session.deleteMany({ where: { OR: [{ token }, { userId: { in: [user.id, other.id] } }] } });
    await db.makerFollow.deleteMany({ where: { OR: [{ makerId: other.id }, { followerId: other.id }] } });
    await retire(db, gameId);
    await db.$disconnect();
  }
});

test("a maker sees fifty who ask at a time, and answers one from further down", async ({ page }, info) => {
  const { db } = accountFixture(page, info, "619");
  const { gameId, slug } = await soonGame(db);
  const token = await asUser(db, page, maker);
  const ids = Array.from({ length: 52 }, () => crypto.randomUUID());
  try {
    await db.user.createMany({
      data: ids.map(id => ({ id, name: "Test", email: id + "@test.ruken.invalid", adultOn: new Date("2000-01-01") })),
    });
    await db.makerPage.create({ data: { userId: ids[0]!, name: "Test Last", handle: "last-" + ids[0]!.slice(0, 8) } });
    await db.playtester.createMany({
      data: ids.map((userId, n) => ({ gameId, userId, state: "asked", via: "ask", askedAt: new Date(Date.now() + n) })),
    });
    await openApp(page, "/make/" + slug + "/playtesters");
    await expect(button(page, m.no)).toHaveCount(50);
    const more = button(page, words.list.more);
    await page.route("**/playtesters?show=*", route => route.abort(), { times: 1 });
    await more.click();
    await expect(page.getByText(words.list.didntLoad)).toBeVisible();
    await expect(button(page, m.no)).toHaveCount(50);
    await button(page, words.common.tryAgain).click();
    await expect(button(page, m.no)).toHaveCount(52);
    await expect(more).toHaveCount(0);
    // The first of the new ones has the focus, and an answer leaves the maker where they were.
    await expect(page.locator('[data-list="waiting"] .person').nth(50).getByRole("button").first()).toBeFocused();
    const at = () => page.evaluate(() => Math.round(scrollY));
    await button(page, m.yes("Test Last")).click();
    await expect(page.getByText(m.let("Test Last"))).toBeVisible();
    await expect(button(page, m.no)).toHaveCount(51);
    expect(await at()).toBeGreaterThan(1000);
    await expect(page.locator('[data-list="waiting"] .person').last().getByRole("button").first()).toBeFocused();
    // Nothing else on the page takes a No back, so an Undo that didn't get there can be tried again.
    await button(page, m.no).last().click();
    await expect(button(page, m.no)).toHaveCount(50);
    await page.route("**/playtesters?show=*", route => route.abort(), { times: 1 });
    await button(page, words.common.undo).click();
    await expect(page.locator(".toast[data-state=failed]")).toBeVisible();
    await button(page, words.common.tryAgain).click();
    await expect(button(page, m.no)).toHaveCount(51);
    await expect(page.locator(".toast[data-state=failed]")).toHaveCount(0);
  } finally {
    await retire(db, gameId);
    await db.session.deleteMany({ where: { token } });
    await db.makerPage.deleteMany({ where: { userId: { in: ids } } });
    await db.user.deleteMany({ where: { id: { in: ids } } });
    await db.$disconnect();
  }
});
