import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { settingsFixture, typeCode } from "../../support/settings.ts";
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
/** A studio of the first, where the second can edit, with a whole game that is live. */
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
      { userId: other.id, role: "numbers" as const, edits: true },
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
      slug: "past-" + letters,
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
      await db.gameChange.deleteMany({ where: games });
      await db.ownerAsk.deleteMany({ where: games });
      await db.gameEdit.deleteMany({ where: games });
      await db.achievementDraft.deleteMany({ where: games });
      await db.$executeRaw`UPDATE "Game" SET "state" = 'taken_down', "pendingSince" = NULL, "pendingPullId" = NULL, "heldAnswers" = NULL WHERE "makerUserId" = ${studio}`;
      await db.inboxState.deleteMany({ where: { userId: { in: [studio, ...people.map(({ id }) => id)] } } });
      await db.studio.deleteMany({ where: { userId: studio } });
    }
  } finally {
    for (const person of people) await person.finish();
  }
}

test("an Owner sees in History what someone changed, looks at it and undoes it, and players have the old words again", async ({
  page,
}, info) => {
  const mia = await someone(page, info, "651", "Mia"),
    leo = await other(page, info, "656", "Leo");
  try {
    const { studio, slug, id } = await studioOf(mia, leo),
      { db } = mia,
      about = async () => (await db.game.findUniqueOrThrow({ where: { id }, select: { about: true } })).about;
    await openApp(leo.page, `/make/${slug}/about?onechange&page`);
    await leo.page.locator("textarea").first().fill("Run through the windy cliffs.");
    await leo.button("Save").click();
    await expect(leo.page.getByText("Changed by Leo")).toBeVisible();
    // Players got it, as after an Owner's yes and Ruken's check.
    await db.game.update({ where: { id }, data: { about: "Run through the windy cliffs.", heldAnswers: {} } });
    await db.$executeRaw`UPDATE "Game" SET "heldAnswers" = NULL WHERE id = ${id}`;
    await db.gameChange.updateMany({
      where: { gameId: id },
      data: { outAt: new Date(), checked: true, okById: mia.id },
    });

    await openApp(page, "/make");
    await page.getByRole("link", { name: /Pixel Fern Owner/ }).click();
    const rooms = page.locator("#studiohome");
    await expect(rooms).toContainText("Your studio · 2 people · 1 game");
    await checkClear(page);
    await rooms.getByRole("link", { name: /^History/ }).click();
    const past = page.locator("#history"),
      title = "Leo changed Moss Runner's About";
    await waitForState(past, "ready");
    await expect(past).toContainText("You said yes · checked by Ruken");
    await checkClear(page);
    await mia.button("See it: " + title).click();
    const card = page.getByRole("dialog");
    await expect(card).toContainText("Run through the mossy hills.");
    await expect(card).toContainText("Run through the windy cliffs.");
    await checkClear(page);
    await mia.button("Done").click();
    // Said no to, nothing happens.
    await mia.button("Undo: " + title).click();
    await mia.button("Keep it").click();
    expect(await about()).toBe("Run through the windy cliffs.");
    await mia.button("Undo: " + title).press("Enter");
    await expect(card).toContainText("shows to players right away");
    await checkClear(page);
    await mia.button("Undo it").click();
    await expect(page.getByText("It's back to what it was.")).toBeVisible();
    await expect(past.locator("[data-line]").first()).toContainText("You undid Leo's About change");
    await expect(past.locator("[data-state=undone]")).toContainText(title);
    await expect(mia.button("Undo: " + title)).toHaveCount(0);
    expect(await about()).toBe("Run through the mossy hills.");
    expect((await db.game.findUniqueOrThrow({ where: { id } })).pendingSince).toBeNull();

    // Leo reads it too, and undoes nothing, here or at the address behind it.
    await openApp(leo.page, "/make/studio/history");
    await expect(leo.page.locator("#history")).toContainText("Mia undid your About change");
    await expect(leo.page.getByRole("button", { name: /^Undo/ })).toHaveCount(0);
    await checkClear(leo.page);
    const { id: line } = await db.gameChange.findFirstOrThrow({ where: { gameId: id }, orderBy: { id: "desc" } });
    expect(
      (
        await leo.page.request.post(`/api/make/history?as=${studio}`, {
          headers: { origin: new URL(page.url()).origin },
          data: { undo: line },
        })
      ).status(),
    ).toBe(403);
    // The name and the address are an Owner's to change.
    const renames = leo.page.getByRole("link", { name: /^Name, address and page/ });
    await openApp(leo.page, "/make/studio");
    await expect(leo.page.getByRole("link", { name: /^History/ })).toHaveCount(1);
    await expect(renames).toHaveCount(0);
    // Only seeing numbers, there is no way in.
    await db.studioMember.updateMany({ where: { userId: leo.id }, data: { edits: false } });
    await openApp(leo.page, "/make/studio");
    await expect(leo.page.getByRole("link", { name: /^Team/ })).toHaveCount(1);
    await expect(leo.page.getByRole("link", { name: /^History/ })).toHaveCount(0);
    await expect(renames).toHaveCount(0);
    await leo.page.goto("/make/studio/history");
    await expect(leo.page).toHaveURL(/\/make$/);
  } finally {
    await finish([mia, leo]);
  }
});

