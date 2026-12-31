import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { settingsFixture } from "../../support/settings.ts";
import { openApp } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { checkClear } from "../inbox/check-page.ts";
import { MAKER_AGREEMENT_VERSION } from "../../../src/features/games/agreement.ts";

type Person = Awaited<ReturnType<typeof someone>>;
async function someone(page: Page, info: TestInfo, area: string, name: string) {
  const fixture = await settingsFixture(page, info, area),
    handle = name.toLowerCase() + "-" + fixture.id.slice(0, 8);
  await fixture.db.user.update({ where: { id: fixture.id }, data: { name } });
  await fixture.db.makerPage.create({ data: { userId: fixture.id, name, handle, listed: true } });
  return { ...fixture, page, name, handle, button: (name: string) => page.getByRole("button", { name, exact: true }) };
}
const other = async (page: Page, info: TestInfo, area: string, name: string) =>
  someone(
    await (
      await page.context().browser()!.newContext({ baseURL: info.project.use.baseURL, viewport: page.viewportSize() })
    ).newPage(),
    info,
    area,
    name,
  );
/** A studio of the first, where the second sees numbers, with a whole game that is live. */
async function studioOf(owner: Person, other: Person) {
  const { db } = owner,
    at = new Date(Date.now() - 60_000),
    clear = "none";
  const { id } = await db.user.create({
    data: {
      name: "Pixel Fern",
      email: `studio-${crypto.randomUUID()}@studio.invalid`,
      adultOn: new Date("2020-01-01"),
      makerPage: { create: { name: "Pixel Fern", handle: "s-" + crypto.randomUUID().slice(0, 12), listed: true } },
      studio: { create: { startedAt: at } },
    },
  });
  await db.studioMember.createMany({
    data: [
      { userId: owner.id, role: "owner" as const },
      { userId: other.id, role: "numbers" as const },
    ].map(row => ({ ...row, studioId: id, joinedAt: at, working: true })),
  });
  await db.makerAgreement.create({ data: { userId: id, version: MAKER_AGREEMENT_VERSION, acceptedAt: at } });
  const letters = Array.from(
    crypto.getRandomValues(new Uint8Array(10)),
    byte => "abcdefghijklmnopqrstuvwxyz"[byte % 26],
  ).join("");
  const game = await db.game.create({
    data: {
      publicId: letters,
      slug: "ok-" + letters,
      makerUserId: id,
      name: "Moss Runner",
      oneLine: "Run on moss.",
      about: "Run through the mossy hills.",
      playsOn: "phone_and_computer",
      repoFullName: "acme/game",
      repoBranch: "main",
      madeWith: "godot",
      ageRating: "age_3",
      controls: ["gamepad", "keyboard_mouse", "touch"],
      playerModes: ["alone"],
      languages: ["en"],
      genres: ["jumping"],
      moods: ["cozy"],
      playsOffline: true,
      contentAnswers: {
        fighting: clear,
        scary: clear,
        language: clear,
        drugs: clear,
        nudity: clear,
        gambling: clear,
        jokes: clear,
        lootBoxes: clear,
      },
    },
  });
  await db.gameClip.create({
    data: {
      gameId: game.id,
      shape: "wide",
      position: 0,
      key: `clips/${letters}/wide-${"0".repeat(16)}.mp4`,
      contentType: "video/mp4",
      bytes: 1000,
      durationMs: 16000,
      width: 1280,
      height: 720,
      encodedAt: at,
      ladder: [720],
    },
  });
  for (let position = 0; position < 3; position++)
    await db.gamePicture.create({
      data: {
        gameId: game.id,
        position,
        key: `pictures/${letters}/${String(position).repeat(16)}.jpg`,
        alt: "",
        contentType: "image/jpeg",
        bytes: 10,
        width: 800,
        height: 450,
      },
    });
  const pull = await db.gamePull.create({
    data: {
      id: crypto.randomUUID(),
      gameId: game.id,
      commitSha: "a".repeat(40),
      fileCount: 1,
      totalBytes: 10n,
      connectHosts: [],
      pulledAt: at,
    },
  });
  await db.game.update({ where: { id: game.id }, data: { state: "live", livePullId: pull.id } });
  return { studio: id, id: game.id, slug: game.slug };
}
/** A game holds on to its maker, so what was made here stays, out of every other journey's way. */
async function finish(people: Person[]) {
  const { db } = people[0]!;
  try {
    const studio = (await db.studioMember.findFirst({ where: { userId: people[0]!.id } }))?.studioId;
    if (studio) {
      const games = { game: { makerUserId: studio } };
      await db.studioMember.deleteMany({ where: { studioId: studio } });
      await db.ownerAsk.deleteMany({ where: games });
      await db.gameEdit.deleteMany({ where: games });
      await db.achievementDraft.deleteMany({ where: games });
      await db.languageDraft.deleteMany({ where: games });
      await db.$executeRaw`UPDATE "Game" SET "state" = 'taken_down', "pendingSince" = NULL, "pendingPullId" = NULL, "heldAnswers" = NULL WHERE "makerUserId" = ${studio}`;
      await db.inboxState.deleteMany({ where: { userId: { in: [studio, ...people.map(({ id }) => id)] } } });
      await db.studio.deleteMany({ where: { userId: studio } });
    }
  } finally {
    for (const person of people) await person.finish();
  }
}

