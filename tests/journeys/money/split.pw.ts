import { expect, test } from "@playwright/test";
import { accountFixture } from "../../support/accounts.ts";
import { openApp } from "../../support/phone.ts";
import { checkPage } from "../inbox/check-page.ts";

// The public split page, for someone who is signed out (slice 10, section 4.4).

test("anyone sees shares and no amounts", async ({ page }, info) => {
  const { db, cleanup } = accountFixture(page, info, "828"),
    run = crypto.randomUUID().replaceAll("-", "").slice(0, 12);
  const [maker, leo, kit] = ["m" + run, "l" + run, "k" + run],
    people = [maker, leo, kit];
  const publicId = [...run]
      .slice(0, 10)
      .map(digit => "abcdefghijklmnop"[parseInt(digit, 16)])
      .join(""),
    at = new Date("2026-01-10T12:00:00Z");
  try {
    // Kit isn't 18 yet, so only friends see their name.
    for (const [id, name, adultOn] of [
      [maker, "Pixel Fern", "2020-01-01"],
      [leo, "Leo", "2020-01-01"],
      [kit, "Kit", "2090-01-01"],
    ] as const)
      await db.user.create({
        data: {
          id,
          name,
          email: id + "@test.ruken.invalid",
          adultOn: new Date(adultOn),
          makerPage: { create: { handle: id, name, listed: true } },
        },
      });
    const { id: gameId } = await db.game.create({
      data: {
        publicId,
        slug: publicId,
        makerUserId: maker,
        name: "Lantern Frog",
        oneLine: "Hop across the pond.",
        playsOn: "phone_and_computer",
        repoFullName: "acme/game",
        ageRating: "age_12",
      },
    });
    // No page of a studio whose game isn't out.
    expect((await page.goto("/@" + maker + "/money"))?.status()).toBe(404);
    const pull = await db.gamePull.create({
      data: {
        id: crypto.randomUUID(),
        gameId,
        commitSha: "a".repeat(40),
        fileCount: 1,
        totalBytes: 10n,
        connectHosts: [],
        pulledAt: at,
      },
    });
    await db.game.update({ where: { id: gameId }, data: { state: "live", livePullId: pull.id, releasedAt: at } });
    const { id: askId } = await db.shareAsk.create({
      data: {
        studioUserId: maker,
        state: "agreed",
        askedAt: at,
        endedAt: at,
        parts: {
          create: [
            [maker, 50],
            [leo, 30],
            [kit, 20],
          ].map(([userId, percent]) => ({
            userId: userId as string,
            percent: percent as number,
            answer: "yes" as const,
            answeredAt: at,
          })),
        },
      },
    });
    await db.splitVersion.create({
      data: {
        studioUserId: maker,
        askId,
        fromPeriod: "2026-02",
        at,
        shares: {
          create: [
            { userId: maker, percent: 50 },
            { userId: leo, percent: 30 },
            { userId: kit, percent: 20 },
          ],
        },
      },
    });

    await openApp(page, "/@" + maker + "/money");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("How Pixel Fern's money is shared");
    await expect(page.locator("[data-inside] li")).toHaveText(["Pixel Fern50%", "Leo30%", "A team member20%"]);
    await expect(page.locator("[data-split]")).not.toContainText("$");
    await checkPage(page);
    // Neither the page nor what it is made from says who the third one is.
    const [html, data] = await Promise.all(
      ["/money", "/money/__data.json"].map(async end => (await page.request.get("/@" + maker + end)).text()),
    );
    for (const sent of [html!, data!]) {
      expect(sent).toContain("Pixel Fern");
      for (const secret of [kit, leo, '"Kit"', "@test.ruken.invalid"]) expect(sent).not.toContain(secret);
    }
    // Back goes to the studio's own page.
    await page.locator("[data-pad-back]").click();
    await expect(page).toHaveURL(url => url.pathname === "/@" + maker);
  } finally {
    await db.game.updateMany({
      where: { makerUserId: maker },
      data: { state: "thrown_away", livePullId: null, makerUserId: "ruken-custodian" },
    });
    await db.makerPage.updateMany({ where: { userId: { in: people } }, data: { listed: false } });
    await cleanup();
  }
});
