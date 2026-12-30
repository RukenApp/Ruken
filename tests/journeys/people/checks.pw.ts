// A new picture or link is checked before anyone else sees it (staff spec, section 5.1). The preview's checker holds the
// seeded pictures of tests/support/pictures by their exact bytes, so they are sent as they are, not through the crop.
import { readFileSync } from "node:fs";
import { expect, type Locator, type Page, type TestInfo } from "@playwright/test";
import { test } from "./member-test.ts";
import { player } from "../../support/feed-actions.ts";
import { layoutProblems } from "../../support/layout.ts";
import { openApp } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";

const seeded = (name: "refused" | "unsure") => readFileSync(`tests/support/pictures/${name}.png`);

async function member(page: Page, info: TestInfo, area: string) {
  const { db, id, finish } = await player(page, info, area);
  const handle = "fern-" + id.slice(0, 8);
  await db.makerPage.create({ data: { userId: id, name: "Fern", handle, listed: true } });
  const origin = info.project.use.baseURL!;
  return {
    db,
    id,
    finish,
    path: "/@" + handle,
    screen: page.locator("[data-maker-page]"),
    editor: page.locator("[data-editor]"),
    async banner(data: Buffer) {
      const sent = await page.request.put("/api/make/page/banner", {
        headers: { origin, "content-type": "image/png" },
        data,
      });
      expect(sent.status()).toBe(204);
    },
    async photo(buffer: Buffer) {
      const sent = await page.request.post("/make/page/photo", {
        headers: { origin, accept: "application/json", "x-sveltekit-action": "true" },
        multipart: { photo: { name: "photo.png", mimeType: "image/png", buffer } },
      });
      expect(await sent.json()).toMatchObject({ type: "redirect", location: "/make/page" });
    },
  };
}

test("a new picture says it is being checked, and visitors keep seeing the old one", async ({
  page,
  browser,
}, info) => {
  const { db, id, finish, path, screen, editor, banner, photo } = await member(page, info, "750");
  const visitor = await browser.newContext({
    ...info.project.use,
    extraHTTPHeaders: { "cf-connecting-ip": "192.0.2.51" },
  });
  try {
    const fine = readFileSync("src/stories/clips/ladder/maker-photo.jpg");
    const first = await page.request.put("/api/make/page/banner", {
      headers: { origin: info.project.use.baseURL!, "content-type": "image/jpeg" },
      data: fine,
    });
    expect(first.status()).toBe(204);
    const { bannerKey: old } = await db.pageExtra.findFirstOrThrow({ where: { page: { userId: id } } });
    await banner(seeded("unsure"));
    await photo(seeded("refused"));
    const waiting = await db.mediaCheck.findMany({ where: { ownerId: id, state: "held" }, orderBy: { at: "asc" } });
    expect(waiting.map(row => row.kind)).toEqual(["banner", "photo"]);
    const [newBanner, newPhoto] = waiting.map(row => "/media/" + row.key);

    await openApp(page, path);
    await waitForState(screen, "ready");
    await expect(screen.locator(`img[src="${newBanner}"]`)).toBeVisible();
    await expect(screen.locator(`img[src="${newPhoto}"]`)).toBeVisible();
    await expect(screen.locator('[data-check="held"]')).toHaveText(["Being checked", "Being checked"]);
    expect(await layoutProblems(page)).toEqual([]);
    const mine = await page.request.get(newPhoto!);
    expect([mine.status(), mine.headers()["cache-control"]]).toEqual([200, "private, no-store"]);

    const theirs = await visitor.newPage();
    await openApp(theirs, path);
    await waitForState(theirs.locator("[data-maker-page]"), "ready");
    await expect(theirs.locator(`img[src="/media/${old}"]`)).toBeVisible();
    await expect(theirs.locator("[data-check]")).toHaveCount(0);
    expect(await theirs.content()).not.toContain(waiting[1]!.key);
    for (const key of [newBanner!, newPhoto!]) {
      const hidden = await theirs.request.get(key);
      expect([hidden.status(), hidden.headers()["cache-control"]]).toEqual([404, "no-store"]);
    }

    await openApp(page, "/make/page");
    await waitForState(editor, "rest");
    await expect(editor.getByRole("link", { name: /^(Photo|Banner)/ })).toContainText([
      "Being checked",
      "Being checked",
    ]);
    await editor.getByRole("link", { name: "Banner" }).click();
    await expect(page).toHaveURL("/make/page/banner");
    // The address changes a moment before the page does, and the page before has two of these.
    await expect(editor.getByRole("button", { name: "Take the banner off" })).toBeVisible();
    await expect(editor.locator('[data-check="held"]')).toContainText("Players can't see it until a person looks.");
    expect(await layoutProblems(page)).toEqual([]);
    await editor.getByRole("button", { name: "Take the banner off" }).click();
    await waitForState(editor, "saved");
    await expect(editor.locator("[data-check]")).toHaveCount(0);
    expect(await db.mediaCheck.count({ where: { ownerId: id, kind: "banner" } })).toBe(0);
  } finally {
    await visitor.close();
    await finish();
  }
});