test("a key made on the site changes a game for its studio, shows in History, and stops when it is removed", async ({
  page,
}, info) => {
  const mia = await someone(page, info, "661", "Mia"),
    leo = await other(page, info, "666", "Leo");
  try {
    const { studio, slug, id } = await studioOf(mia, leo),
      { db } = mia;
    await openApp(page, "/make/studio/keys");
    const room = page.locator("#agent");
    await waitForState(room, "ready");
    await expect(room).toContainText("No keys yet.");
    await checkClear(page);
    await mia.button("Make a key").click();
    await expect(mia.button("Make the key")).toBeDisabled();
    await page.getByLabel("What's it for?").fill("Build computer");
    await expect(page.getByRole("radio", { name: /^Can edit/ })).toBeChecked();
    await checkClear(page);
    await page.getByLabel("Your password").and(page.locator("input")).fill(mia.password);
    await mia.button("Make the key").click();
    await waitForState(room, "made");
    const key = await room.locator("[data-made] code").textContent();
    expect(key).toMatch(/^rk_[a-z2-7]{52}$/);
    await checkClear(page);
    // It is shown this once.
    await page.reload();
    await waitForState(room, "ready");
    await expect(room).toContainText("Build computer");
    await expect(room).not.toContainText(key!);

    const headers = { authorization: "Bearer " + key };
    expect(
      (
        await page.request.patch(`/api/v1/games/${slug}`, { headers, data: { about: "Written by a script." } })
      ).status(),
    ).toBe(200);
    expect((await page.request.post(`/api/v1/games/${slug}/take-off`, { headers, data: {} })).status()).toBe(403);
    await page.getByRole("link", { name: "Pixel Fern" }).click();
    await page.getByRole("link", { name: /^History/ }).click();
    await expect(page.locator("#history")).toContainText("Your AI helper changed Moss Runner's About");
    await expect(page.locator("#history")).toContainText('using "Build computer"', { ignoreCase: true });

    // New files on GitHub go by themselves once an Owner says so.
    await openApp(page, "/make/studio/keys");
    await page.getByRole("switch", { name: /Send new versions from GitHub/ }).click();
    await expect(page.locator("[data-github]")).toContainText("Turned on by Mia.");
    expect(await db.gitHubSend.findUniqueOrThrow({ where: { makerId: studio } })).toMatchObject({ byId: mia.id });
    await openApp(leo.page, "/make/studio/keys");
    await expect(leo.page.locator("[data-github]")).toContainText("An Owner can change this.");
    await expect(leo.page.locator("#agent")).toContainText("No keys yet.");
    await checkClear(leo.page);

    await mia.button("Remove the key Build computer").click();
    await checkClear(page);
    await mia.button("Remove").click();
    await expect(room).toContainText("No keys yet.");
    expect((await page.request.get("/api/v1/me", { headers })).status()).toBe(401);
    expect((await db.game.findUniqueOrThrow({ where: { id } })).pendingSince).toBeNull();
  } finally {
    await finish([mia, leo]);
  }
});

test("a computer is let in to edit a studio's games and nothing else", async ({ page, request }, info) => {
  const mia = await someone(page, info, "671", "Mia"),
    leo = await other(page, info, "676", "Leo");
  try {
    const { studio } = await studioOf(mia, leo);
    const { code, deviceSecret } = await (
      await request.post("/api/v1/sign-in/start", { data: { name: "Mia's laptop" } })
    ).json();
    await typeCode(page, code);
    await expect(page.getByRole("radio", { name: /^Everything you can do/ })).toBeChecked();
    await page.getByRole("radio", { name: /^Can edit/ }).click();
    await checkClear(page);
    await page.getByLabel("Your password").and(page.locator("input")).fill(mia.password);
    await mia.button("Yes").click();
    await expect(mia.button("See your keys")).toBeVisible();
    const { key } = await (await request.post("/api/v1/sign-in/finish", { data: { code, deviceSecret } })).json(),
      headers = { authorization: "Bearer " + key };
    expect(await mia.db.helperKey.findFirstOrThrow({ where: { userId: mia.id } })).toMatchObject({
      makerId: studio,
      name: "Mia's laptop",
      role: "numbers",
      edits: true,
    });
    expect((await request.get("/api/v1/games", { headers })).status()).toBe(200);
    expect((await request.get("/api/v1/money", { headers })).status()).toBe(403);
    await mia.button("See your keys").click();
    await expect(page.locator("#agent")).toContainText("Mia's laptop");
  } finally {
    await finish([mia, leo]);
  }
});
