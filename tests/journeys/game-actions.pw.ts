import { expect, test, type Page } from "@playwright/test";
import { hashPassword, makeSignature } from "better-auth/crypto";
import { accountFixture, secret } from "../support/accounts.ts";
import { openApp, presetConsent } from "../support/phone.ts";
import { words } from "../../src/lib/words/en.ts";
import { player } from "../support/playing.ts";
import { waitForState } from "../support/wait.ts";
import type { PrismaClient } from "../support/generated/prisma/client.ts";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const pressed = (page: Page, name: string, on: boolean) =>
  expect(button(page, name)).toHaveAttribute("aria-pressed", String(on));

async function retryFromToast(page: Page, name: "Wishlist" | "Follow") {
  const idle = { Follow: "rest", Wishlist: "wishlist" } as const;
  await waitForState(button(page, name), idle[name]);
  await pressed(page, name, false);
  await expect(button(page, "Try again")).toHaveCount(1);
  await page.locator(".toast").getByRole("button", { name: "Try again" }).click();
}

test("the release-day countdown keeps the actions at their first-paint position", async ({ page }) => {
  await presetConsent(page);
  // The preview game comes out at 17:00 UTC. Compare the styled server page with a hydrated load.
  // The page counts by the server's clock, which is months before that, so the hydrated page waits until the day.
  await page.clock.install();
  const row = page.locator(".heading .actions");
  const top = () =>
    row.evaluate(async el => {
      await document.fonts.ready;
      return el.getBoundingClientRect().top;
    });
  await page.route("**/*.js", route => route.abort());
  await page.goto("/g/test-soon");
  await waitForState(row.locator(".play"), "wishlist");
  await expect(page.locator(".release")).toHaveText("");
  const before = await top();
  await page.unroute("**/*.js");
  await page.reload();
  await expect(page.locator(".release")).toHaveText(/^Comes out June 1/);
  expect(await top()).toBe(before);
  await page.clock.fastForward(Date.parse("2027-06-01T14:46:00Z") - Date.now());
  await expect(page.locator(".release")).toHaveText(/Out today at .+ · in 2 hours 1[45] minutes/);
  expect(await top()).toBe(before);
});

test("a game page shows Comes out with Wishlist, takes it off with Undo, and offers Play when the day arrives", async ({
  page,
}, info) => {
  const member = await player(page);
  const { db } = accountFixture(page, info, "691");
  const publicId = Array.from(
    crypto.getRandomValues(new Uint8Array(10)),
    n => "abcdefghijklmnopqrstuvwxyz234567"[n % 32],
  ).join("");
  const slug = "soon-" + publicId;
  const { id } = await db.game.create({
    data: {
      makerUserId: "seed-maker-pixel",
      slug,
      publicId,
      name: "Moon Jump",
      oneLine: "Jump to the stars.",
      repoFullName: "preview-maker/game",
      ageRating: "age_3",
      playsOn: "phone_and_computer",
    },
  });
  try {
    const pull = await db.gamePull.create({
      data: {
        id: crypto.randomUUID(),
        gameId: id,
        commitSha: "a".repeat(40),
        fileCount: 1,
        totalBytes: 10n,
        connectHosts: [],
        pulledAt: new Date(),
      },
    });
    const day = 86400000;
    await db.game.update({
      where: { id },
      data: { state: "live", livePullId: pull.id, releasedAt: new Date(Date.now() + 2 * day) },
    });
    await page.clock.install();
    await openApp(page, "/g/" + slug);
    await expect(page.getByText(/^Comes out /)).toBeVisible();
    await expect(button(page, "Play")).toHaveCount(0);
    await pressed(page, "Wishlist", false);
    const ids: (string | null)[] = [];
    await page.route("**/api/games/" + slug + "/wishlist", route => {
      ids.push(route.request().headers()["idempotency-key"] ?? null);
      return ids.length === 1 ? route.abort() : route.continue();
    });
    await button(page, "Wishlist").click();
    await waitForState(page.locator(".toast"), "failed");
    await retryFromToast(page, "Wishlist");
    await pressed(page, "On your wishlist", true);
    expect(ids[0]).toBeTruthy();
    expect(ids).toEqual([ids[0], ids[0]]);
    await expect(page.getByText("We'll tell you when Moon Jump comes out")).toBeVisible();
    await button(page, "On your wishlist").click();
    await pressed(page, "Wishlist", false);
    await expect(page.getByText("Taken off your wishlist")).toBeVisible();
    await button(page, "Undo").click();
    await pressed(page, "On your wishlist", true);
    expect(new Set(ids).size).toBe(3);
    await db.game.update({ where: { id }, data: { releasedAt: new Date(Date.now() - 1000) } });
    await page.clock.fastForward(2 * day);
    await expect(button(page, "Play")).toBeVisible();
    await expect(page.getByText("Out now! It was on your wishlist.")).toBeVisible();
    await page.clock.fastForward(7 * day);
    await expect(page.getByText("Out now! It was on your wishlist.")).toHaveCount(0);
  } finally {
    await db.game.update({ where: { id }, data: { state: "thrown_away", livePullId: null } });
    await db.$disconnect();
    await member.cleanup();
  }
});

