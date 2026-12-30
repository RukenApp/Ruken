import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { splitStarts } from "../../../src/features/money/split.ts";
import { creatorMonth } from "../../support/creator-statement.ts";
import { openApp, pageRoot } from "../../support/phone.ts";
import { studio } from "../../support/studio.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";
import { twoPeople } from "./two-people.ts";

// What a maker or a creator settles about their money without anybody else.

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

test("a maker with a bank and a wallet picks which one is paid", async ({ page }, info) => {
  const { db, id: userId, finish } = await studio(page, info, "762"),
    paid = page.locator("[data-pay]");
  try {
    const address = "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed",
      hour = 3_600_000;
    await db.payoutWay.create({
      data: {
        userId,
        kind: "bank",
        token: "fake-bank-4410",
        last4: "4410",
        country: "US",
        addedAt: new Date(Date.now() - 2 * hour),
      },
    });
    await db.payoutWay.create({
      data: { userId, kind: "usdc", address, network: "Base", last4: "eAed", addedAt: new Date(Date.now() - hour) },
    });
    await db.payoutPerson.create({
      data: { userId, check: "passed", checkAt: new Date(), tax: "done", taxWhere: "us" },
    });
    const bank = page.getByRole("radio", { name: /^Cash/ }),
      wallet = page.getByRole("radio", { name: /^USDC/ });
    await openApp(page, "/studio/money/pay");
    await waitForState(pageRoot(page), "ready");
    // The one they added last is paid.
    await expect(wallet).toBeChecked();
    await bank.click();
    await expect(paid).toContainText("Cash to your bank, ending 4410");
    await checkPage(page);
    // Saving changes where money goes, so the page asks who they are first.
    await button(page, "Save").click();
    await page.getByLabel("Your password").fill("eight123");
    await page.getByRole("dialog").getByRole("button", { name: "Save", exact: true }).click();
    await waitForState(paid, "saved");
    await expect(paid.getByRole("status")).toContainText("Saved. We pay you this way from");
    await checkPage(page);
    await openApp(page, "/studio/money/pay");
    await expect(bank).toBeChecked();
    // Both are still there, and nothing of either is in the address.
    expect(new Set((await db.payoutWay.findMany({ where: { userId } })).map(({ last4 }) => last4))).toEqual(
      new Set(["4410", "eAed"]),
    );
    expect(page.url()).not.toMatch(/4410|eAed/);
  } finally {
    await db.payoutWay.deleteMany({ where: { userId } });
    await db.payoutPerson.deleteMany({ where: { userId } });
    await finish();
  }
});

test("a maker who shares with nobody turns the creator pool on by themselves, and off again", async ({
  page,
  browser,
}, info) => {
  const { db, maker, on, finish } = await twoPeople(browser, page, info, "763");
  try {
    const studio = await on(maker),
      pool = studio.locator("section[data-pool]"),
      percent = (value: string) => studio.locator(".rk-chip").filter({ hasText: new RegExp(`^${value}$`) });
    const fromPeriod = splitStarts(Date.now()),
      save = async () => {
        const saved = studio.waitForResponse(
          answer => answer.request().method() === "POST" && answer.url().endsWith("/creators"),
        );
        await button(studio, "Save").click();
        expect((await saved).ok()).toBe(true);
        await waitForState(pageRoot(studio), "ready");
        await waitForState(pool, "ready");
      };
    await openApp(studio, "/studio/money/creators");
    await waitForState(pool, "ready");
    await expect(pool).toHaveAttribute("data-pool", "off");
    await expect(button(studio, "Save")).toBeDisabled();
    await percent("5%").click();
    // Nobody shares the money, so nobody else has to say yes.
    await expect(pool).not.toContainText("Everyone who shares the money");
    await checkPage(studio);
    await save();
    await expect(pool).toContainText("5% of what your games make · Fan clips 70% · streams 30%");
    expect(await db.poolVersion.findMany({ where: { studioUserId: maker } })).toMatchObject([
      { percent: 5, clips: 70, fromPeriod },
    ]);
    expect(await db.shareAsk.count({ where: { studioUserId: maker, state: "open" } })).toBe(0);

    await percent("Off").click();
    await save();
    await expect(pool).not.toContainText("5% of what your games make");
    await expect(pool).toHaveAttribute("data-pool", "off");
    await checkPage(studio);
  } finally {
    await finish();
  }
});

