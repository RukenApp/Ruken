import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { layoutProblems } from "../support/layout.ts";
import { PAD, plugInPad, pressPad } from "../support/pad.ts";
import { openApp, tabKey } from "../support/phone.ts";
import { settingsFixture } from "../support/settings.ts";
import { waitForState } from "../support/wait.ts";

const home = "/make/page";

async function maker(page: Page, info: TestInfo, area: string) {
  const { db, id, finish } = await settingsFixture(page, info, area);
  const handle = "fern-" + id.slice(0, 8);
  const profile = await db.makerPage.create({ data: { handle, name: "Dana", userId: id, views: 12 } });
  const editor = page.locator("[data-editor]");
  const button = (name: string) => editor.getByRole("button", { name, exact: true });
  const link = (name: string) => editor.getByRole("link", { name, exact: true });
  const field = editor.getByRole("textbox");
  const state = (name: string) => waitForState(editor, name);
  const save = async (path = home) => {
    await button("Save").click();
    await expect(page).toHaveURL(path);
    await state("rest");
  };
  return { db, profile, editor, handle, finish, button, link, field, state, save };
}

test("a maker changes the address, name, one line, photo, colours, and links one question at a time", async ({
  page,
}, info) => {
  await plugInPad(page);
  const { db, profile, editor, handle, finish, button, link, field, state, save } = await maker(page, info, "766");
  const address = handle + "-new";
  const links = home + "/links";
  const read = () => db.makerPage.findUniqueOrThrow({ where: { id: profile.id } });
  try {
    await openApp(page, home);
    await state("rest");
    await expect(editor).toContainText("Opened 12 times.");
    expect(await layoutProblems(page)).toEqual([]);
    await link("Name").focus();
    await page.keyboard.press("Shift+" + tabKey(page));
    await expect(link("Address")).toBeFocused();
    await expect(link("Address")).toHaveCSS("outline-color", "rgb(255, 255, 255)");
    await expect(link("Address")).toHaveCSS("outline-style", "solid");
    await expect(link("Address")).toHaveCSS("outline-width", "3px");
    await pressPad(page, PAD.a);
    await expect(page).toHaveURL(home + "/address");
    await expect(button("Save")).toHaveCSS("background-color", "rgb(0, 110, 184)");
    for (const taken of ["feed", "test-pixel"]) {
      await field.fill(taken);
      await button("Save").click();
      await state("taken");
      await expect(editor.getByRole("alert")).toHaveText("That one is taken. Pick another.");
      const suggestions = editor.getByRole("button", { name: /^@/ });
      await expect(suggestions).toHaveCount(3);
      await suggestions.first().click();
      await expect(field).toHaveValue(new RegExp("^" + taken + "[0-9]+$"));
    }
    await field.fill(address);
    await save();
    await expect(link("See your page")).toHaveAttribute("href", "/@" + address);

    await link("Name").click();
    await field.fill(" ");
    await button("Save").click();
    await state("failed");
    await field.fill("Fern Arcade");
    await page.route(home + "/name?as=me", route => route.abort(), { times: 1 });
    await button("Save").click();
    await expect(editor.getByRole("alert")).toContainText("Try again");
    await expect(field).toHaveValue("Fern Arcade");
    await save();

    await link("About you").click();
    await field.fill("A".repeat(101));
    await button("Save").click();
    await state("failed");
    await field.fill("Games for rainy days.");
    await save();

    await link("Photo").click();
    const file = editor.locator('input[type="file"]');
    await file.setInputFiles({ name: "bad.png", mimeType: "image/png", buffer: Buffer.from("not a picture") });
    await state("failed");
    await file.setInputFiles("src/stories/clips/ladder/maker-photo.jpg");
    await button("Bigger").click();
    await waitForState(editor.locator(".crop"), "bigger");
    await save();
    const key = (await read()).photoKey!;
    expect(key).toMatch(/^photos\/[0-9a-f]{16}\.png$/);
    const image = await page.request.get("/media/" + key);
    expect(image.status()).toBe(200);
    const png = await image.body();
    // The source is 64 by 64. One Bigger step shows 1 / 1.25 of each side.
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([52, 52]);
    await link("Photo").click();
    await button("Bigger").click();
    await save();
    expect((await page.request.get("/media/" + key)).status()).toBe(404);

    await link("Colours").click();
    await expect(button("Wada 2").locator(".sample")).toHaveCSS("background-color", "rgb(249, 157, 27)");
    await button("More colours").click();
    await expect(button("Wada 19")).toBeVisible();
    await button("Previous colours").click();
    const preview = editor.getByRole("img", { name: "Your page" });
    await expect(preview).toContainText("Fern Arcade");
    await expect(preview.locator("img")).toHaveAttribute("src", /^\/media\/photos\//);
    await expect(preview).toHaveAttribute("data-themed", "false");
    await button("Wada 2").click();
    await expect(button("Wada 2")).toHaveAttribute("aria-pressed", "true");
    // The page is seen in the colours before they are saved.
    await expect(preview).toHaveCSS("background-color", "rgb(249, 157, 27)");
    expect((await read()).themeId).toBe(0);
    const invalid = await page.request.post(home + "/colours", {
      headers: { origin: info.project.use.baseURL!, accept: "application/json", "x-sveltekit-action": "true" },
      form: { value: "999" },
    });
    expect(invalid.status()).toBe(400);
    expect(await invalid.text()).toContain("Pick one of the colours shown.");
    await save();
    expect(await read()).toMatchObject({
      name: "Fern Arcade",
      handle: address,
      oneLine: "Games for rainy days.",
      themeId: 2,
    });
    await expect(link("Colours").locator(".colours")).toHaveCSS("background-color", "rgb(249, 157, 27)");

    await link("Links").click();
    await link("Add a link").click();
    await field.fill("Videos");
    await editor.getByRole("radio", { name: /small icon/ }).click();
    await button("Next").click();
    await expect(page).toHaveURL(links + "/add/where");
    await expect(page).toHaveTitle("Where does it go? - Ruken");
    await field.fill("http://example.org");
    await button("Save").click();
    await expect(editor.getByRole("alert")).toHaveText("A link starts with https://");
    await field.fill("https://example.org");
    await button("Save").click();
    await expect(editor.getByRole("alert")).toHaveText("We don't have an icon for that site yet. Add it as a link.");
    await field.fill("https://youtube.com/@fern");
    await save(links);
    await expect(page).toHaveTitle("Your page - Ruken");

    await link("Add a link").click();
    await field.fill("Play");
    await editor.getByRole("radio", { name: "A game somewhere else" }).click();
    await button("Next").click();
    await expect(page).toHaveURL(links + "/add/where");
    await field.fill("https://fern.itch.io");
    await save(links);
    const row = editor.getByRole("region", { name: "Play" });
    await row.getByRole("link", { name: "Change" }).click();
    await expect(field).toHaveValue("Play");
    await field.fill("Play here");
    await button("Next").click();
    await expect(field).toHaveValue("https://fern.itch.io/");
    await save(links);
    const changed = editor.getByRole("region", { name: "Play here" });
    await changed.getByRole("button", { name: "Up" }).click();
    await expect(editor.getByRole("region").first()).toHaveAccessibleName("Play here");
    await changed.getByRole("button", { name: "Hide" }).click();
    await changed.getByRole("button", { name: "Show" }).click();
    await expect(changed.getByRole("button", { name: "Hide" })).toBeEnabled();
    await changed.getByRole("button", { name: "Remove" }).click();
    await expect(changed).toHaveCount(0);

    await db.pageLink.createMany({
      data: Array.from({ length: 29 }, (_, i) => ({
        pageId: profile.id,
        title: "Extra " + i,
        position: i + 2,
        url: "https://example.org/",
        kind: "link" as const,
      })),
    });
    await link("Add a link").click();
    await field.fill("One more");
    await button("Next").click();
    await expect(page).toHaveURL(links + "/add/where");
    await field.fill("https://example.org");
    await button("Save").click();
    await state("failed");
    await expect(editor.getByRole("alert")).toHaveText("You can have up to 30 links.");
    expect(await db.pageLink.count({ where: { pageId: profile.id } })).toBe(30);
  } finally {
    await finish();
  }
});

test("a maker takes the page down so others get the missing page and puts it back", async ({ page, browser }, info) => {
  const origin = info.project.use.baseURL!;
  const path = home + "/take-down";
  const guest = await browser.newPage({ baseURL: origin });
  const { db, profile, handle, finish, button, link, field, state } = await maker(page, info, "767");
  try {
    await openApp(guest, path);
    expect(new URL(guest.url()).searchParams.get("next")).toBe(path);
    expect((await page.request.get(home + "/unknown")).status()).toBe(404);
    for (const headers of [undefined, { origin: "https://example.org" }]) {
      expect((await page.request.post(path, { headers, form: { value: handle } })).status()).toBe(403);
    }
    await openApp(page, home);
    await link("Take down").click();
    await field.fill("someone-else");
    await button("Take down").click();
    await state("failed");
    const pending = Promise.withResolvers<void>();
    await page.route(
      path + "?as=me",
      async route => {
        await pending.promise;
        await route.fulfill({ status: 503 });
      },
      { times: 1 },
    );
    await field.fill(handle);
    await button("Take down").click();
    await state("saving");
    await link("Back").click();
    await expect(page).toHaveURL(home);
    pending.resolve();
    await state("rest");
    await link("Take down").click();
    await field.fill("@" + handle);
    await button("Take down").click();
    await expect(page).toHaveURL(home);
    await expect(page.getByText("Your page is down.")).toBeVisible();
    expect((await db.makerPage.findUniqueOrThrow({ where: { id: profile.id } })).listed).toBe(false);
    expect((await guest.goto("/@" + handle))?.status()).toBe(404);
    await waitForState(guest.locator("[data-maker-page]"), "gone");
    await button("Put it back").click();
    await state("saved");
    expect((await guest.goto("/@" + handle))?.status()).toBe(200);
    await waitForState(guest.locator("[data-maker-page]"), "ready");
    // A session can exist before sign-up has created the maker's first address.
    await db.makerPage.delete({ where: { id: profile.id } });
    expect((await page.request.get(home, { maxRedirects: 0 })).headers().location).toBe("/settings/name");
  } finally {
    await guest.close();
    await finish();
  }
});

test("a page that names its own tab doesn't leave that name on the next one", async ({ page }, info) => {
  const { finish } = await maker(page, info, "793");
  try {
    await openApp(page, "/studio/switch");
    await expect(page).toHaveTitle("Your studios");
    // A link pressed in the app, as a new page load would set the name again.
    await page.evaluate(() => {
      const link = document.createElement("a");
      link.href = "/make";
      document.querySelector("[data-page]")!.append(link);
      link.click();
    });
    await expect(page).toHaveURL("/make");
    await expect(page).toHaveTitle("Ruken - The Everyday Console");
  } finally {
    await finish();
  }
});

test("a maker sees the page while picking its look, and a key's place stays clear of it", async ({ page }, info) => {
  const { db, profile, editor, finish, link, button, state } = await maker(page, info, "789");
  // The longest name and address there can be.
  const name = "Wandering Moonlight Lantern Workshop Two",
    handle = ("fern-" + crypto.randomUUID().replaceAll("-", "")).slice(0, 30);
  await db.makerPage.update({ where: { id: profile.id }, data: { name, handle } });
  const publicId =
    "look" +
    crypto
      .randomUUID()
      .replace(/[^a-f]/g, "")
      .padEnd(6, "x")
      .slice(0, 6);
  const { id } = await db.game.create({
    data: {
      makerUserId: profile.userId,
      slug: publicId,
      publicId,
      name: "Moon Jump",
      oneLine: "Hop over stars.",
      repoFullName: "preview-maker/game",
      ageRating: "age_3",
      playsOn: "phone_and_computer",
    },
  });
  const preview = editor.getByRole("img", { name: "Your page" });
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
    await db.game.update({
      where: { id },
      data: { state: "live", livePullId: pull.id, releasedAt: new Date("2026-01-01") },
    });
    await openApp(page, home + "/photo");
    await state("rest");
    await editor.locator('input[type="file"]').setInputFiles("src/stories/clips/ladder/maker-photo.jpg");
    await button("Bigger").click();
    await expect(preview.locator(".photo img")).toHaveCSS("transform", "matrix(1.25, 0, 0, 1.25, 0, 0)");
    await openApp(page, home + "/colours");
    await state("rest");
    await expect(preview).toContainText(name);
    await expect(preview).toContainText("Moon Jump");
    expect(await layoutProblems(page)).toEqual([]);

    await button("Save").focus();
    for (const colour of ["Wada 18", "Wada 16", "Wada 6", "Wada 4", "Wada 2", "Ruken"]) {
      while (!(await button(colour).evaluate(el => el === document.activeElement)))
        await page.keyboard.press("Shift+" + tabKey(page));
      const [box, seen] = [await button(colour).boundingBox(), await preview.boundingBox()];
      const beside = seen!.x + seen!.width <= box!.x;
      expect(beside || box!.y >= seen!.y + seen!.height, colour + " is clear of the page").toBe(true);
    }

    await openApp(page, home + "/sections");
    await editor.getByRole("switch", { name: "Games" }).click();
    await state("saved");
    await openApp(page, home + "/colours");
    await expect(preview).toContainText(name);
    await expect(preview).not.toContainText("Moon Jump");
    await link("Back").click();
    await state("rest");
  } finally {
    // A game that was live is kept, so it goes to nobody's page.
    await db.game.update({
      where: { id },
      data: { state: "thrown_away", livePullId: null, makerUserId: "ruken-custodian" },
    });
    await finish();
  }
});
