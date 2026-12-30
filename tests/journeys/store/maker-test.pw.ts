import { expect, test } from "@playwright/test";
import { words } from "../../../src/lib/words/en.ts";
import { openApp } from "../../support/phone.ts";
import { playing, screen } from "../../support/playing.ts";
import { completeGame, studio } from "../../support/studio.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

interface Kit {
  buy(code: string): void;
  earn(code: string): void;
  onowned(call: (codes: string[]) => void): void;
}
const TEST = "This is a test. Nobody pays.",
  KEPT = "Only a test. Nothing is kept.";

test("a maker tries buying an extra and earning an achievement in their own game, and nothing is sent or kept", async ({
  page,
}, info) => {
  const fixture = await studio(page, info, "740"),
    { db, id: userId, button } = fixture;
  try {
    const {
      base,
      pull: { gameId },
    } = await completeGame(page, fixture, false);
    // One that is out, one that nobody has accepted, one with questions left, and an achievement nobody has accepted.
    const extra = { gameId, kind: "keep" as const, says: "Ten levels." };
    await db.gameExtra.create({
      data: {
        ...extra,
        code: "moon-island",
        name: "Moon Island",
        priceCents: 499,
        version: 1,
        position: 0,
        acceptedAt: new Date(),
      },
    });
    await db.extraDraft.create({ data: { ...extra, code: "cloud-hats", name: "Cloud hats", priceCents: 299 } });
    await db.extraDraft.create({ data: { gameId, kind: "keep", code: "half-done", name: "Half done" } });
    await db.achievementDraft.create({ data: { gameId, code: "first", title: "First fern" } });

    // The page goes on saying that someone plays. Nothing else is said to Ruken.
    const asked: string[] = [];
    page.on("request", request => {
      const { pathname } = new URL(request.url());
      if (pathname.startsWith("/api/") && pathname !== "/api/play/beat") asked.push(pathname);
    });
    const play = async () => {
      await openApp(page, base + "/play");
      asked.length = 0;
      const game = (await playing(page)).contentFrame().locator("body");
      await game.evaluate(body =>
        (window as unknown as { ruken: Kit }).ruken.onowned(codes => {
          body.dataset.owned = codes.join(" ");
        }),
      );
      await expect(game).toHaveAttribute("data-owned", "");
      return game;
    };
    const game = await play(),
      note = page.locator("[data-play-note]");
    await game.evaluate(() => (window as unknown as { ruken: Kit }).ruken.earn("first"));
    await expect(note).toContainText("First fern");
    await expect(note).toContainText(KEPT);
    await waitForState(note, "hidden");

    // The game opens the card on one that players can't see yet.
    await game.evaluate(() => (window as unknown as { ruken: Kit }).ruken.buy("cloud-hats"));
    const card = page.getByRole("dialog", { name: "Buy Cloud hats" });
    await expect(card).toContainText(TEST);
    await expect(card).toContainText("opened this.");
    await expect(screen(page)).toHaveAttribute("data-buying", "open");
    await checkPage(page);
    await button("Add a card").click();
    await card.getByRole("radio", { name: "A card that works" }).click();
    await button("Pay $2.99").click();
    await playing(page);
    await expect(game).toHaveAttribute("data-owned", "cloud-hats");
    await expect(note).toContainText("You got Cloud hats");
    await expect(note).toContainText(KEPT);

    await button(words.playCard.menu).click();
    await button("Extras").click();
    const extras = page.locator("[data-extras]");
    await expect(extras).toContainText(TEST);
    await expect(extras.getByRole("article")).toHaveCount(2);
    await expect(extras.locator("[data-extra=owned]")).toContainText("Cloud hats");
    await expect(extras.locator("[data-extra=buy]")).toContainText("Moon Island");
    await checkPage(page);
    expect(asked).toEqual([]);
    for (const kept of [
      db.extraCheckout.count({ where: { userId } }),
      db.extraPurchase.count({ where: { userId } }),
      db.playerAchievement.count({ where: { userId } }),
    ])
      expect(await kept).toBe(0);

    // Opened again, everything is locked, so they can try it as often as they like.
    await play();
  } finally {
    await db.extraDraft.deleteMany({ where: { game: { makerUserId: userId } } });
    await db.gameExtra.deleteMany({ where: { game: { makerUserId: userId } } });
    await db.achievementDraft.deleteMany({ where: { game: { makerUserId: userId } } });
    await fixture.finish();
  }
});
