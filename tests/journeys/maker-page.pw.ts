import { expect, test } from "@playwright/test";
import { accountFixture } from "../support/accounts.ts";
import { layoutProblems } from "../support/layout.ts";
import { PAD, plugInPad, pressPad } from "../support/pad.ts";
import { openApp, pageRoot, tabKey } from "../support/phone.ts";
import { player } from "../support/playing.ts";
import { waitForState } from "../support/wait.ts";

const report = "/api/pages/test-pixel/report";
const origin = "http://localhost:4173";

test("a maker page shows the photo, game tiles, links, and social icons in its theme and counts a link tap", async ({
  page,
}, info) => {
  await plugInPad(page);
  await openApp(page, "/@test-pixel");
  const screen = page.locator("[data-maker-page]");
  await waitForState(screen, "ready");
  // Wada 2 on the seeded page. The live seed-game-soon has a future release date.
  await expect(screen.locator(".page")).toHaveCSS("background-color", "rgb(249, 157, 27)");
  await expect(screen.locator('a[href="/g/test-soon"]')).toHaveCount(0);
  await expect(screen.getByRole("img", { name: "Test Maker Pixel" })).toHaveJSProperty("complete", true);
  await expect(screen.getByText("Small games for short breaks.")).toBeVisible();
  await expect(screen.getByRole("link", { name: "Test Orbit Hop", exact: true })).toHaveAttribute(
    "href",
    "/g/test-orbit-hop",
  );
  await expect(screen.getByRole("link", { name: "Test Night" })).toHaveCount(0);
  await expect(screen.getByRole("link", { name: "My website" })).toHaveAttribute("href", "/out/seed-link-link");
  await expect(screen.getByRole("navigation", { name: "Elsewhere" }).locator("svg path")).toHaveCount(1);
  expect(await layoutProblems(page)).toEqual([]);
  // Back, Search where the rail doesn't have it, Share, then More.
  for (const name of [
    "Back",
    ...((await screen.locator("main").getByRole("button", { name: "Search" }).isVisible()) ? ["Search"] : []),
    "Share this page",
    "More",
  ]) {
    await page.keyboard.press(tabKey(page));
    await expect(screen.locator("main").getByRole("button", { name, exact: true })).toBeFocused();
  }
  const more = screen.getByRole("button", { name: "More" });
  await expect(more).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Sign in first" })).toBeVisible();
  await pressPad(page, PAD.b);
  await expect(more).toBeFocused();
  for (const method of ["GET", "POST", "DELETE"])
    expect((await page.request.fetch(report, { method, headers: { origin } })).status()).toBe(401);

  const { db } = accountFixture(page, info, "674");
  const handle = "maker-" + crypto.randomUUID().slice(0, 8);
  const photoKey = "photos/" + crypto.randomUUID().replaceAll("-", "").slice(0, 16) + ".jpg";
  const maker = await db.user.create({
    data: {
      name: "Fern",
      email: handle + "@example.test",
      adultOn: new Date("2000-01-01"),
      makerPage: {
        create: {
          name: "Fern",
          handle,
          photoKey,
          themeId: 2,
          oneLine: "A tiny studio",
          links: {
            create: [
              { title: "Star Quest", url: "https://store.steampowered.com/app/1", position: 0, kind: "game_elsewhere" },
              { title: "Studio", url: "https://github.com/example", position: 1, kind: "social" },
            ],
          },
        },
      },
    },
  });
  try {
    await page.route("**/media/" + photoKey, route =>
      route.fulfill({ path: "src/stories/clips/ladder/maker-photo.jpg" }),
    );
    await openApp(page, "/@" + handle);
    await expect(screen.locator(".page")).toHaveCSS("background-color", "rgb(249, 157, 27)");
    await expect(screen.getByRole("img", { name: "Fern" })).toBeVisible();
    const link = screen.getByRole("link", { name: "Star Quest A game on Steam" });
    const href = (await link.getAttribute("href"))!;
    const id = href.split("/").at(-1)!;
    const response = await page.request.get(href + "?url=https://example.org", { maxRedirects: 0 });
    expect(response.status()).toBe(303);
    expect(response.headers().location).toBe("https://store.steampowered.com/app/1");
    expect((await db.pageLink.findUniqueOrThrow({ where: { id } })).taps).toBe(1);
    await db.user.update({ where: { id: maker.id }, data: { adultOn: new Date("2099-01-01") } });
    await openApp(page, "/@" + handle);
    await expect(screen.getByRole("heading", { name: "Fern" })).toBeVisible();
    await expect(screen.locator("main img, main nav")).toHaveCount(0);
    await expect(screen).not.toContainText("A tiny studio");
    expect((await page.request.get(href, { maxRedirects: 0 })).status()).toBe(404);
    await db.makerPage.update({ where: { handle }, data: { listed: false } });
    for (const path of ["/@" + handle, "/@missing-" + handle]) {
      expect((await page.goto(path))?.status()).toBe(404);
      await waitForState(pageRoot(page), "ready");
      await waitForState(screen, "gone");
      await expect(screen.getByText("This page isn't here")).toBeVisible();
    }
  } finally {
    await db.makerPage.deleteMany({ where: { userId: maker.id } });
    await db.user.delete({ where: { id: maker.id } });
    await db.$disconnect();
  }
});