test("a maker copies the link that brings them fans, and finds every other way to share it", async ({
  page,
  browser,
}, info) => {
  const { db, maker, on, finish } = await twoPeople(browser, page, info, "764");
  try {
    await db.game.updateMany({ where: { makerUserId: maker }, data: { releasedAt: new Date("2026-01-10T12:00:00Z") } });
    const game = await db.game.findFirstOrThrow({ where: { makerUserId: maker } }),
      phone = await on(maker),
      card = phone.getByRole("dialog");
    await db.$transaction(async tx => {
      const pull = await tx.gamePull.create({
        data: {
          id: crypto.randomUUID(),
          gameId: game.id,
          commitSha: "a".repeat(40),
          fileCount: 1,
          totalBytes: 10n,
          connectHosts: [],
          pulledAt: new Date(),
        },
      });
      await tx.game.update({ where: { id: game.id }, data: { state: "live", livePullId: pull.id } });
    });
    const link = info.project.use.baseURL + "/join/@" + maker,
      copied = phone.locator("body");
    await phone.addInitScript(() =>
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: async (text: string) => {
            document.body.dataset.copied = text;
          },
        },
      }),
    );
    await openApp(phone, "/studio/money/fans");
    await waitForState(phone.locator("[data-fans]"), "ready");
    await phone.locator("[data-link]").getByRole("button", { name: "Copy link" }).click();
    await expect(copied).toHaveAttribute("data-copied", link);
    await button(phone, "Share your link").press("Enter");
    await expect(card).toBeVisible();
    // It is nothing to send to a friend on Ruken.
    await expect(card).not.toContainText("friends");
    await checkPage(phone);
    await card.getByRole("button", { name: "More ways" }).click();
    await card.getByRole("button", { name: "QR code" }).click();
    await expect(card.getByRole("img")).toBeVisible();
    await checkPage(phone);
    await phone.keyboard.press("Escape");
    await expect(card).toHaveCount(0);
    await expect(button(phone, "Share your link")).toBeFocused();
  } finally {
    await db.game.updateMany({
      where: { makerUserId: maker },
      data: { state: "thrown_away", livePullId: null, makerUserId: "ruken-custodian" },
    });
    await finish();
  }
});

test("a creator saves a month of what they earned as a file", async ({ page, browser }, info) => {
  const { db, leo, maker, on, finish } = await twoPeople(browser, page, info, "765");
  try {
    const game = await db.game.findFirstOrThrow({ where: { makerUserId: maker } }),
      id = await creatorMonth(db, leo, null, maker, game.id);
    const { period } = await db.creatorStatement.findUniqueOrThrow({ where: { id } }),
      phone = await on(leo),
      month = phone.locator("[data-earned=month]");
    await openApp(phone, "/studio/creator/earned/" + period);
    await waitForState(month, "ready");
    // The first try is lost on its way, and the page says so.
    await phone.route("**/earned/*/file", route => route.abort("internetdisconnected"), { times: 1 });
    await button(phone, "Save as a file").click();
    await waitForState(month, "failed");
    await checkPage(phone);
    const [download] = await Promise.all([
      phone.waitForEvent("download"),
      month.getByRole("button", { name: /Save as a file/ }).click(),
    ]);
    expect(download.suggestedFilename()).toContain(period);
    const file = readFileSync(await download.path(), "utf8");
    expect(file).toContain("Lantern Frog");
    expect(file).toContain("18.00");
    // Nobody else gets it, the maker whose game it is included.
    expect((await (await on(maker)).request.get(`/studio/creator/earned/${period}/file`)).status()).toBe(404);
  } finally {
    await finish();
  }
});
