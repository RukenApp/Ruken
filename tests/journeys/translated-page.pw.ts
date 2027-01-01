// A game's page puts itself in its reader's language, says so, and shows the original at a press (the owner, 2026-12-31).
import { expect, test } from "@playwright/test";
import { words as actions } from "../../src/lib/words/actions/es.ts";
import { words as gamePage } from "../../src/lib/words/gamepage/es.ts";
import { accountFixture } from "../support/accounts.ts";
import { player } from "../support/feed-actions.ts";
import { clipLiesUnder } from "../support/game-page.ts";
import { hold } from "../support/hold.ts";
import { openApp } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";
import { checkPage } from "./inbox/check-page.ts";

const ABOUT = "Hop over the clouds.",
  NEWS = "The clouds move faster now.",
  // The clip is there. WebKit on Linux can't always play it on, which is another test's to say.
  ON_SCREEN = /^(playing|stalled)$/;

/** A new game with nothing translated yet. */
async function clouds(db: ReturnType<typeof accountFixture>["db"]) {
  const publicId = Array.from(
      crypto.getRandomValues(new Uint8Array(10)),
      n => "abcdefghijklmnopqrstuvwxyz234567"[n % 32],
    ).join(""),
    slug = "translated-" + publicId,
    name = "Clouds " + publicId,
    at = new Date(Date.now() - 60_000);
  const { id } = await db.game.create({
    data: {
      publicId,
      slug,
      name,
      makerUserId: "seed-maker-pixel",
      oneLine: ABOUT,
      ageRating: "age_7",
      repoFullName: "example/clouds",
      playsOn: "computer_only",
      updates: { create: { title: "Faster", body: NEWS, publishedAt: at, waiting: false } },
    },
  });
  const pull = await db.gamePull.create({
    data: {
      id: slug,
      gameId: id,
      commitSha: "a".repeat(40),
      fileCount: 1,
      totalBytes: 10n,
      connectHosts: [],
      pulledAt: at,
    },
  });
  await db.game.update({ where: { id }, data: { state: "live", livePullId: pull.id, releasedAt: at } });
  return {
    id,
    slug,
    name,
    leave: () =>
      db.game.update({
        where: { id },
        data: { state: "thrown_away", livePullId: null, makerUserId: "ruken-custodian" },
      }),
  };
}

test("a page is read in the reader's language by itself, and the original is one press away", async ({
  browser,
  page: anyone,
}, info) => {
  const { db } = accountFixture(anyone, info, "505"),
    { id, slug, leave } = await clouds(db);
  const french = await browser.newContext({
      baseURL: info.project.use.baseURL,
      locale: "fr-FR",
      viewport: anyone.viewportSize(),
    }),
    page = await french.newPage();
  try {
    await openApp(page, "/g/" + slug);
    // The preview's stand-in for our AI writes the language's name before the English.
    const about = page.locator(".tile", { hasText: ABOUT }).first(),
      note = about.locator(".translated");
    await expect(about.locator("p[lang=fr]")).toHaveText("French: " + ABOUT);
    await expect(note).toContainText("Traduit de l'anglais");
    await expect(page.locator("article p[lang=fr]")).toHaveText("French: " + NEWS);
    await checkPage(page);

    await note.getByRole("button", { name: "Afficher l'original" }).click();
    await expect(about.locator("p[lang=en]")).toHaveText(ABOUT);
    // Each part has its own press.
    await expect(page.locator("article p[lang=fr]")).toBeVisible();
    await note.getByRole("button", { name: "Afficher la traduction" }).click();
    await expect(about.locator("p[lang=fr]")).toHaveText("French: " + ABOUT);

    // The next reader has it from the first moment, with no script and no ask.
    const html = await (await page.goto("/g/" + slug))!.text();
    expect(html).toContain("French: " + ABOUT);
    await openApp(page, "/g/" + slug + "/updates");
    await expect(page.locator("article p[lang=fr]")).toHaveText("French: " + NEWS);

    // English that changes takes its translation with it, and the page asks for the new words.
    await db.game.update({ where: { id }, data: { oneLine: "Hop under the clouds." } });
    expect(await db.pageTranslation.count({ where: { gameId: id, from: ABOUT } })).toBe(0);

    // Somebody who reads English sees what the maker wrote, and no note.
    await openApp(anyone, "/g/" + slug);
    await expect(anyone.getByText("Hop under the clouds.").first()).toBeVisible();
    await expect(anyone.locator(".translated")).toHaveCount(0);
  } finally {
    await french.close();
    await leave();
  }
});

