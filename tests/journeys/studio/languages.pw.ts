import { expect, test } from "@playwright/test";
import { openApp, pageRoot } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";
import { question } from "./help.ts";

test("a maker adds a language, looks over what our AI wrote, sends it for a check, and takes one off their page", async ({
  page,
  browser,
}, info) => {
  const {
    db,
    base: { gameId },
    finish,
  } = await question(page, info, undefined, ["231"]);
  const button = (name: string | RegExp) => page.getByRole("button", { name, exact: true }),
    room = page.locator("[data-languages-room]"),
    one = page.locator("[data-language-screen]"),
    lines = page.locator("[data-line]");
  // Someone whose browser asks for French.
  const french = await browser.newContext({
      baseURL: info.project.use.baseURL,
      locale: "fr-FR",
      viewport: page.viewportSize(),
    }),
    reader = await french.newPage();
  try {
    const { slug } = await db.game.findUniqueOrThrow({ where: { id: gameId } });
    await db.gameUpdate.create({
      data: { gameId, title: "Low gravity", body: "Jumps go higher now.", publishedAt: new Date(), waiting: false },
    });
    await openApp(page, "/make/" + slug);
    await page.getByRole("link", { name: /^Languages/ }).click();
    await waitForState(room, "ready");
    await waitForState(pageRoot(page), "ready");
    await checkPage(page);
    await button("Add a language").click();
    const card = page.getByRole("dialog");
    await card.getByRole("searchbox").fill("fren");
    await card.getByText("Français", { exact: true }).click();
    await checkPage(page);
    await button("Add Français").click();
    // Our AI writes meanwhile, and the room says when it is done.
    await expect(room.locator("[data-language=fr]")).toContainText("Translated by AI · 3 lines for you to look at");
    await expect(card).toHaveCount(0);
    await room.locator("[data-language=fr]").click();
    await waitForState(one, "ready");
    await waitForState(pageRoot(page), "ready");
    await expect(page.getByRole("heading", { name: "Look over Français" })).toBeVisible();
    await expect(lines).toHaveCount(3);
    await checkPage(page);

    // Two are right. The focus goes on to the next that waits, so keys alone get through them.
    await button("Looks right: French: Jump to the stars.").press("Enter");
    await expect(button("Looks right: French: Low gravity")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(button("Looks right: French: Jumps go higher now.")).toBeFocused();
    await button("Change it: Jumps go higher now.").click();
    await page.getByRole("textbox", { name: "Français" }).fill("On saute plus haut.");
    await checkPage(page);
    await button("Save").click();
    await expect(page.locator("[data-line=done]")).toHaveCount(3);
    await button("Send for a check").click();
    await expect(one).toHaveAttribute("data-listing", "waiting");
    await expect(page.getByText("Sent. Players see Français once we've checked it.")).toBeVisible();
    await checkPage(page);
    const { id, lines: kept, state } = await db.languageDraft.findFirstOrThrow({ where: { gameId } });
    expect([state, kept]).toMatchObject([
      "waiting",
      [
        { from: "Jump to the stars.", to: "French: Jump to the stars.", by: "ai" },
        { to: "French: Low gravity" },
        { to: "On saute plus haut.", by: "maker" },
      ],
    ]);
    await openApp(reader, "/g/" + slug);
    // Until then players read what our AI made of the page, and not a word of what its maker wrote.
    await expect(reader.locator("[lang=fr]").getByText("French: Jumps go higher now.")).toBeVisible();
    await expect(reader.getByText("On saute plus haut.")).toHaveCount(0);

    // A person at Ruken let it in.
    await db.languageDraft.delete({ where: { id } });
    await db.gameLanguage.create({
      data: {
        id,
        gameId,
        code: "fr",
        acceptedAt: new Date(),
        words: (kept as { from: string; to: string }[]).map(({ from, to }) => ({ from, to })),
      },
    });
    await openApp(reader, "/g/" + slug);
    await expect(reader.locator("[lang=fr]").getByText("On saute plus haut.")).toBeVisible();
    await openApp(page, `/make/${slug}/languages/fr`);
    await expect(one).toHaveAttribute("data-listing", "live");
    await button("Take Français off your page").click();
    await expect(card).toContainText("What you wrote stays here");
    await checkPage(page);
    await button("Take it off").click();
    await expect(one).toHaveAttribute("data-listing", "draft");
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    await openApp(reader, "/g/" + slug);
    await expect(reader.getByText("Jumps go higher now.")).toBeVisible();
    await button("Delete this language").click();
    await button("Delete this language").last().click();
    await waitForState(room, "ready");
    await expect(room.locator("[data-language]")).toHaveCount(0);
  } finally {
    await french.close();
    await db.languageDraft.deleteMany({ where: { gameId } });
    await db.gameLanguage.deleteMany({ where: { gameId } });
    await db.gameUpdate.deleteMany({ where: { gameId } });
    await finish();
  }
});

test("a maker asks our AI for the lines a language is still missing", async ({ page }, info) => {
  const {
      db,
      base: { gameId },
      finish,
    } = await question(page, info, undefined, ["258"]),
    lines = page.locator("[data-line]");
  try {
    const { slug } = await db.game.findUniqueOrThrow({ where: { id: gameId } });
    // Added before the maker's news, so the news has no French yet.
    await db.languageDraft.create({
      data: {
        gameId,
        code: "fr",
        lines: [{ from: "Jump to the stars.", to: "Saute vers les étoiles.", by: "maker", seen: true }],
      },
    });
    await db.gameUpdate.create({
      data: { gameId, title: "Low gravity", body: "Jumps go higher now.", publishedAt: new Date(), waiting: false },
    });
    await openApp(page, `/make/${slug}/languages/fr`);
    await expect(lines).toHaveCount(3);
    await expect(page.getByText("French: Low gravity")).toHaveCount(0);
    await page.getByRole("button", { name: "Ask our AI for the rest" }).click();
    await expect(page.getByText("French: Low gravity")).toBeVisible();
    // What the maker wrote stays, and all of it is there the next time.
    await openApp(page, `/make/${slug}/languages/fr`);
    await expect(page.getByText("Saute vers les étoiles.")).toBeVisible();
    await expect(page.getByText("French: Jumps go higher now.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Ask our AI for the rest" })).toHaveCount(0);
  } finally {
    await db.languageDraft.deleteMany({ where: { gameId } });
    await db.gameUpdate.deleteMany({ where: { gameId } });
    await finish();
  }
});
