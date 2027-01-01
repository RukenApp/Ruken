// Ruken as ruken.io shows it (docs/smaller-ruken.md). Every other journey sees the hidden features too.
import { expect, test, type Page } from "@playwright/test";
import { AS_LIVE_COOKIE } from "../../src/lib/hidden.ts";
import { words } from "../../src/lib/words/en.ts";
import { TERMS_VERSION } from "../../src/features/accounts/terms.ts";
import { words as agreeWords } from "../../src/lib/words/agree/en.ts";
import { words as emailWords } from "../../src/lib/words/email/en.ts";
import { accountFixture, somewhereElse } from "../support/accounts.ts";
import { layoutProblems } from "../support/layout.ts";
import { openApp } from "../support/phone.ts";
import { settingsFixture } from "../support/settings.ts";
import { waitForState } from "../support/wait.ts";
import { words as gamePage } from "../../src/lib/words/gamepage/en.ts";
import { words as askToPlay } from "../../src/lib/words/asktoplay/en.ts";
import { words as makerWords } from "../../src/lib/words/maker/en.ts";

const w = words.gettingIn,
  by = emailWords.gettingIn;
const field = (page: Page, name: string) => page.getByLabel(name).and(page.locator("input"));
async function pick(page: Page, label: string | RegExp, choice: string) {
  await page.getByRole("dialog").getByRole("button", { name: label, exact: true }).click();
  await page.getByRole("searchbox").fill(choice);
  await page.locator(".choice").filter({ hasText: choice }).first().click();
}

test.beforeEach(async ({ page, baseURL }) => {
  await page.context().addCookies([{ name: AS_LIVE_COOKIE, value: "1", url: baseURL! }]);
  await somewhereElse(page);
});

test("on ruken.io someone joins and signs in with an email, and nothing asks for a phone number", async ({
  page,
}, info) => {
  const { db, phone, readCode, button, state, cleanup } = accountFixture(page, info, "840");
  const email = `river${phone.slice(1)}@example.com`;
  try {
    await openApp(page, "/sign-up?next=%2Fsearch%3Fq%3Dorbit");
    await expect(page.getByLabel(words.field.phone, { exact: true })).toHaveCount(0);
    await expect(page.getByRole("group", { name: emailWords.way })).toHaveCount(0);
    await field(page, words.field.email).fill(email);
    await field(page, w.pickPassword).fill("eight123");
    await pick(page, words.field.month, "March");
    await pick(page, words.field.day, "14");
    await pick(page, words.field.year, "1990");
    await pick(page, new RegExp("^" + emailWords.live), "United States");
    // The line above the button names it, and both pages open from it.
    const agrees = page.getByText("By pressing " + by.text);
    await expect(agrees).toHaveText(`By pressing ${by.text}, you agree to the Terms, and you've read Privacy.`);
    await expect(agrees.getByRole("link")).toHaveText([w.termsLink, w.privacy]);
    // Both are read at once, as the card may still be sliding up.
    const press = (await button(by.text).elementHandle())!;
    expect(
      await agrees.evaluate((line, b) => line.getBoundingClientRect().bottom <= b.getBoundingClientRect().top, press),
    ).toBe(true);
    await button(by.text).click();
    await state("code", "waiting");
    await field(page, emailWords.code.label).fill(await readCode(email));
    await state("name", "blank");
    await field(page, w.display).fill("River");
    await page.getByLabel(w.address).fill("live" + phone.slice(-2));
    await button(w.next).click();
    await state("about", "blank");
    await pick(page, /^State/, "Texas");
    await button(w.done).click();
    await expect(page).toHaveURL("/search?q=orbit");
    expect(await db.user.findUniqueOrThrow({ where: { email } })).toMatchObject({
      phoneNumber: null,
      termsVersion: TERMS_VERSION,
      termsAgreedAt: expect.any(Date),
    });

    await page.context().clearCookies({ name: "rk_session" });
    await openApp(page, "/sign-in?next=%2Ffeed");
    await field(page, words.field.email).fill(email);
    await field(page, w.password).fill("eight123");
    await button(w.signIn).click();
    await expect(page).toHaveURL(/\/feed$/);
  } finally {
    await db.makerPage.deleteMany({ where: { user: { email } } });
    await db.user.deleteMany({ where: { email } });
    await cleanup();
  }
});

