// A game's page puts itself in its reader's language, says so, and shows the original at a press (the owner, 2026-12-31).
import { expect, test } from "@playwright/test";
import { accountFixture } from "../support/accounts.ts";
import { openApp } from "../support/phone.ts";
import { checkPage } from "./inbox/check-page.ts";

const ABOUT = "Hop over the clouds.",
  NEWS = "The clouds move faster now.";

test("a page is read in the reader's language by itself, and the original is one press away", async ({
  browser,
  page: anyone,
}, info) => {
  const { db } = accountFixture(anyone, info, "505"),
    publicId = Array.from(
      crypto.getRandomValues(new Uint8Array(10)),
      n => "abcdefghijklmnopqrstuvwxyz234567"[n % 32],
    ).join(""),
    slug = "translated-" + publicId,
    at = new Date(Date.now() - 60_000);
  const { id } = await db.game.create({
    data: {
      publicId,
      slug,
      name: "Clouds " + publicId,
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
    await db.game.update({
      where: { id },
      data: { state: "thrown_away", livePullId: null, makerUserId: "ruken-custodian" },
    });
  }
});
