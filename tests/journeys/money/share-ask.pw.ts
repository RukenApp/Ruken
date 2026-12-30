import { createHmac } from "node:crypto";
import { expect, test, type Browser, type Page, type TestInfo } from "@playwright/test";
import { accountFixture, secret } from "../../support/accounts.ts";
import { openApp, pageRoot } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

// Asking is Unit D3's, so the ask is written straight to the database here (slice 10, section 5.2).

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const isAt = (page: Page, at: string) => expect(page.locator("[data-ask]")).toHaveAttribute("data-ask", at);
const newId = () => "s" + crypto.randomUUID().replaceAll("-", "").slice(0, 23);

/** A maker with a game, who asked Leo to share, 60 and 40. An ask is never deleted, so its people stay, with ids of this run and signed out. */
async function anAsk(browser: Browser, page: Page, info: TestInfo, area: string) {
  const { db, cleanup } = accountFixture(page, info, area),
    base = info.project.use.baseURL!,
    askedAt = new Date();
  const [maker, leo, id] = [newId(), newId(), newId()],
    contexts: Awaited<ReturnType<Browser["newContext"]>>[] = [];
  for (const [userId, name] of [
    [maker, "Pixel Fern"],
    [leo, "Leo"],
  ] as const)
    await db.user.create({
      data: { id: userId, name, email: userId + "@test.ruken.invalid", adultOn: new Date("2020-01-01") },
    });
  // Only someone whose page is up can be asked, and asked again.
  await db.makerPage.create({ data: { userId: leo, handle: leo.slice(0, 13), name: "Leo", listed: true } });
  // A game's own address has only these letters.
  const publicId = Array.from({ length: 10 }, () => "abcdefghij"[Math.floor(Math.random() * 10)]).join("");
  await db.game.create({ data: { publicId, slug: publicId, makerUserId: maker, name: "Lantern Frog" } });
  await db.shareAsk.create({
    data: {
      id,
      studioUserId: maker,
      askedAt,
      parts: {
        create: [
          { userId: maker, percent: 60, answer: "yes", answeredAt: askedAt },
          { userId: leo, percent: 40 },
        ],
      },
    },
  });
  return {
    db,
    id,
    maker,
    leo,
    path: "/studio/money/shares/" + id,
    /** One more device of theirs. */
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
      await db.makerPage.updateMany({ where: { userId: leo }, data: { listed: false } });
      await cleanup();
    },
  };
}

test("someone says no, is asked again a week later, and says yes on another device", async ({
  page,
  browser,
}, info) => {
  const { db, id, maker, leo, path, on, finish } = await anAsk(browser, page, info, "824");
  try {
    const [phone, tablet, asker] = [await on(leo), await on(leo), await on(maker)];
    for (const one of [phone, tablet]) {
      await openApp(one, path);
      await isAt(one, "mine-to-answer");
    }
    await expect(phone.getByRole("heading", { level: 1 })).toHaveText("Pixel Fern wants to change shares");
    await expect(phone.locator("[data-people] li")).toHaveText([
      "Pixel Fern100% → 60%now 100%, then 60%",
      "You (Leo)0% → 40%now 0%, then 40%",
    ]);
    await checkPage(phone);
    await button(phone, "No, keep it as it is").click();
    await isAt(phone, "no");
    await checkPage(phone);

    await openApp(asker, path);
    await expect(asker.getByRole("status")).toHaveText(
      /^Leo said no, so the old shares stay\. You can ask again on [A-Z][a-z]+ \d+\.$/,
    );
    await expect(button(asker, "Ask again")).toHaveCount(0);
    await checkPage(asker);
    // Their no is 9 days old now.
    await db.sharePart.updateMany({
      where: { askId: id, answer: "no" },
      data: { answeredAt: new Date(Date.now() - 9 * 24 * 3600_000) },
    });
    await openApp(asker, path);
    await expect(asker.getByRole("status")).toHaveText(
      "Leo said no, so the old shares stay. Talk to Leo, then ask again.",
    );
    await checkPage(asker);
    await button(asker, "Ask again").click();
    await expect(asker.locator("[data-waiting] li")).toHaveText(["You (Pixel Fern)Yes", "LeoWaiting"]);
    expect(await db.splitVersion.count({ where: { askId: id } })).toBe(0);

    // Their other device still shows the first question, and its yes is the last one.
    await button(tablet, "Yes, that's fine").click();
    await isAt(tablet, "agreed");
    await checkPage(tablet);
    // The first one still shows their no. It is told that everyone said yes since.
    await button(phone, "Change my answer").click();
    await button(phone, "No, keep it as it is").click();
    await isAt(phone, "agreed");
    await expect(phone.getByRole("alert")).toHaveText("This ask is over, so your answer can't change.");
    expect(
      await db.splitVersion.findMany({
        where: { askId: id },
        select: { shares: { orderBy: { percent: "asc" }, select: { userId: true, percent: true } } },
      }),
    ).toEqual([
      {
        shares: [
          { userId: leo, percent: 40 },
          { userId: maker, percent: 60 },
        ],
      },
    ]);
  } finally {
    await finish();
  }
});

test("an ask that is taken back is gone for the person who was asked", async ({ page, browser }, info) => {
  const { db, id, maker, leo, path, on, finish } = await anAsk(browser, page, info, "825");
  try {
    // Nobody else learns that there is an ask. Someone who is signed out may be in it, so they are asked to sign in.
    await page.goto(path);
    await expect(page).toHaveURL("/sign-in?next=" + encodeURIComponent(path));
    expect((await page.goto("/studio/money/shares/" + newId()))?.status()).toBe(404);

    const [asked, asker] = [await on(leo), await on(maker)];
    await openApp(asked, path);
    await openApp(asker, path);
    await button(asker, "Take it back").click();
    await isAt(asker, "taken-back");
    await checkPage(asker);
    await button(asked, "Yes, that's fine").click();
    await isAt(asked, "taken-back");
    await expect(asked.getByRole("status")).toHaveText("This ask is over. It changed nothing.");
    await checkPage(asked);
    // Nothing of theirs is on Money any more, so they go to Studio.
    await button(asked, "Back to Studio").click();
    await expect(asked).toHaveURL("/studio");
    expect((await asked.goto(path))?.status()).toBe(404);
    expect(await db.shareAsk.findUnique({ where: { id }, include: { split: true } })).toMatchObject({
      state: "taken_back",
      split: null,
    });
    await button(asker, "Back to Money").click();
    await expect(asker).toHaveURL("/studio/money");
    await waitForState(pageRoot(asker), "ready");
  } finally {
    await finish();
  }
});