test("on ruken.io a closed country is told so, and no address is kept", async ({ page }, info) => {
  const { db, phone, button, state, cleanup } = accountFixture(page, info, "843");
  const email = `reed${phone.slice(1)}@example.com`;
  try {
    await openApp(page, "/sign-up");
    await field(page, words.field.email).fill(email);
    await pick(page, new RegExp("^" + emailWords.live), "Singapore");
    await button(by.text).click();
    await state("nocountry", "country-closed");
    await expect(button(w.tell)).toHaveCount(0);
    await expect(button(w.clips)).toHaveCount(1);
    expect(await layoutProblems(page)).toEqual([]);
    const asked = await page.evaluate(
      body =>
        fetch("/api/accounts/country-waitlist", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body,
        }).then(answer => answer.status),
      JSON.stringify({ countryCode: "SG", email }),
    );
    expect(asked).toBe(404);
    expect(await db.countryWaitlist.count({ where: { email } })).toBe(0);
    await button(w.clips).click();
    await expect(page.getByRole("dialog", { name: w.title.nocountry })).toHaveCount(0);
  } finally {
    await db.countryWaitlist.deleteMany({ where: { email } });
    await cleanup();
  }
});

test("on ruken.io someone who joined with a phone gets in with it, adds an email and signs in with that", async ({
  page,
}, info) => {
  const { phone, password, readCode, text, button, finish } = await settingsFixture(page, info, "841");
  const email = `dana${phone.slice(1)}@example.com`;
  try {
    await page.context().clearCookies({ name: "rk_session" });
    await openApp(page, "/sign-in?next=%2Ffeed");
    await button(emailWords.byPhone).click();
    await page.getByLabel(words.field.phone, { exact: true }).fill(phone);
    await field(page, w.password).fill(password);
    await button(w.signIn).click();
    await expect(page).toHaveURL(/\/settings\/email$/);
    await expect(page.getByText(emailWords.settings.whyNow)).toBeVisible();
    await field(page, w.yourPassword).fill(password);
    await button(w.next).click();
    await field(page, emailWords.settings.field).fill(email);
    await button(by.text).click();
    await waitForState(page.locator('[data-settings="confirm"]'), "code");
    await field(page, emailWords.code.label).fill(await readCode(email));
    await button(words.code.check).click();
    await waitForState(page.locator("form[data-settings]"), "saved");
    expect((await text())?.body).toBeUndefined();

    await page.context().clearCookies({ name: "rk_session" });
    await openApp(page, "/sign-in?next=%2Ffeed");
    await field(page, words.field.email).fill(email);
    await field(page, w.password).fill(password);
    await button(w.signIn).click();
    // They joined before the Terms were finished, so Ruken opens on the question.
    await expect(page).toHaveURL(/\/agree$/);
    await page.getByRole("button", { name: agreeWords.yes }).click();
    await expect(page).toHaveURL(/\/feed$/);
  } finally {
    await finish();
  }
});

