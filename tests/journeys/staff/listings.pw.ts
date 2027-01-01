// An extra, an achievement and a language that wait for a check, played or read, and answered by a checker (spec slice 9, section 6.3).
import { readFileSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { makeSignature } from "better-auth/crypto";
import { accountFixture, secret } from "../../support/accounts.ts";
import { GAMES_PORT } from "../../support/games-gate.ts";
import { openApp } from "../../support/phone.ts";
import { cardGivesFocusBack, passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

/** A game that says whether its clouds are open, and sends its achievement on a press. */
const GAME = `<!doctype html><html lang="en"><title>Clouds</title><script>${readFileSync("static/kit.js", "utf8")}</script>
  <button onclick="ruken.earn('dry-feet')">Finish</button>
  <script>ruken.onowned(codes => { document.body.dataset.sky = codes.includes("sky-levels") ? "open" : "shut"; });</script></html>`;

/** A checker, and a live game of somebody else's to put what waits in. The rows of an answer stay, so the game is thrown away and not deleted. */
async function fixture(page: Page, info: TestInfo, body = GAME) {
  const { db } = accountFixture(page, info, "504"),
    token = crypto.randomUUID(),
    userId = crypto.randomUUID(),
    at = new Date();
  const publicId = Array.from(
      crypto.getRandomValues(new Uint8Array(10)),
      n => "abcdefghijklmnopqrstuvwxyz234567"[n % 32],
    ).join(""),
    slug = "listing-" + publicId;
  await db.user.create({
    data: {
      id: userId,
      email: userId + "@test.ruken.invalid",
      name: "Reviewer",
      adultOn: new Date("1990-01-01"),
      sessions: { create: { token, expiresAt: new Date("2099-01-01") } },
    },
  });
  await page.context().addCookies([
    {
      name: "rk_session",
      value: encodeURIComponent(token + "." + (await makeSignature(token, secret))),
      url: "http://localhost:4173",
      httpOnly: true,
    },
  ]);
  await passStaffDoor(db, page.context(), userId, { token });
  const { id: gameId } = await db.game.create({
    data: {
      publicId,
      slug,
      name: "Clouds " + publicId,
      makerUserId: "seed-maker-pixel",
      oneLine: "Hop over the clouds.",
      ageRating: "age_7",
      repoFullName: "example/clouds",
      playsOn: "computer_only",
    },
  });
  await db.gamePull.create({
    data: {
      id: slug,
      gameId,
      pulledAt: at,
      commitSha: "a".repeat(40),
      fileCount: 1,
      totalBytes: 288,
      connectHosts: [],
    },
  });
  await db.game.update({
    where: { id: gameId },
    data: { state: "live", livePullId: slug, releasedAt: new Date("2099-01-01") },
  });
  await page.route(`http://localhost:${GAMES_PORT}/g-${publicId}/**`, route =>
    route.fulfill({ contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body }),
  );
  return {
    db,
    userId,
    gameId,
    name: (thing: string) => thing + " " + publicId,
    sent: { gameId, state: "waiting", version: 1, sentAt: at } as const,
    async close() {
      await db.extraDraft.deleteMany({ where: { gameId } });
      await db.achievementDraft.deleteMany({ where: { gameId } });
      await db.languageDraft.deleteMany({ where: { gameId } });
      await db.gameLanguage.deleteMany({ where: { gameId } });
      await db.game.update({ where: { id: gameId }, data: { state: "thrown_away", livePullId: null } });
      await takeOffStaff(db, userId);
      await db.session.deleteMany({ where: { token } });
      await db.$disconnect();
    },
  };
}
const staff = (page: Page) => page.locator(".staff"),
  session = (page: Page) => page.locator(".session");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
/** Presses "Let it in" and says yes on the card that asks once. */
async function letIn(page: Page) {
  const card = page.getByRole("dialog");
  await button(page, "Let it in").click();
  await expect(card).toContainText("Sure?");
  await checkPage(page);
  await card.getByRole("button", { name: "Let it in", exact: true }).click();
  return card;
}
/** From the queue to one that waits, and into the game. */
async function openAndPlay(page: Page, name: string, id: string) {
  await openApp(page, "/staff/games");
  await page.getByRole("button", { name: new RegExp(name) }).click();
  await expect(page).toHaveURL("/staff/store/" + id);
  await waitForState(staff(page), "ready");
  await pageHasSettled(page);
  await checkPage(page);
  // Nobody lets in what they haven't played.
  const card = page.getByRole("dialog");
  await cardGivesFocusBack(page, "Let it in");
  await button(page, "Let it in").click();
  await expect(card).toContainText("Play it yourself first. A person plays everything that gets in.");
  await expect(card.getByRole("button", { name: "Let it in", exact: true })).toHaveCount(0);
  await checkPage(page);
  await card.getByRole("button", { name: "Play it yourself", exact: true }).click();
  await waitForState(session(page), "ready");
  await checkPage(page);
  return session(page).locator("iframe").contentFrame().locator("body");
}
async function stopPlaying(page: Page) {
  await button(page, "Stop playing").click();
  await expect(session(page)).toHaveCount(0);
  await expect(button(page, "Play it yourself")).toBeFocused();
}

test("a checker sees an extra unlock and accepts it", async ({ page }, info) => {
  const { db, userId, sent, name, close } = await fixture(page, info),
    title = name("Sky levels");
  try {
    const { id } = await db.extraDraft.create({
      data: {
        ...sent,
        code: "sky-levels",
        kind: "keep",
        name: title,
        says: "Ten levels above the clouds.",
        priceCents: 299,
      },
    });
    const game = await openAndPlay(page, title, id),
      tab = (named: string) => session(page).getByRole("tab", { name: named, exact: true });
    await expect(game).toHaveAttribute("data-sky", "shut");
    await expect(session(page)).toContainText("Play it with the extra locked, then unlocked.");
    await expect(session(page)).not.toContainText("This game doesn't use the Ruken kit.");
    await tab("Unlocked").click();
    await expect(game).toHaveAttribute("data-sky", "open");
    // And back by keys alone.
    await tab("Unlocked").focus();
    await page.keyboard.press("ArrowLeft");
    await expect(game).toHaveAttribute("data-sky", "shut");
    await stopPlaying(page);
    await expect(staff(page)).toContainText("Ten levels above the clouds.");
    await expect(staff(page)).toContainText("$2.99");
    await letIn(page);
    await waitForState(staff(page), "decided");
    await expect(staff(page).getByRole("status")).toHaveText("Accepted.");
    await expect(staff(page).getByRole("status")).toBeFocused();
    expect(await db.gameExtra.findUnique({ where: { id } })).toMatchObject({
      code: "sky-levels",
      priceCents: 299,
      version: 1,
    });
    // Playing it bought nothing and counted for nothing.
    expect([
      await db.extraPurchase.count({ where: { userId } }),
      await db.playSession.count({ where: { userId } }),
    ]).toEqual([0, 0]);
    await button(page, "To check").click();
    await expect(page).toHaveURL("/staff/games");
    await expect(page.locator('[data-staff-room="games"]')).toHaveAttribute("data-state", /^(ready|empty)$/);
    await expect(page.getByRole("button", { name: new RegExp(title) })).toHaveCount(0);
  } finally {
    await close();
  }
});

test("a checker earns an achievement in the game and sends it back with why", async ({ page }, info) => {
  const { db, userId, sent, name, close } = await fixture(page, info),
    title = name("Dry feet");
  try {
    const { id } = await db.achievementDraft.create({
      data: { ...sent, code: "dry-feet", title, description: "Never touch the water." },
    });
    const game = await openAndPlay(page, title, id),
      note = session(page).locator("[data-play-note]");
    await expect(note).toHaveAttribute("data-state", "hidden");
    // How to earn it stays in sight while they try.
    await expect(session(page)).toContainText("Never touch the water.");
    await game.getByRole("button", { name: "Finish" }).click();
    await expect(note).toContainText(title);
    await stopPlaying(page);
    expect(await db.playerAchievement.count({ where: { userId } })).toBe(0);
    await cardGivesFocusBack(page, "Send it back");
    await button(page, "Send it back").click();
    const card = page.getByRole("dialog"),
      send = card.getByRole("button", { name: "Send it back", exact: true });
    await checkPage(page);
    await send.click();
    await expect(card.getByRole("alert")).toHaveText("Pick a reason.");
    await card.getByRole("switch", { name: "It doesn't say how to earn it." }).click();
    await card.getByRole("textbox", { name: "Tell the maker more" }).fill("Which water?");
    await send.click();
    await waitForState(staff(page), "decided");
    await expect(staff(page).getByRole("status")).toHaveText("Sent back. We told the maker.");
    await expect(staff(page).getByRole("status")).toBeFocused();
    expect(await db.achievementDraft.findUnique({ where: { id } })).toMatchObject({ state: "sent_back" });
    expect(await db.listingCheck.findMany({ where: { listingId: id } })).toMatchObject([
      { decision: "sent_back", reasons: ["not_how"], note: "Which water?", byId: userId },
    ]);
    // The page it was answered on is gone for the next person.
    expect((await page.request.get("/staff/store/" + id)).status()).toBe(404);
  } finally {
    await close();
  }
});

test("a checker reads a language beside its English and lets it in, and players who use it read it", async ({
  page,
  browser,
}, info) => {
  const { db, gameId, sent, close } = await fixture(page, info),
    from = "Hop over the clouds.",
    to = "Saute par-dessus les nuages.";
  const { id } = await db.languageDraft.create({
      data: { ...sent, code: "fr", lines: [{ from, to, by: "maker", seen: true }] },
    }),
    { slug } = await db.game.findUniqueOrThrow({ where: { id: gameId } });
  const french = await browser.newContext({
      baseURL: info.project.use.baseURL,
      locale: "fr-FR",
      viewport: page.viewportSize(),
    }),
    reader = await french.newPage();
  try {
    await openApp(reader, "/g/" + slug);
    await expect(reader.getByText(from).first()).toBeVisible();
    await openApp(page, "/staff/store/" + id);
    await waitForState(staff(page), "ready");
    await pageHasSettled(page);
    await expect(staff(page)).toContainText("1 line to check");
    await expect(staff(page)).toContainText(from);
    await expect(staff(page).locator("[lang=fr]")).toHaveText(to);
    // Nobody plays a language.
    await expect(button(page, "Play it yourself")).toHaveCount(0);
    await checkPage(page);
    await letIn(page);
    await waitForState(staff(page), "decided");
    await expect(staff(page).getByRole("status")).toHaveText("Accepted.");
    await openApp(reader, "/g/" + slug);
    await expect(reader.locator("[lang=fr]").getByText(to).first()).toBeVisible();
    await openApp(page, "/g/" + slug);
    await expect(page.getByText(from).first()).toBeVisible();
  } finally {
    await french.close();
    await close();
  }
});

test("a checker sends one of a game's languages back, lets the others in with one yes, and hears which one didn't go in", async ({
  page,
  browser,
}, info) => {
  const { db, userId, gameId, sent, close } = await fixture(page, info),
    from = "Hop over the clouds.";
  const add = (code: string, to: string) =>
    db.languageDraft.create({ data: { ...sent, code, lines: [{ from, to, by: "maker", seen: true }] } });
  const spanish = await add("es", "Salta sobre las nubes."),
    french = await add("fr", "Saute par-dessus les nuages."),
    german = await add("de", "Hüpf über die Wolken."),
    italian = await add("it", "Salta sopra le nuvole."),
    { slug, name } = await db.game.findUniqueOrThrow({ where: { id: gameId } }),
    language = (code: string) => staff(page).locator(`[data-language=${code}]`);
  const reads = await browser.newContext({
      baseURL: info.project.use.baseURL,
      locale: "fr-FR",
      viewport: page.viewportSize(),
    }),
    reader = await reads.newPage();
  const openTogether = async (n: number) => {
    await expect(page.locator('[data-staff-room="games"]')).toHaveAttribute("data-state", "ready");
    await page.getByRole("button", { name: new RegExp(`${n} languages.*${name}`) }).click();
    await expect(page).toHaveURL(`/staff/games/${slug}/languages`);
    await waitForState(staff(page), "ready");
    await pageHasSettled(page);
  };
  try {
    await openApp(page, "/staff/games");
    await openTogether(4);
    await expect(language("fr")).toContainText(from);
    await expect(language("fr").locator("[lang=fr]")).toHaveText("Saute par-dessus les nuages.");
    await checkPage(page);

    // One that isn't right goes back from here, with why.
    await language("de")
      .getByRole("button", { name: /^Send German/ })
      .click();
    await expect(page).toHaveURL(`/staff/store/${german.id}?back`);
    const card = page.getByRole("dialog");
    await expect(card).toContainText("Why send it back?");
    await checkPage(page);
    await card.getByRole("switch", { name: "Something else" }).click();
    await card.getByRole("textbox", { name: "Tell the maker more" }).fill("It says something else.");
    await card.getByRole("button", { name: "Send it back", exact: true }).click();
    await waitForState(staff(page), "decided");
    await button(page, "To check").click();
    await openTogether(3);

    // The maker changes one while they read.
    await db.languageDraft.update({ where: { id: italian.id }, data: { version: 2 } });
    await cardGivesFocusBack(page, "Let all 3 in");
    await button(page, "Let all 3 in").click();
    await checkPage(page);
    await card.getByRole("button", { name: "Let all 3 in", exact: true }).click();
    await waitForState(staff(page), "decided");
    await expect(staff(page).getByRole("status")).toHaveText(/^2 are in\. These didn't go in: Italian [^,]+\.$/);
    await expect(staff(page).getByRole("status")).toBeFocused();
    await expect(language("it").getByRole("alert")).toHaveText("The maker changed this. Look at the new one.");
    await checkPage(page);

    // Each has its own answer, and nobody played anything.
    const answers = await db.listingCheck.findMany({
      where: { gameId },
      select: { listingId: true, decision: true, byId: true },
    });
    expect(answers).toHaveLength(3);
    expect(answers).toEqual(
      expect.arrayContaining([
        { listingId: spanish.id, decision: "accepted", byId: userId },
        { listingId: french.id, decision: "accepted", byId: userId },
        { listingId: german.id, decision: "sent_back", byId: userId },
      ]),
    );
    expect(
      await db.staffRecord.count({ where: { subjectId: { in: [spanish.id, french.id] }, action: "listing.accept" } }),
    ).toBe(2);
    await openApp(reader, "/g/" + slug);
    await expect(reader.locator("[lang=fr]").getByText("Saute par-dessus les nuages.").first()).toBeVisible();

    // The one that is left waits by itself.
    await button(page, "To check").click();
    await expect(page).toHaveURL("/staff/games");
    await page.getByRole("button", { name: new RegExp(`^Italian.*${name}`) }).click();
    await expect(page).toHaveURL("/staff/store/" + italian.id);
  } finally {
    await reads.close();
    await close();
  }
});

test("a checker is told that a game doesn't use the kit", async ({ page }, info) => {
  const { db, sent, name, close } = await fixture(
      page,
      info,
      `<!doctype html><html lang="en"><title>Clouds</title><p>Hop.</p></html>`,
    ),
    title = name("Dry feet");
  try {
    const { id } = await db.achievementDraft.create({
      data: { ...sent, code: "dry-feet", title, description: "Never touch the water." },
    });
    await openAndPlay(page, title, id);
    await expect(
      session(page).getByRole("status").filter({ hasText: "This game doesn't use the Ruken kit." }),
    ).toBeVisible();
    await stopPlaying(page);
  } finally {
    await close();
  }
});