test("someone who can edit changes a game page, and nothing goes for a check until an Owner says yes to it", async ({
  page,
}, info) => {
  const mia = await someone(page, info, "641", "Mia"),
    leo = await other(page, info, "646", "Leo");
  try {
    const { studio, slug, id } = await studioOf(mia, leo),
      { db } = mia;
    // Mia lets Leo edit.
    await openApp(page, `/studio/team/${studio}`);
    await page.getByRole("button", { name: /^Leo / }).click();
    await page.getByRole("radio", { name: /^Can edit/ }).click();
    await checkClear(page);
    await mia.button("Save").click();
    await expect(page.getByText("Leo can edit now")).toBeVisible();
    await expect(page.locator("[data-people]")).toContainText("Can edit");

    // Leo opens the game, where an Owner's rooms aren't, and changes what it is about.
    await openApp(leo.page, "/make");
    await expect(leo.page.locator("#games")).toContainText("You can edit here");
    await expect(leo.button("Add a game")).toHaveCount(0);
    await checkClear(leo.page);
    await leo.page.getByRole("link", { name: /Moss Runner/ }).click();
    await expect(leo.page.locator("#live")).toBeVisible();
    for (const name of [/^Store/, /Take it off/]) await expect(leo.page.getByRole("link", { name })).toHaveCount(0);
    for (const room of ["store", "playtesters", "files", "ok"]) {
      await leo.page.goto(`/make/${slug}/${room}`);
      await expect(leo.page, room).toHaveURL(new RegExp(`/make/${slug}(/check|/page)?$`));
    }
    await openApp(leo.page, `/make/${slug}/about?onechange&page`);
    await leo.page.locator("textarea").first().fill("Run through the mossy hills. New: the windy cliffs.");
    await leo.button("Save").click();
    await expect(leo.page.getByText("Changed by Leo")).toBeVisible();
    // Before Leo asks, Mia already finds no way to send it but the page that shows it.
    await openApp(page, `/make/${slug}`);
    await expect(page.getByText("It needs your OK before we check it.")).toBeVisible();
    await expect(page.getByRole("button", { name: /^Send/ })).toHaveCount(0);
    await page.getByRole("link", { name: "Look at it" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("What's new in Moss Runner");
    await expect(page.locator("[data-ok-change] mark")).toHaveText(/New: the windy cliffs\./);
    await expect(page.getByRole("button", { name: /^Send it back/ })).toHaveCount(0);
    await checkClear(page);
    await openApp(leo.page, `/make/${slug}`);
    await checkClear(leo.page);
    await leo.button("Ask an Owner to OK it").click();
    await expect(leo.page.getByText("It's waiting for an Owner's OK. You can still change it.")).toBeVisible();
    expect(await db.game.findUniqueOrThrow({ where: { id }, select: { pendingSince: true, about: true } })).toEqual({
      pendingSince: null,
      about: "Run through the mossy hills.",
    });
    // Leo's own yes counts for nothing.
    const headers = { origin: new URL(page.url()).origin };
    expect(
      (await leo.page.request.post(`/api/make/${slug}/ok`, { headers, data: { say: "yes", seen: null } })).status(),
    ).toBe(403);

    // Mia finds it in the Studio inbox and sends it back.
    await openApp(page, "/make/inbox");
    await page
      .locator("[data-needs]")
      .getByRole("link", { name: /Leo changed Moss Runner's page/ })
      .click();
    const look = page.locator("[data-ok-change]");
    await waitForState(look, "ready");
    await expect(look.locator("[data-part=about] mark")).toHaveText(/New: the windy cliffs\./);
    await checkClear(page);
    await mia.button("Send it back to Leo").press("Enter");
    await mia.button("Send it back").click();
    await expect(page.getByRole("dialog")).toContainText("Say what should change.");
    await page.getByLabel("What should change?").fill("Say how windy.");
    await checkClear(page);
    await mia.button("Send it back").click();
    await waitForState(look, "back");
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();

    // Leo reads why, changes it, and asks again.
    await openApp(leo.page, "/make/inbox");
    await expect(leo.page.locator("[data-needs]")).toContainText("Say how windy.");
    await checkClear(leo.page);
    await leo.page.getByRole("link", { name: /Mia sent back Moss Runner's page/ }).click();
    await expect(leo.page.getByRole("heading", { name: "Mia sent it back" })).toBeVisible();
    await openApp(leo.page, `/make/${slug}/about?onechange&page`);
    await leo.page.locator("textarea").first().fill("Run through the mossy hills. New: the very windy cliffs.");
    await leo.button("Save").click();
    await leo.button("Ask again").click();
    await expect(leo.page.getByText("It's waiting for an Owner's OK. You can still change it.")).toBeVisible();

    // It changes under Mia's eyes, so that yes isn't taken. The next one is.
    await openApp(page, "/make");
    await page
      .locator("[data-asks]")
      .getByRole("link", { name: /Leo changed Moss Runner's page/ })
      .click();
    await waitForState(look, "ready");
    await leo.page.request.post(`/api/make/${slug}/answers`, {
      headers,
      data: { question: "about", about: "Run through the mossy hills. New: storms." },
    });
    await mia.button("Yes, send it for a check").click();
    await waitForState(look, "failed");
    await expect(look).toContainText("It changed while you were looking.");
    expect((await db.game.findUniqueOrThrow({ where: { id } })).pendingSince).toBeNull();
    await openApp(page, `/make/${slug}/ok`);
    await expect(look.locator("mark")).toHaveText(/New: storms\./);
    await mia.button("Yes, send it for a check").click();
    await expect(page).toHaveURL(/\/make\?sent$/);
    await expect(page.getByText("Sent for a check. We'll tell you in your Studio inbox.")).toBeVisible();
    expect((await db.game.findUniqueOrThrow({ where: { id } })).pendingSince).not.toBeNull();
    // An answered one has no page any more, and Leo leaves the game alone while Ruken checks it.
    await page.goto(`/make/${slug}/ok`);
    await expect(page).toHaveURL(new RegExp(`/make/${slug}$`));
    await openApp(leo.page, `/make/${slug}`);
    await expect(leo.page.getByText("Ruken is checking it now. You can change it again after that.")).toBeVisible();
    await checkClear(leo.page);
  } finally {
    await finish([mia, leo]);
  }
});

test("someone who can edit writes an achievement, which an Owner sends back and then for a check", async ({
  page,
}, info) => {
  const mia = await someone(page, info, "650", "Mia"),
    leo = await other(page, info, "657", "Leo");
  try {
    const { slug, id } = await studioOf(mia, leo),
      { db } = mia;
    await db.studioMember.updateMany({ where: { userId: leo.id }, data: { edits: true } });
    const award = await db.achievementDraft.create({
      data: { gameId: id, code: "dry-feet", title: "Dry feet", description: "Finish the marsh.", hidden: false },
    });
    const at = `/make/${slug}/achievements/${award.id}`,
      state = async () => (await db.achievementDraft.findUniqueOrThrow({ where: { id: award.id } })).state;
    await openApp(leo.page, at);
    await leo.button("Ask an Owner to OK it").click();
    await expect(leo.page.getByText("It's waiting for an Owner's OK. You can still change it.")).toBeVisible();
    await checkClear(leo.page);
    expect(await state()).toBe("draft");

    await openApp(page, "/make");
    await page
      .locator("[data-asks]")
      .getByRole("link", { name: /Leo wrote "Dry feet" for Moss Runner/ })
      .click();
    await expect(page).toHaveURL(at);
    await checkClear(page);
    await mia.button("Send it back to Leo").click();
    await page.getByLabel("What should change?").fill("Which marsh?");
    await mia.button("Send it back").click();
    await expect(page).toHaveURL(/\/make\?back$/);
    await openApp(leo.page, at);
    await expect(leo.page.getByText("Which marsh?")).toBeVisible();
    await leo.button("Ask again").click();
    await expect(leo.page.getByText("It's waiting for an Owner's OK. You can still change it.")).toBeVisible();
    // With someone in Japan on the team, an Owner writes no note, and Leo is told to ask.
    await db.user.update({ where: { id: leo.id }, data: { countryCode: "JP" } });
    await openApp(page, at);
    await mia.button("Send it back to Leo").click();
    await expect(page.getByRole("dialog")).toContainText(
      "Notes are off for this team, so tell them yourself what to change.",
    );
    await expect(page.getByLabel("What should change?")).toHaveCount(0);
    await checkClear(page);
    await mia.button("Send it back").click();
    await expect(page).toHaveURL(/\/make\?back$/);
    await openApp(leo.page, at);
    await expect(leo.page.getByText("Notes are off for this team. Ask an Owner what to change.")).toBeVisible();
    await checkClear(leo.page);
    await leo.button("Ask again").click();
    await expect(leo.page.getByText("It's waiting for an Owner's OK. You can still change it.")).toBeVisible();
    await openApp(page, at);
    await mia.button("Yes, send it for a check").click();
    await expect.poll(state).toBe("waiting");
  } finally {
    await finish([mia, leo]);
  }
});

test("someone who can edit writes a language, which an Owner reads and sends for a check", async ({ page }, info) => {
  const mia = await someone(page, info, "240", "Mia"),
    leo = await other(page, info, "252", "Leo");
  try {
    const { slug, id } = await studioOf(mia, leo),
      { db } = mia,
      at = `/make/${slug}/languages/fr`;
    await db.studioMember.updateMany({ where: { userId: leo.id }, data: { edits: true } });
    await db.languageDraft.create({
      data: {
        gameId: id,
        code: "fr",
        lines: [
          { from: "Run through the mossy hills.", to: "Cours dans les collines moussues.", by: "maker", seen: true },
        ],
      },
    });
    const state = async () => (await db.languageDraft.findFirstOrThrow({ where: { gameId: id } })).state;
    await openApp(leo.page, at);
    await leo.button("Ask an Owner to OK it").click();
    await expect(leo.page.getByText("It's waiting for an Owner's OK. You can still change it.")).toBeVisible();
    await checkClear(leo.page);
    expect(await state()).toBe("draft");

    await openApp(page, "/make");
    await page
      .locator("[data-asks]")
      .getByRole("link", { name: /Français/ })
      .click();
    await expect(page).toHaveURL(at);
    await checkClear(page);
    await mia.button("Send it back to Leo").click();
    await page.getByLabel("What should change?").fill("Which hills?");
    await mia.button("Send it back").click();
    await expect(page).toHaveURL(/\/make\?back$/);
    await openApp(leo.page, at);
    await expect(leo.page.getByText("Which hills?")).toBeVisible();
    await leo.button("Ask again").click();
    await expect(leo.page.getByText("It's waiting for an Owner's OK. You can still change it.")).toBeVisible();
    await openApp(page, at);
    await mia.button("Yes, send it for a check").click();
    await expect.poll(state).toBe("waiting");
  } finally {
    await finish([mia, leo]);
  }
});