test("on ruken.io a hidden page leads to the nearest one that is there, and every page left fits", async ({
  page,
}, info) => {
  const { db, id, finish } = await settingsFixture(page, info, "842");
  try {
    // Someone who joined before the Terms were finished is asked to agree, once.
    // Settings and the Terms open without a yes, and any other page asks first and comes back to it after.
    for (const path of ["/settings", "/terms"]) {
      await openApp(page, path);
      await expect(page).toHaveURL(new RegExp(path + "$"));
    }
    await openApp(page, "/search?q=orbit");
    await expect(page).toHaveURL("/agree?next=%2Fsearch%3Fq%3Dorbit");
    expect(await layoutProblems(page)).toEqual([]);
    await page.getByRole("button", { name: agreeWords.yes }).click();
    await expect(page).toHaveURL("/search?q=orbit");
    await openApp(page, "/feed");
    // Then Ruken opens on the ask for an email for someone who has only a phone number, and goes on without one.
    await expect(page).toHaveURL(/\/settings\/email$/);
    expect(await db.user.findUniqueOrThrow({ where: { id } })).toMatchObject({ termsVersion: TERMS_VERSION });
    await openApp(page, "/agree");
    await openApp(page, "/feed");
    await expect(page).toHaveURL(/\/settings\/email$/);
    await openApp(page, "/me");
    await expect(page).toHaveURL(/\/me$/);
    await db.user.update({ where: { id }, data: { emailVerified: true } });
    for (const [from, to] of [
      ["/feed/followed", "/feed"],
      ["/g/test-orbit-hop/talks", "/g/test-orbit-hop"],
      ["/g/test-orbit-hop/reviews", "/g/test-orbit-hop"],
      ["/g/test-orbit-hop/store", "/g/test-orbit-hop"],
      ["/me/owned", "/me"],
      ["/settings/phone", "/settings/email"],
      ["/apps", "/feed"],
      ["/how-makers-are-paid", "/for-makers"],
    ] as const) {
      await page.goto(from);
      await expect(page).toHaveURL(new RegExp(to.replaceAll("/", "\\/") + "$"));
    }
    expect((await page.request.get("/api/games/test-orbit-hop/talks")).status()).toBe(404);
    const links = new Map<string, string>();
    for (const path of [
      "/feed",
      "/g/test-orbit-hop",
      "/me",
      "/settings",
      "/inbox",
      "/search",
      "/help",
      "/help/topic/safety",
      "/help/topic/making",
      "/help/topic/playing",
      "/me/games",
      "/rules",
      "/for-makers",
    ]) {
      await openApp(page, path);
      expect(await layoutProblems(page), path).toEqual([]);
      for (const link of await page.locator('a[href^="/"]').evaluateAll(all => all.map(a => a.getAttribute("href")!)))
        links.set(link.split("#")[0]!, path);
    }
    // Nor does what a search result says about a topic.
    await page.goto("/help/topic/signing-in");
    await expect(page.locator('meta[name="description"]')).not.toHaveAttribute("content", /phone|number/i);
    // Nothing left in sight leads to something hidden, or to nothing.
    for (const [link, from] of links) {
      const answer = await page.request.get(link, { maxRedirects: 0 });
      expect(answer.status(), `${link}, on ${from}`).toBe(200);
    }
    await openApp(page, "/settings/emails");
    await expect(page.getByRole("switch")).toHaveCount(3);
    await openApp(page, "/feed");
    await expect(page.getByRole("tab")).toHaveCount(0);
    // Where the buttons are in a row, each round one is level with the next and has its word or count under it.
    const rail = await page
      .locator(".rail")
      .first()
      .evaluate(el => ({
        row: getComputedStyle(el).flexDirection === "row",
        tops: [...el.querySelectorAll(".round")].map(one => Math.round(one.getBoundingClientRect().top)),
        bare: [...el.children].filter(one => !one.querySelector(".count")).length,
      }));
    if (rail.row) expect(rail).toEqual({ ...rail, tops: rail.tops.map(() => rail.tops[0]), bare: 0 });
  } finally {
    await finish();
  }
});