test("a translation that comes while the clip under the page is on screen moves nobody, and Back still leads to the clip", async ({
  browser,
  page: anyone,
}, info) => {
  const { db } = accountFixture(anyone, info, "506"),
    slug = "test-orbit-hop",
    { id } = await db.game.findUniqueOrThrow({ where: { slug }, select: { id: true } }),
    // The four layouts run side by side on one game, so each reads its own language.
    code = { phone: "es", tablet: "ja", sideways: "ko", computer: "ru" }[info.project.name.split(" ")[1]!]!;
  await db.pageTranslation.deleteMany({ where: { gameId: id, code } });
  await db.rateLimit.deleteMany({ where: { key: `api:page-words:${id}:${code}` } });
  const context = await browser.newContext({
      baseURL: info.project.use.baseURL,
      locale: code,
      viewport: anyone.viewportSize(),
    }),
    page = await context.newPage(),
    arrives = Promise.withResolvers<void>();
  const game = page.locator("[data-game-page]"),
    clip = page.locator("[data-current=true] .clip"),
    translated = game.locator(`p[lang=${code}]`).first();
  let reads = 0;
  page.on("request", request => {
    if (request.url().includes("__data.json")) reads++;
  });
  await page.route("**/translation", async route => {
    await arrives.promise;
    await route.continue();
  });
  try {
    await openApp(page, "/g/" + slug);
    await clipLiesUnder(page);
    await page.goBack();
    await waitForState(clip, ON_SCREEN);
    const before = reads,
      answer = page.waitForResponse("**/translation");
    arrives.resolve();
    expect((await answer).status()).toBe(200);
    await expect.poll(() => db.pageTranslation.count({ where: { gameId: id, code } })).toBeGreaterThan(0);
    // It came, and the clip stays.
    await page.evaluate(async () => {
      for (let turn = 0; turn < 20; turn++) await new Promise(requestAnimationFrame);
    });
    expect(reads).toBe(before);
    await expect(clip).toBeVisible();
    await expect(game).toHaveCount(0);

    await page.goForward();
    await waitForState(game, "ready");
    await expect(translated).toBeVisible();
    await game.locator("[data-pad-back]").first().click();
    await waitForState(clip, ON_SCREEN);
    await expect(page).toHaveURL("/g/" + slug);
  } finally {
    arrives.resolve();
    await context.close();
    await db.pageTranslation.deleteMany({ where: { gameId: id, code } });
  }
});

test("a translation that comes late changes the words alone: an open card stays, and a press is still saved and told of", async ({
  browser,
  page,
}, info) => {
  const { db, id: person, finish } = await player(page, info, "507"),
    { slug, name, leave } = await clouds(db),
    context = await browser.newContext({
      baseURL: info.project.use.baseURL,
      locale: "fr-FR",
      viewport: page.viewportSize(),
    }),
    stranger = await context.newPage();
  try {
    // Signed out, they are asked to sign in first.
    const french = await hold(stranger, "**/translation");
    await openApp(stranger, "/g/" + slug);
    await stranger.locator(".maker .follow").click();
    const ask = stranger.getByRole("dialog");
    await expect(ask).toBeVisible();
    await ask.evaluate(card => card.setAttribute("data-same", ""));
    await french.release();
    await expect(stranger.locator("p[lang=fr]").first()).toHaveText("French: " + ABOUT);
    await expect(stranger.locator("[data-same]")).toBeVisible();

    // Signed in, the words come while their press is being saved.
    await page.context().addCookies([{ name: "rk_lang", value: "es", url: info.project.use.baseURL! }]);
    const spanish = await hold(page, "**/translation"),
      saving = await hold(page, "**/api/games/*/follow");
    await openApp(page, "/g/" + slug);
    const bell = page.getByRole("button", { name: gamePage.bell(name) });
    await bell.click();
    await saving.asked;
    await spanish.release();
    await expect(page.locator("p[lang=es]").first()).toHaveText("Spanish: " + ABOUT);
    await expect(bell).toHaveAttribute("data-state", "saving");
    await saving.release();
    await expect(bell).toHaveAttribute("data-state", "on");
    await expect(page.getByText(actions.updates(name))).toBeVisible();
    expect(await db.gameFollow.count({ where: { userId: person } })).toBe(1);
  } finally {
    await context.close();
    await leave();
    await finish();
  }
});

test("a translation that comes after they switched to their studio in another tab leaves the page theirs, and a press on it says so", async ({
  page,
}, info) => {
  const { db, id: person, finish } = await player(page, info, "508"),
    { slug, leave } = await clouds(db),
    handle = "fern-" + crypto.randomUUID().slice(0, 12),
    joinedAt = new Date(Date.now() - 60_000),
    { id: studio } = await db.user.create({
      data: {
        name: "Fern",
        email: `studio-${crypto.randomUUID()}@studio.invalid`,
        adultOn: new Date("2020-01-01"),
        makerPage: { create: { name: "Fern", handle, listed: true } },
        studio: { create: { startedAt: joinedAt } },
      },
    });
  await db.studioMember.create({ data: { studioId: studio, userId: person, role: "owner", joinedAt, working: false } });
  try {
    await page.context().addCookies([{ name: "rk_lang", value: "es", url: info.project.use.baseURL! }]);
    const spanish = await hold(page, "**/translation");
    await openApp(page, "/g/" + slug);
    await db.session.updateMany({ where: { userId: person }, data: { usingId: studio } });
    await spanish.release();
    await expect(page.locator("p[lang=es]").first()).toHaveText("Spanish: " + ABOUT);
    const answer = page.waitForResponse("**/api/makers/*/follow");
    await page.locator(".maker .follow").click();
    expect((await answer).status()).toBe(409);
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(await db.makerFollow.count({ where: { followerId: { in: [person, studio] } } })).toBe(0);
  } finally {
    await leave();
    await db.studioAct.deleteMany({ where: { studioId: studio } });
    await db.commandReceipt.deleteMany({ where: { userId: studio } });
    await db.inboxState.deleteMany({ where: { userId: studio } });
    await db.studioMember.deleteMany({ where: { studioId: studio } });
    await db.studio.deleteMany({ where: { userId: studio } });
    await db.makerFollow.deleteMany({ where: { followerId: studio } });
    await db.makerPage.deleteMany({ where: { userId: studio } });
    await db.user.delete({ where: { id: studio } });
    await finish();
  }
});
