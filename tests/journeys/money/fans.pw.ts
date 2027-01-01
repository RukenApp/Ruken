import { createHmac } from "node:crypto";
import { expect, test, type Browser, type Page, type TestInfo } from "@playwright/test";
import { hashPassword } from "better-auth/crypto";
import { words } from "../../../src/lib/words/en.ts";
import { words as joining } from "../../../src/lib/words/joining/en.ts";
import { accountFixture, secret } from "../../support/accounts.ts";
import { openApp, pageRoot } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

// Bring a fan: from a maker's own link to a membership, and what that maker sees of it (slice 10, section 5.3).

const password = "eight123";
/** A maker with a game out, and someone with a password. Who brought whom is kept for good, so both stay, with ids of this run and signed out. */
async function makerAndFan(browser: Browser, page: Page, info: TestInfo, area: string) {
  const { db, phone, button, state, cleanup } = accountFixture(page, info, area),
    base = info.project.use.baseURL!,
    run = crypto.randomUUID().replaceAll("-", "").slice(0, 12);
  const [maker, fan] = ["m" + run, "f" + run],
    at = new Date("2026-01-10T12:00:00Z"),
    contexts: Awaited<ReturnType<Browser["newContext"]>>[] = [];
  await db.user.create({
    data: {
      id: maker,
      name: "Private name",
      email: maker + "@test.ruken.invalid",
      adultOn: new Date("2020-01-01"),
      makerPage: { create: { handle: maker, name: "Pixel Fern", listed: true } },
    },
  });
  await db.user.create({
    data: {
      id: fan,
      name: "Dana",
      email: fan + "@test.ruken.invalid",
      phoneNumber: phone,
      phoneNumberVerified: true,
      adultOn: new Date("2020-01-01"),
      accounts: { create: { providerId: "credential", accountId: fan, password: await hashPassword(password) } },
    },
  });
  // A game's own address has only these letters.
  const publicId = [...run]
    .slice(0, 10)
    .map(digit => "abcdefghijklmnop"[parseInt(digit, 16)])
    .join("");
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
  return {
    db,
    maker,
    fan,
    phone,
    button,
    state,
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
      await db.game.updateMany({
        where: { makerUserId: maker },
        data: { state: "thrown_away", livePullId: null, makerUserId: "ruken-custodian" },
      });
      await db.session.deleteMany({ where: { userId: { in: [maker, fan] } } });
      await db.makerPage.updateMany({ where: { userId: maker }, data: { listed: false } });
      await db.user.updateMany({ where: { id: fan }, data: { phoneNumber: null, phoneNumberVerified: false } });
      await cleanup();
    },
  };
}

test("a fan joins from a maker's link and the maker sees one more", async ({ page, browser }, info) => {
  const { db, maker, fan, phone, button, state, on, finish } = await makerAndFan(browser, page, info, "829");
  try {
    const studio = await on(maker),
      fans = studio.locator("[data-fans]"),
      link = "/join/@" + maker,
      screen = page.locator("[data-join]");
    // From the Studio's home, over Money.
    await openApp(studio, "/studio");
    await studio.locator('[data-money="row"]').click();
    await waitForState(studio.locator('[data-money="page"]'), "nothing");
    await waitForState(pageRoot(studio), "ready");
    await expect(fans).toHaveAttribute("data-fans", "none");
    await checkPage(studio);
    await fans.getByRole("button", { name: "Your link", exact: true }).click();
    await expect(studio).toHaveURL("/studio/money/fans");
    await waitForState(pageRoot(studio), "ready");
    await expect(fans).toHaveAttribute("data-fans", "none");
    await expect(fans).toContainText("ruken.io" + link);
    await checkPage(studio);

    // Typed without the @, the link still finds its maker.
    await openApp(page, "/join/" + maker + "?next=%2Ffeed");
    await expect(page).toHaveURL(link + "?next=%2Ffeed");
    await waitForState(screen, "signed-out");
    const line = screen.getByText("You're joining from Pixel Fern's link.", { exact: true });
    await expect(line).toBeVisible();
    await expect(screen).toContainText(
      "half of what you add to the makers' pool goes to Pixel Fern for 12 months. It costs you nothing extra.",
    );
    await checkPage(page);
    await screen.getByRole("button", { name: joining.free, exact: true }).click();
    await button(words.common.signIn).click();
    await state("signin", "blank");
    await page.getByLabel(words.field.phone, { exact: true }).fill(phone);
    await page.getByLabel(words.gettingIn.password).and(page.locator("input")).fill(password);
    await button(words.gettingIn.signIn).click();
    // The maker is still in the address after they sign in, and nowhere else.
    await waitForState(screen, "pick");
    await expect(page).toHaveURL(link + "?next=%2Ffeed");
    await expect(line).toBeVisible();
    expect((await page.context().cookies()).filter(({ value }) => value.includes(maker))).toEqual([]);
    await screen.getByRole("button", { name: joining.free, exact: true }).click();
    await waitForState(screen, "done");
    await expect(page).toHaveURL("/join/done?next=%2Ffeed");
    expect(await db.membershipStart.findMany({ where: { userId: fan }, select: { broughtByUserId: true } })).toEqual([
      { broughtByUserId: maker },
    ]);

    await openApp(studio, "/studio/money/fans");
    await expect(fans).toHaveAttribute("data-fans", "some");
    await expect(fans.locator("[data-brought]")).toContainText("1 fan · joined from your link");
    await checkPage(studio);
    // How many, and never who.
    const [html, data] = await Promise.all(
      ["", "/__data.json"].map(async end => (await studio.request.get("/studio/money/fans" + end)).text()),
    );
    for (const sent of [html!, data!]) for (const secret of [fan, "Dana"]) expect(sent).not.toContain(secret);
    await studio.getByRole("link", { name: "Back to Money", exact: true }).click();
    await expect(studio.locator('[data-money="page"] [data-fans]')).toContainText(/Fans you brought\s*1\s*Your link/);
  } finally {
    await finish();
  }
});

test("someone who was a member already doesn't count", async ({ page, browser }, info) => {
  const { db, maker, fan, on, finish } = await makerAndFan(browser, page, info, "830");
  try {
    const [studio, member] = [await on(maker), await on(fan)],
      screen = member.locator("[data-join]"),
      free = screen.getByRole("button", { name: joining.free, exact: true });
    await openApp(member, "/join");
    await free.click();
    await waitForState(screen, "done");
    await db.premiumMembership.update({ where: { userId: fan }, data: { state: "ended" } });
    // They come back from the link. The page promises the maker nothing, because nothing would go to them.
    await openApp(member, "/join/@" + maker);
    await waitForState(screen, "pick");
    await expect(screen).not.toContainText("Pixel Fern");
    await free.click();
    await waitForState(screen, "done");
    expect(await db.membershipStart.findMany({ where: { userId: fan }, select: { broughtByUserId: true } })).toEqual([
      { broughtByUserId: null },
      { broughtByUserId: null },
    ]);
    await openApp(studio, "/studio/money/fans");
    await expect(studio.locator("[data-fans]")).toHaveAttribute("data-fans", "none");
  } finally {
    await finish();
  }
});