test("a picture we couldn't use says why and asks for another", async ({ page }, info) => {
  const { db, id, finish, path, screen, editor, photo } = await member(page, info, "760");
  try {
    await photo(seeded("refused"));
    // The room where a person decides has journeys of its own.
    await db.mediaCheck.updateMany({
      where: { ownerId: id },
      data: { state: "refused", why: "copied", decidedById: "staff", decidedAt: new Date() },
    });
    await openApp(page, path);
    await waitForState(screen, "ready");
    const refused = screen.locator('[data-check="refused"]');
    await expect(refused).toContainText("We couldn't use your new picture");
    await expect(refused).toContainText("It was someone else's.");
    await expect(refused).not.toContainText("Your old picture stays.");
    expect(await layoutProblems(page)).toEqual([]);
    await refused.getByRole("link", { name: "Pick another picture" }).click();
    await expect(page).toHaveURL("/make/page/photo");
    await expect(editor.locator('[data-check="refused"]')).toBeVisible();
    await editor.locator('input[type="file"]').setInputFiles("src/stories/clips/ladder/maker-photo.jpg");
    await expect(editor.locator("[data-check]")).toHaveCount(0);
    await editor.getByRole("button", { name: "Save" }).click();
    await expect(page).toHaveURL("/make/page");
    await openApp(page, path);
    await waitForState(screen, "ready");
    await expect(screen.locator('.identity img[src^="/media/photos/"]')).toBeVisible();
    await expect(screen.locator("[data-check]")).toHaveCount(0);
  } finally {
    await finish();
  }
});

test("what is under a no stays where it is when Ask us to look again comes", async ({ page }, info) => {
  const { db, id, finish, path, screen, editor, photo } = await member(page, info, "780");
  let answer = () => {};
  const looksReady = page.locator("[data-look-again]");
  /** Where these are before the button comes and once it is there. The button's own question waits until then. */
  const stays = async (address: string, ready: () => Promise<void>, under: () => Locator[]) => {
    const asked = new Promise<void>(resolve => {
      answer = resolve;
    });
    await page.route("**/api/appeals?*", async route => {
      await asked;
      await route.continue();
    });
    await openApp(page, address);
    await ready();
    const places = () => Promise.all(under().map(async one => (await one.boundingBox())!.y));
    const before = await places();
    await expect(looksReady).toHaveCount(0);
    answer();
    await expect(looksReady).toBeVisible();
    expect(await places()).toEqual(before);
    await page.unroute("**/api/appeals?*");
  };
  try {
    await photo(seeded("refused"));
    const { id: pageId } = await db.makerPage.findFirstOrThrow({ where: { userId: id } });
    const { id: link } = await db.pageLink.create({
      data: { pageId, kind: "link", title: "My shop", url: "https://shop.example/", position: 0 },
    });
    await db.mediaCheck.create({
      data: { ownerId: id, kind: "link", key: link, state: "held", why: "The check said no.", at: new Date() },
    });
    await db.mediaCheck.updateMany({
      where: { ownerId: id },
      data: { state: "refused", why: "copied", decidedById: "staff", decidedAt: new Date() },
    });
    await stays(
      path,
      () => waitForState(screen, "ready"),
      () => [screen.getByRole("link", { name: "Pick another picture" }), screen.getByRole("heading", { level: 1 })],
    );
    const shop = editor.getByRole("region", { name: "My shop" });
    await stays(
      "/make/page/links",
      () => waitForState(editor, "rest"),
      () => [shop.getByRole("link"), shop.getByRole("button", { name: "Hide" })],
    );
  } finally {
    answer();
    await finish();
  }
});

test("a new link is left off the page until it is checked", async ({ page, browser }, info) => {
  const { db, id, finish, path, screen, editor } = await member(page, info, "770");
  const visitor = await browser.newContext({
    ...info.project.use,
    extraHTTPHeaders: { "cf-connecting-ip": "192.0.2.52" },
  });
  try {
    await openApp(page, "/make/page/links/add");
    await waitForState(editor, "rest");
    await editor.getByRole("textbox").fill("My shop");
    await editor.getByRole("button", { name: "Next" }).click();
    await expect(page).toHaveURL("/make/page/links/add/where");
    await editor.getByRole("textbox").fill("https://bit.ly/fern");
    await editor.getByRole("button", { name: "Save" }).click();
    await expect(page).toHaveURL("/make/page/links");
    await expect(editor.getByRole("region", { name: "My shop" })).toContainText("Being checked");
    expect(await layoutProblems(page)).toEqual([]);
    const { id: link } = await db.pageLink.findFirstOrThrow({ where: { page: { userId: id } } });

    await openApp(page, path);
    await waitForState(screen, "ready");
    await expect(screen.locator('.links [data-check="held"]')).toContainText("My shop");
    await expect(screen.getByRole("link", { name: "My shop" })).toHaveCount(0);
    expect(await layoutProblems(page)).toEqual([]);
    const theirs = await visitor.newPage();
    const seen = theirs.locator("[data-maker-page]");
    await openApp(theirs, path);
    await waitForState(seen, "ready");
    await expect(seen.getByText("My shop")).toHaveCount(0);
    for (const who of [page, theirs])
      expect((await who.request.get("/out/" + link, { maxRedirects: 0 })).status()).toBe(404);

    // The room where a person decides has journeys of its own.
    await db.mediaCheck.updateMany({
      where: { ownerId: id },
      data: { state: "shown", decidedById: "staff", decidedAt: new Date() },
    });
    await openApp(theirs, path);
    await expect(seen.getByRole("link", { name: "My shop" })).toBeVisible();
    const opened = await theirs.request.get("/out/" + link, { maxRedirects: 0 });
    expect([opened.status(), opened.headers().location]).toEqual([303, "https://bit.ly/fern"]);
  } finally {
    await visitor.close();
    await finish();
  }
});
