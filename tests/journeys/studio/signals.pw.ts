// What a game reported, as its maker reads it in Numbers (spec slice 9, section 4.4).
import { expect, test } from "@playwright/test";
import { openApp } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";
import { question } from "./help.ts";

test("a maker sees how many people finished a level", async ({ page }, info) => {
  const { db, base: { gameId }, finish } = await question(page, info, undefined, ["912"]);
  const screen = page.locator("#r-numbers"), card = (name: string) => page.locator(`[data-reported="${name}"]`);
  // The seed's twelve people who play. Fewer than ten have no number.
  const people = Array.from({ length: 12 }, (_, i) => "seed-store-player-" + (i + 1)), now = new Date(), day = 86_400_000;
  try {
    const { slug, livePullId } = await db.game.findUniqueOrThrow({ where: { id: gameId } });
    const numbers = async () => {
      await openApp(page, `/make/${slug}/numbers`);
      await waitForState(screen, "ready");
    };
    const id = crypto.randomUUID().replaceAll("-", "").slice(0, 22), play = { id, userId: people[0]!, gameId, pullId: livePullId! };
    await db.playPass.create({ data: { ...play, madeAt: now, expiresAt: new Date(+now + 60_000) } });
    await db.playSession.create({ data: { ...play, startedAt: now, basis: "member", passId: id, tokenHash: "a".repeat(64) } });
    await numbers();
    await expect(card("achievements")).toContainText("Nothing yet");
    for (const name of ["stats", "events"]) await expect(card(name)).toHaveCount(0);

    const signal = (kind: "stat" | "event", code: string, name: string) => db.gameSignal.create({ data: { gameId, kind, code, name, lowerIsBetter: kind === "stat" } });
    const best = await signal("stat", "best-time", "Best time"), done = await signal("event", "level-3-done", "Level 3 done"), boat = await signal("event", "boat", "Took the boat");
    await db.playerStat.createMany({ data: people.map((userId, i) => ({ signalId: best.id, userId, best: 40 + i, at: now })) });
    // Twelve today, twelve again 20 days ago, and nine who took the boat.
    const at = (ago: number) => new Date(+now - ago * day);
    await db.playerEvent.createMany({ data: [...[0, 20].flatMap(ago => people.map(userId => ({ signalId: done.id, userId, day: at(ago), times: 2 }))),
      ...people.slice(0, 9).map(userId => ({ signalId: boat.id, userId, day: at(0) }))] });
    const award = (code: string, title: string, position: number) => db.gameAchievement.create({ data: { gameId, code, title, description: "Finish a level.", position } });
    const coins = await award("coins", "Coin Keeper", 0), jump = await award("jump", "Moon Jump", 1);
    await db.playerAchievement.createMany({ data: [...people.map(userId => ({ achievementId: coins.id, userId, earnedAt: now })),
      ...people.slice(0, 3).map(userId => ({ achievementId: jump.id, userId, earnedAt: now }))] });

    await numbers();
    await expect(card("achievements").locator(".split")).toHaveText(["Most earnedCoin Keeper", "RarestMoon Jump · Fewer than 10"]);
    await expect(card("stats").locator(".split")).toHaveText(["Best time12 people"]);
    await expect(card("stats")).toContainText("The middle one is 45 · Lower is better");
    const level = card("events").locator(".group").filter({ hasText: "Level 3 done" });
    await expect(level).toContainText("12 people");
    await expect(level).toContainText("24 times");
    await expect(card("events").locator(".group").filter({ hasText: "Took the boat" }).locator("b")).toHaveText("Fewer than 10");
    await checkPage(page);

    // Another period counts other days of what happened. A best time and an achievement stay as they are.
    await page.getByRole("link", { name: "28 days", exact: true }).click();
    await expect(level).toContainText("48 times");
    await expect(card("stats")).toContainText("The middle one is 45");
  } finally {
    const signals = { signal: { gameId } };
    await db.playerStat.deleteMany({ where: signals });
    await db.playerEvent.deleteMany({ where: signals });
    await db.gameSignal.deleteMany({ where: { gameId } });
    await db.playerAchievement.deleteMany({ where: { achievement: { gameId } } });
    await db.gameAchievement.deleteMany({ where: { gameId } });
    await finish();
  }
});