test("a member reports a page, changes the report, and takes it back", async ({ page }) => {
  const member = await player(page);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const sheet = page.locator("[data-report]");
  const open = async () => {
    await button("More").click();
    await waitForState(page.locator("#pmenu"), "rest");
    await page.getByRole("dialog").getByRole("button", { name: "Report this page" }).click();
  };
  try {
    await openApp(page, "/@test-pixel");
    await expect(page.getByRole("link", { name: "Test Night", exact: true })).toBeVisible();
    await expect(page.locator('a[href="/g/test-soon"]')).toHaveCount(0);
    for (const method of ["POST", "DELETE"]) {
      expect((await page.request.fetch(report, { method })).status()).toBe(403);
      expect((await page.request.fetch(report, { method, headers: { origin: "https://example.org" } })).status()).toBe(
        403,
      );
    }
    for (const data of [{ reason: "ads" }, { reason: "other", note: "a".repeat(501) }])
      expect((await page.request.post(report, { headers: { origin }, data })).status()).toBe(400);
    expect(await (await page.request.get(report)).json()).toBeNull();
    await open();
    await waitForState(sheet, "rest");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toHaveClass(/rk-solid/);
    await page.keyboard.press(tabKey(page));
    const focused = dialog.locator(":focus");
    await expect(focused).toHaveCSS("outline-width", "3px");
    await expect(focused).toHaveCSS("outline-style", "solid");
    await expect(focused).toHaveCSS("outline-color", "rgb(255, 255, 255)");
    await page.getByRole("radio", { name: "Something else" }).click();
    await page.getByRole("textbox").fill("The shop is fake.");
    await page.route(report, route => route.abort(), { times: 1 });
    await button("Send report").click();
    await waitForState(sheet, "failed");
    await expect(page.getByRole("textbox")).toHaveValue("The shop is fake.");
    await button("Try again").click();
    await waitForState(sheet, "thanks");
    await button("Done").click();
    expect(await (await page.request.get(report)).json()).toEqual({ reason: "other", note: "The shop is fake." });
    await open();
    await waitForState(sheet, "rest");
    await expect(page.getByRole("textbox")).toHaveValue("The shop is fake.");
    await page.getByRole("radio", { name: "It's mean or hateful" }).click();
    await button("Change report").click();
    await waitForState(sheet, "thanks");
    await button("Done").click();
    expect(await (await page.request.get(report)).json()).toEqual({ reason: "hateful", note: null });
    await open();
    await waitForState(sheet, "rest");
    await page.route(report, route => route.abort(), { times: 1 });
    await button("Take it back").click();
    await waitForState(sheet, "withdraw-failed");
    await button("Try again").click();
    await expect(sheet).toHaveCount(0);
    expect(await (await page.request.get(report)).json()).toBeNull();

    const delayed = Promise.withResolvers<void>();
    await page.route(
      report,
      async route => {
        await delayed.promise;
        await route.fulfill({ status: 503 });
      },
      { times: 1 },
    );
    await open();
    await waitForState(sheet, "loading");
    await button("Close").click();
    await expect(sheet).toHaveCount(0);
    delayed.resolve();
    await open();
    await waitForState(sheet, "rest");
    await expect(button("Pick a reason")).toBeVisible();
  } finally {
    await member.cleanup();
  }
});
