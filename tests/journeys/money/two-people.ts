import { createHmac } from "node:crypto";
import type { Browser, Page, TestInfo } from "@playwright/test";
import { accountFixture, secret } from "../../support/accounts.ts";

/** A maker with a game, and Leo, who never made one. An ask is never deleted, so its people stay, with ids of this run and signed out. */
export async function twoPeople(browser: Browser, page: Page, info: TestInfo, area: string) {
  const { db, cleanup } = accountFixture(page, info, area),
    base = info.project.use.baseURL!,
    run = crypto.randomUUID().replaceAll("-", "").slice(0, 12);
  const [maker, leo] = ["m" + run, "l" + run],
    contexts: Awaited<ReturnType<Browser["newContext"]>>[] = [];
  for (const [id, name] of [
    [maker, "Pixel Fern"],
    [leo, "Leo"],
  ] as const)
    await db.user.create({
      data: {
        id,
        name,
        email: id + "@test.ruken.invalid",
        adultOn: new Date("2020-01-01"),
        makerPage: { create: { handle: id, name, listed: true } },
      },
    });
  // A game's own address has only these letters.
  const publicId = [...run]
    .slice(0, 10)
    .map(digit => "abcdefghijklmnop"[parseInt(digit, 16)])
    .join("");
  await db.game.create({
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
  return {
    db,
    maker,
    leo,
    async on(userId: string) {
      const token = crypto.randomUUID(),
        context = await browser.newContext({ ...info.project.use });
      contexts.push(context);
      await db.session.create({ data: { userId, token, expiresAt: new Date(Date.now() + 3600_000) } });
      await context.addCookies([
        {
          name: "rk_session",
          url: base,
          value: encodeURIComponent(token + "." + createHmac("sha256", secret).update(token).digest("base64")),
        },
      ]);
      return context.newPage();
    },
    async finish() {
      for (const context of contexts) await context.close();
      await db.game.deleteMany({ where: { makerUserId: maker } });
      await db.session.deleteMany({ where: { userId: { in: [maker, leo] } } });
      await db.makerPage.updateMany({ where: { userId: { in: [maker, leo] } }, data: { listed: false } });
      await cleanup();
    },
  };
}