test("on ruken.io a player wishlists a game that isn't out, playtests it, and plays it the moment it comes out", async ({
  page,
  browser,
  baseURL,
}, info) => {
  const { db, id, finish } = await settingsFixture(page, info, "844");
  const studioPage = await browser.newPage({ viewport: page.viewportSize(), baseURL });
  await studioPage.context().addCookies([{ name: AS_LIVE_COOKIE, value: "1", url: baseURL! }]);
  const maker = await settingsFixture(studioPage, info, "845");
  const n = askToPlay,
    m = makerWords.playtest,
    publicId = Array.from(
      crypto.getRandomValues(new Uint8Array(10)),
      x => "abcdefghijklmnopqrstuvwxyz234567"[x % 32],
    ).join(""),
    slug = "early-" + publicId;
  const button = (on: Page, name: string) => on.getByRole("button", { name, exact: true });
  const fits = async (on: Page) => expect(await layoutProblems(on)).toEqual([]);
  try {
    for (const [who, name] of [
      [id, "Dana"],
      [maker.id, "Fern"],
    ] as const) {
      await db.user.update({ where: { id: who }, data: { emailVerified: true, termsVersion: TERMS_VERSION } });
      await db.makerPage.create({ data: { userId: who, name, handle: "early-" + who.slice(0, 8), listed: true } });
    }
    const { id: gameId } = await db.game.create({
      data: {
        makerUserId: maker.id,
        slug,
        publicId,
        name: "Fern Hollow",
        oneLine: "Grow a quiet wood.",
        playsOn: "phone_and_computer",
        repoFullName: "preview-maker/game",
        ageRating: "age_3",
        playtestAsking: true,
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
        pulledAt: new Date(),
      },
    });
    await db.game.update({
      where: { id: gameId },
      data: { state: "live", livePullId: pull.id, releasedAt: new Date(Date.now() + 5 * 86_400_000) },
    });
    const comesOut = (at: number) =>
      db.game.update({ where: { id: gameId }, data: { releasedAt: new Date(Date.now() + at) } });
    // Out since they opened the page, and pressed too late: Play takes the place of Wishlist.
    await openApp(page, "/g/" + slug);
    await expect(button(page, words.play.wishlist)).toBeVisible();
    await comesOut(-1000);
    await button(page, words.play.wishlist).click();
    await expect(button(page, words.play.play)).toBeVisible();
    await expect(page.locator(".toast[data-state=failed]")).toHaveCount(0);
    await comesOut(5 * 86_400_000);
    await openApp(page, "/g/" + slug);
    await expect(page.getByText(/^Comes out /)).toBeVisible();
    await expect(page.getByText("Released", { exact: true })).toHaveCount(0);
    await expect(button(page, words.play.play)).toHaveCount(0);
    await fits(page);
    await button(page, words.play.wishlist).click();
    await expect(button(page, words.play.wishlisted)).toBeVisible();
    await button(page, n.ask).click();
    await expect(page.getByText(n.asked)).toBeVisible();
    await fits(page);

    await openApp(studioPage, "/make/" + slug);
    await expect(studioPage.getByText(makerWords.rooms.askers("1", 1))).toBeVisible();
    await fits(studioPage);
    await openApp(studioPage, "/make/" + slug + "/playtesters");
    await fits(studioPage);
    await button(studioPage, m.yes("Dana")).click();
    await expect(studioPage.getByText(m.let("Dana"))).toBeVisible();
    await button(studioPage, m.invite).click();
    await expect(studioPage.getByRole("dialog").locator("code")).toHaveText(/^ruken\.io\/p\/[\w-]{22}$/);
    // Friends are out of sight, so nothing asks a maker to invite them.
    await expect(studioPage.getByText(m.friends)).toHaveCount(0);
    await fits(studioPage);

    await openApp(page, "/me/games");
    for (const tab of ["Wishlist", "Playtests"]) {
      await page.getByRole("tab", { name: tab }).click();
      await expect(page.getByText("Fern Hollow").first()).toBeVisible();
      await fits(page);
    }
    await openApp(page, "/g/" + slug);
    await expect(page.getByText(n.picked)).toBeVisible();
    await expect(button(page, words.play.startPlaytesting)).toBeVisible();
    await fits(page);

    await comesOut(4000);
    await openApp(page, "/g/" + slug);
    await expect(button(page, words.play.play)).toBeVisible();
    await expect(page.getByText(gamePage.outNow)).toBeVisible();
    await expect(button(page, n.ask)).toHaveCount(0);
    await openApp(studioPage, "/make/" + slug + "/playtesters");
    await expect(studioPage).toHaveURL("/make/" + slug);
    await expect(studioPage.getByText(makerWords.rooms.testers)).toHaveCount(0);
  } finally {
    await db.wishlist.deleteMany({ where: { game: { slug } } });
    await db.playtester.deleteMany({ where: { game: { slug } } });
    await db.playtestLink.deleteMany({ where: { game: { slug } } });
    await db.game.updateMany({
      where: { slug },
      data: { state: "thrown_away", livePullId: null, makerUserId: "seed-maker-pixel" },
    });
    await studioPage.close();
    await maker.finish();
    await finish();
  }
});
