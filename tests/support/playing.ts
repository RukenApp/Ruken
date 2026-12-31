import { expect, type Page } from "@playwright/test";
import { makeSignature } from "better-auth/crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.ts";
import { words as needs } from "../../src/lib/words/browser/en.ts";
import { secret } from "./accounts.ts";
import { waitForState } from "./wait.ts";
import { GAMES_PORT } from "./games-gate.ts";

export const screen = (page: Page) => page.locator("[data-play-screen]");

/** Waits until the game is played. A game made for a gamepad asks for one on a phone first, and they go on without it. */
export async function playing(page: Page) {
  await waitForState(screen(page), /^(playing|needs-pad)$/);
  if ((await screen(page).getAttribute("data-state")) === "needs-pad")
    await page.getByRole("button", { name: needs.anyway, exact: true }).click();
  await waitForState(screen(page), "playing");
  const frame = screen(page).locator("iframe");
  const url = new URL((await frame.getAttribute("src"))!);
  expect(url.origin).toBe("http://localhost:" + GAMES_PORT);
  expect(url.origin).not.toBe(new URL(page.url()).origin);
  await expect(frame.contentFrame().locator("canvas")).toBeVisible();
  return frame;
}

// Play history is append-only. Use a new synthetic member per browser and revoke its session afterwards.
export async function player(page: Page) {
  const url = new URL(process.env.TEST_DATABASE_URL!);
  if (!["localhost", "127.0.0.1", "[::1]", "postgres"].includes(url.hostname) || url.search)
    throw new Error("Play journeys need the disposable test database");
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.href }) });
  const id = crypto.randomUUID(),
    token = crypto.randomUUID().replaceAll("-", "");
  const expiresAt = new Date("2099-01-01");
  // Players have addresses of their own. Journeys share one, and together start more than its 30 plays a minute.
  await db.rateLimit.deleteMany({ where: { key: { startsWith: "api:play-start:" } } });
  await db.user.create({
    data: {
      id,
      email: id + "@test.ruken.invalid",
      name: "Test Player",
      adultOn: new Date("2000-01-01"),
      sessions: { create: { token, expiresAt } },
      premiumMembership: {
        create: {
          provider: "fake",
          providerSubscriptionId: id,
          state: "active",
          plan: "monthly",
          currentPeriodEnd: expiresAt,
          isBetaFree: true,
        },
      },
    },
  });
  const signature = await makeSignature(token, secret);
  await page.context().addCookies([
    {
      name: "rk_session",
      value: encodeURIComponent(token + "." + signature),
      url: "http://localhost:4173",
      httpOnly: true,
    },
  ]);
  return {
    showsAge: () => db.user.update({ where: { id }, data: { ageVerifiedAt: new Date(), ageCheckTier: "face" } }),
    earns: (achievementId: string) => db.playerAchievement.create({ data: { userId: id, achievementId } }),
    /** Each time Ruken noted that they had the game open, and whether they looked at it. */
    beats: async () =>
      (await db.playBeat.findMany({ where: { session: { userId: id } }, select: { attentive: true } })).map(
        ({ attentive }) => attentive,
      ),
    reports: () => db.gameReport.findMany({ where: { userId: id }, select: { reason: true, note: true } }),
    bought: () =>
      db.extraPurchase.findMany({
        where: { userId: id },
        select: { priceCents: true, extra: { select: { code: true } } },
      }),
    /** What brought their plays, and how a clip did in the feed on its last day. */
    brought: async () =>
      (await db.playCame.findMany({ where: { session: { userId: id } }, select: { source: true } })).map(
        ({ source }) => source,
      ),
    clipDay: (clip: string) => db.clipDay.findFirstOrThrow({ where: { clip }, orderBy: { day: "desc" } }),
    async event() {
      const { id: signalId } = await db.gameSignal.findFirstOrThrow({
        where: { kind: "event", code: "level-3-done", game: { slug: "test-store-frog" } },
      });
      await db.playerEvent.create({ data: { signalId, userId: id, day: new Date("2026-12-01"), times: 1 } });
    },
    async signals() {
      const [stats, events] = await Promise.all([
        db.playerStat.findMany({ where: { userId: id } }),
        db.playerEvent.findMany({ where: { userId: id } }),
      ]);
      return { stats: stats.map(({ best }) => best), events: events.map(({ times }) => times) };
    },
    async cleanup() {
      try {
        await db.playerStat.deleteMany({ where: { userId: id } });
        await db.playerEvent.deleteMany({ where: { userId: id } });
        await db.playerAchievement.deleteMany({ where: { userId: id } });
        await db.session.deleteMany({ where: { userId: id } });
      } finally {
        await db.$disconnect();
      }
    },
  };
}