test("a player follows the maker, turns the game's updates on and off, and reposts from the game page", async ({
  page,
}) => {
  const member = await player(page);
  const bell = "Get updates about Test Orbit Hop";
  try {
    await openApp(page, "/g/test-orbit-hop");
    await pressed(page, "Follow", false);
    await page.route("**/api/makers/*/follow", route => route.abort(), { times: 1 });
    await button(page, "Follow").click();
    await waitForState(page.locator(".toast"), "failed");
    await retryFromToast(page, "Follow");
    await pressed(page, "Following", true);
    await button(page, "Following").click();
    await expect(page.getByText("Stopped following Test Maker Pixel")).toBeVisible();
    await button(page, "Undo").click();
    await pressed(page, "Following", true);
    await waitForState(button(page, bell), "off");
    await button(page, bell).click();
    await waitForState(button(page, bell), "on");
    await expect(page.getByText("Updates about Test Orbit Hop will come to your inbox")).toBeVisible();
    await button(page, bell).click();
    await waitForState(button(page, bell), "off");
    await expect(page.getByText("No more updates about Test Orbit Hop")).toBeVisible();
    await button(page, "Undo").click();
    await waitForState(button(page, bell), "on");
    await button(page, "Repost").click();
    await pressed(page, "Repost", true);
    await openApp(page, "/g/test-orbit-hop");
    for (const name of ["Following", bell, "Repost"]) await pressed(page, name, true);
    await button(page, "Following").click();
    await expect(page.getByText("Stopped following Test Maker Pixel")).toBeVisible();
    await button(page, bell).click();
    await expect(page.getByText("No more updates about Test Orbit Hop")).toBeVisible();
    await openApp(page, "/g/test-orbit-hop");
    await pressed(page, "Follow", false);
    await waitForState(button(page, bell), "off");
    await button(page, "Repost").click();
    await pressed(page, "Repost", false);
    await button(page, "Undo").click();
    await pressed(page, "Repost", true);
    await button(page, "Share").click();
    await expect(page.getByRole("dialog", { name: /Share Test Orbit Hop/ })).toBeVisible();
  } finally {
    await member.cleanup();
  }
});

async function person(db: PrismaClient, page: Page, phone?: string) {
  const id = crypto.randomUUID(),
    token = crypto.randomUUID(),
    handle = "player-" + id.slice(0, 8);
  await db.user.create({
    data: {
      id,
      name: handle,
      email: id + "@test.ruken.invalid",
      adultOn: new Date("2000-01-01"),
      makerPage: { create: { name: handle, handle } },
      ...(phone
        ? {
            phoneNumber: phone,
            phoneNumberVerified: true,
            accounts: { create: { providerId: "credential", accountId: id, password: await hashPassword("eight123") } },
          }
        : { sessions: { create: { token, expiresAt: new Date("2099-01-01") } } }),
    },
  });
  if (phone) return { id, handle };
  const signature = await makeSignature(token, secret);
  await page.context().addCookies([
    {
      name: "rk_session",
      value: encodeURIComponent(token + "." + signature),
      url: "http://localhost:4173",
      httpOnly: true,
    },
  ]);
  return { id, handle };
}

test("a player follows a maker from the maker's page and the two become friends when followed back", async ({
  page,
  browser,
}, info) => {
  const { db, phone } = accountFixture(page, info, "692");
  const other = await browser.newPage({ viewport: page.viewportSize() });
  const maker = await person(db, other);
  const path = "/@" + maker.handle;
  const viewer = await person(db, page, phone);
  try {
    await openApp(other, path);
    await expect(button(other, "Follow")).toHaveCount(0);
    await openApp(page, path);
    await button(page, "Follow").click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.getByLabel(words.field.phone, { exact: true }).fill(phone);
    await page.getByLabel(words.gettingIn.password).and(page.locator("input")).fill("eight123");
    await dialog.getByRole("button", { name: words.gettingIn.signIn, exact: true }).click();
    await pressed(page, "Following", true);
    await openApp(page, path);
    await button(page, "Following").click();
    await expect(page.getByText("Stopped following " + maker.handle)).toBeVisible();
    await button(page, "Undo").click();
    await pressed(page, "Following", true);
    const friends = async () => (await (await page.request.get("/api/friends")).json()).friends;
    expect(await friends()).toEqual([]);
    await openApp(other, "/@" + viewer.handle);
    await button(other, "Follow").click();
    await pressed(other, "Following", true);
    expect(await friends()).toMatchObject([{ handle: maker.handle }]);
  } finally {
    await other.close();
    await db.user.update({ where: { id: viewer.id }, data: { phoneNumber: null, phoneNumberVerified: false } });
    await db.session.deleteMany({ where: { userId: { in: [viewer.id, maker.id] } } });
    await db.$disconnect();
  }
});
