import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { settingsFixture } from "../../support/settings.ts";
import { openApp, pageRoot } from "../../support/phone.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

type Person = Awaited<ReturnType<typeof someone>>;
/** Someone with a page of their own, on a page of the browser's own. */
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
/** Where nothing is left to scroll under the menu, which is along the bottom of an upright phone and the top of one on its side. */
const clearOfMenu = async (page: Page) => {
  // A page that just opened can still grow, and what was its end is then under the menu again.
  await pageHasSettled(page);
  await page.evaluate(() =>
    scrollTo({ top: innerHeight > innerWidth ? document.documentElement.scrollHeight : 0, behavior: "instant" }),
  );
};
/** A studio of theirs, as starting one leaves it. */
async function studioOf({ db, id }: Person, name: string) {
  const at = new Date(Date.now() - 60_000);
  const made = await db.user.create({
    data: {
      name,
      email: `studio-${crypto.randomUUID()}@studio.invalid`,
      adultOn: new Date("2020-01-01"),
      makerPage: { create: { name, handle: "s-" + crypto.randomUUID().slice(0, 12), listed: true } },
      studio: { create: { startedAt: at } },
    },
  });
  await db.studioMember.create({ data: { studioId: made.id, userId: id, role: "owner", joinedAt: at, working: true } });
  return made.id;
}
async function gameOf({ db }: Person, makerUserId: string) {
  const letters = Array.from(
    crypto.getRandomValues(new Uint8Array(10)),
    byte => "abcdefghijklmnopqrstuvwxyz"[byte % 26],
  ).join("");
  const { id, slug } = await db.game.create({
    data: {
      publicId: letters,
      slug: "team-" + letters,
      makerUserId,
      name: "Moss Runner",
      oneLine: "Run on moss.",
      playsOn: "phone_and_computer",
      repoFullName: "acme/game",
      ageRating: "age_3",
    },
  });
  const pull = await db.gamePull.create({
    data: {
      id: crypto.randomUUID(),
      gameId: id,
      commitSha: "a".repeat(40),
      fileCount: 1,
      totalBytes: 10n,
      connectHosts: [],
      pulledAt: new Date(),
    },
  });
  await db.game.update({ where: { id }, data: { state: "live", livePullId: pull.id } });
  return slug;
}
/** A game holds on to its maker, so what was made here stays, out of every other journey's way. */
async function finish(...people: Person[]) {
  const [{ db }] = people as [Person],
    ids = people.map(({ id }) => id);
  try {
    const studios = (
      await db.studioMember.findMany({ where: { userId: { in: ids } }, select: { studioId: true } })
    ).map(row => row.studioId);
    await db.game.updateMany({ where: { makerUserId: { in: studios }, state: "live" }, data: { state: "taken_down" } });
    await db.inboxState.deleteMany({ where: { userId: { in: [...ids, ...studios] } } });
    await db.studioInvite.deleteMany({ where: { OR: [{ byId: { in: ids } }, { userId: { in: ids } }] } });
    await db.studioMember.deleteMany({ where: { studioId: { in: studios } } });
    await db.studio.deleteMany({ where: { userId: { in: studios } } });
  } finally {
    for (const person of people) await person.finish();
  }
}

test("someone starts a studio and asks a friend on, who sees its numbers and nothing else until they are made an Owner", async ({
  page,
}, info) => {
  const mia = await someone(page, info, "602", "Mia"),
    jo = await other(page, info, "608", "Jo");
  const name = "Fern " + mia.id.slice(0, 8);
  try {
    await openApp(page, "/make");
    await page.getByRole("link", { name: "Mia Your own studio" }).click();
    const pick = page.locator("[data-studio-switch]");
    await waitForState(pick, "ready");
    await checkPage(page);
    await mia.button("Start a new studio").click();
    const start = page.locator("[data-start-studio]");
    await waitForState(start, "ready");
    // An address someone has already is said right there, and what they typed stays.
    await page.getByLabel("Studio name").fill(name);
    await expect(page.getByLabel("Its address")).toHaveValue(name.toLowerCase().replace(" ", ""));
    await page.getByLabel("Its address").fill(mia.handle);
    await mia.button("Start the studio").click();
    await waitForState(start, "failed");
    await expect(start).toContainText("That address is taken.");
    await checkPage(page);
    await page.getByLabel("Its address").fill(name.replace(" ", "").toLowerCase());
    await mia.button("Start the studio").click();
    const games = page.locator("#gamesempty");
    await waitForState(games, "empty");
    await expect(games).toContainText("Owner · name, team, helpers and history");
    await clearOfMenu(page);
    await checkPage(page);
    const { studioId } = await mia.db.studioMember.findFirstOrThrow({ where: { userId: mia.id } });
    const slug = await gameOf(mia, studioId);

    // An invite, taken back, and sent again.
    await page.getByRole("link", { name: new RegExp(name) }).click();
    await expect(page.locator("#studiohome")).toContainText("Your studio · just you · 1 game");
    await checkPage(page);
    await page.getByRole("link", { name: /^Team/ }).click();
    const team = page.locator("#team");
    await expect(team).toContainText("Just you");
    await checkPage(page);
    const send = async (who: string) => {
      await mia.button("Invite someone").press("Enter");
      await page.getByLabel("Their Ruken name or link").fill(who);
      await mia.button("Send invite").press("Enter");
    };
    await send("nobody-" + mia.id.slice(0, 8));
    await expect(page.getByRole("dialog")).toContainText("You can't ask anyone by that name.");
    await checkPage(page);
    await page.getByLabel("Their Ruken name or link").fill("ruken.io/@" + jo.handle);
    await mia.button("Send invite").press("Enter");
    await expect(page.getByText("Invite sent to Jo")).toBeVisible();
    await expect(team).toContainText("Can see numbers · waiting for a yes");
    await expect(mia.button("Invite someone")).toBeFocused();
    await mia.button("Take back the invite to Jo").press("Enter");
    await expect(page.getByText("Invite to Jo taken back")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    // It is still taken back when the page opens again.
    await page.reload();
    await waitForState(pageRoot(page), "ready");
    await expect(team).toContainText("Just you");
    await expect(team).not.toContainText("waiting for a yes");
    await send(jo.handle);
    await expect(team).toContainText("waiting for a yes");
    await checkPage(page);

    // Jo hears of it in their own inbox, and says yes.
    await openApp(jo.page, "/inbox");
    await jo.page.getByRole("link", { name: new RegExp(`Mia asked you to join ${name}`) }).click();
    await expect(jo.page.getByRole("heading", { level: 1 })).toHaveText(`Mia asked you to join ${name}`);
    await checkPage(jo.page);
    await jo.button("Join " + name).click();
    await expect(jo.page.locator("#games")).toContainText("You can see numbers here.");
    await expect(jo.button("Add a game")).toHaveCount(0);
    await clearOfMenu(jo.page);
    await checkPage(jo.page);
    await jo.page.getByRole("link", { name: /Moss Runner/ }).click();
    await waitForState(jo.page.locator("#looks"), "ready");
    await checkPage(jo.page);
    await jo.page.getByRole("link", { name: /Numbers/ }).click();
    await expect(jo.page.locator("#r-numbers")).toBeVisible();
    await expect(jo.page.getByRole("switch")).toHaveCount(0);
    // Everything else leads back to what they can open, and nothing they send changes the game.
    for (const room of ["store", "page", "playtesters", "about"]) {
      await jo.page.goto(`/make/${slug}/${room}`);
      await expect(jo.page).toHaveURL(new RegExp(`/make/${slug}$`));
    }
    const headers = { origin: new URL(page.url()).origin };
    expect(
      (await jo.page.request.post(`/api/make/${slug}/state`, { headers, data: { action: "take-off" } })).status(),
    ).toBe(403);
    expect(
      await (
        await jo.page.request.post(`/api/studios/${studioId}`, {
          headers,
          data: { do: "role", who: jo.handle, role: "owner" },
        })
      ).json(),
    ).toEqual({ problem: "gone" });
    await openApp(jo.page, `/studio/team/${studioId}`);
    await expect(jo.button("Invite someone")).toHaveCount(0);
    const shown = jo.page.getByRole("switch", { name: "Show me on the studio's page" });
    await shown.click();
    await expect(shown).not.toBeChecked();
    await expect(jo.page.locator("[data-people]")).toContainText("hidden from the page");

    // The studio's page shows who is on its team, and Jo isn't there now.
    const { handle: address } = await mia.db.makerPage.findUniqueOrThrow({ where: { userId: studioId } });
    await openApp(jo.page, "/@" + address);
    const faces = jo.page.getByRole("region", { name: "The team" });
    await expect(faces.getByRole("link")).toHaveText([/Mia/]);
    // The list above the team comes after the page does, and moves it: a press just then can end beside the link.
    await waitForState(jo.page.locator('[data-person-tab="reposts"]'), "empty");
    await checkPage(jo.page);
    await faces.getByRole("link", { name: /Mia/ }).click();
    await expect(jo.page).toHaveURL(new RegExp("/@" + mia.handle + "$"));

    // Made an Owner, Jo is told, and can change everything.
    await openApp(page, `/studio/team/${studioId}`);
    await page.getByRole("button", { name: /^Jo / }).click();
    await page.getByRole("radio", { name: /^Owner/ }).click();
    await mia.button("Save").click();
    await expect(page.getByRole("dialog")).toContainText("Make Jo an Owner?");
    await mia.button("Make Owner").click();
    await expect(page.getByText("Jo is an Owner now")).toBeVisible();
    await openApp(jo.page, "/inbox");
    await expect(jo.page.getByRole("link", { name: new RegExp(`You're an Owner of ${name} now`) })).toBeVisible();
    await openApp(jo.page, `/make/${slug}`);
    await expect(jo.page.locator("#live")).toBeVisible();
    // The studio's own inbox says who joined.
    await openApp(page, "/make/inbox");
    await expect(page.locator("[data-news]")).toContainText("Jo joined the team");

    // With another Owner there, going takes one yes.
    await openApp(page, `/studio/team/${studioId}`);
    await mia.button("Leave " + name).click();
    await page.getByRole("dialog").getByRole("button", { name: "Leave", exact: true }).click();
    await expect(page.getByRole("link", { name: "Mia Your own studio" })).toBeVisible();
    expect((await page.goto(`/make/${slug}`))?.status()).toBe(404);
    // A page left while it still starts can bring WebKit back to it.
    await pageHasSettled(page);
    expect((await page.goto(`/studio/team/${studioId}`))?.status()).toBe(404);
  } finally {
    await finish(mia, jo);
  }
});

test("an Owner finds their studio's name and address in its rooms and changes both, and their own page stays as it is", async ({
  page,
}, info) => {
  const mia = await someone(page, info, "614", "Mia");
  const letters = mia.id.slice(0, 8);
  try {
    const studioId = await studioOf(mia, "Fern " + letters);
    const pageOf = (userId: string) =>
      mia.db.makerPage.findUniqueOrThrow({ where: { userId }, select: { name: true, handle: true } });
    const old = (await pageOf(studioId)).handle,
      address = "snek-" + letters;
    await openApp(page, "/make/studio");
    await page.getByRole("link", { name: /^Name, address and page/ }).click();
    const editor = page.locator("[data-editor]"),
      heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toHaveText("The studio's page");
    await checkPage(page);
    await expect(page).toHaveTitle("The studio's page - Ruken");
    await editor.getByRole("link", { name: "Name", exact: true }).click();
    await expect(heading).toHaveText("What's the studio called?");
    await editor.getByRole("textbox").fill("SNEK " + letters);
    await mia.button("Save").click();
    await expect(heading).toHaveText("The studio's page");
    await editor.getByRole("link", { name: "Address", exact: true }).click();
    await expect(editor).toContainText("links to your old address stop working, and anyone can take it");
    await checkPage(page);
    await editor.getByRole("textbox").fill(address);
    await mia.button("Save").click();
    await expect(heading).toHaveText("The studio's page");
    expect(await pageOf(studioId)).toEqual({ name: "SNEK " + letters, handle: address });
    expect(await pageOf(mia.id)).toEqual({ name: "Mia", handle: mia.handle });

    // Their own page is found the same way.
    await openApp(page, "/make/studio?as=me");
    await page.getByRole("link", { name: `Name, address and page ruken.io/@${mia.handle}` }).click();
    await expect(heading).toHaveText("Your page");

    await openApp(page, "/@" + address);
    await expect(heading).toHaveText("SNEK " + letters);
    expect((await page.request.get("/@" + old)).status()).toBe(404);
  } finally {
    await finish(mia);
  }
});

test("You shows each studio someone is on, with its page one press away, and the page's editor for an Owner", async ({
  page,
}, info) => {
  const mia = await someone(page, info, "604", "Mia"),
    leo = await other(page, info, "610", "Leo");
  const own = (person: Person) => person.page.locator('[data-you="home"]'),
    studiosOn = (person: Person) => own(person).getByRole("list", { name: "Your studios" }).getByRole("listitem");
  try {
    await openApp(page, "/me");
    await expect(own(mia)).toBeVisible();
    await expect(own(mia).getByText("Your studios")).toHaveCount(0);

    const fern = await studioOf(mia, "Pixel Fern"),
      frog = await studioOf(leo, "Frog Friends");
    // The second is Leo's, and she only sees its numbers.
    await mia.db.studioMember.create({
      data: { studioId: frog, userId: mia.id, role: "numbers", joinedAt: new Date() },
    });
    const { handle } = await mia.db.makerPage.findUniqueOrThrow({ where: { userId: fern } });
    await openApp(page, "/me");
    await expect(studiosOn(mia)).toHaveCount(2);
    await expect(studiosOn(mia).nth(0)).toContainText("Pixel Fern");
    await expect(studiosOn(mia).nth(1)).toContainText("Frog Friends");
    await expect(studiosOn(mia).nth(1).getByRole("link")).toHaveCount(1);
    await checkPage(page);
    // Someone who can edit its games still can't edit its page. Their own address shows the same as You.
    await mia.db.studioMember.updateMany({ where: { studioId: frog, userId: mia.id }, data: { edits: true } });
    await openApp(page, "/@" + mia.handle);
    await expect(studiosOn(mia)).toHaveCount(2);
    await expect(studiosOn(mia).nth(1).getByRole("link")).toHaveCount(1);

    await studiosOn(mia).getByRole("link", { name: "Edit page, Pixel Fern" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("The studio's page");
    await expect(page.locator("[data-editor]")).toContainText("Pixel Fern");
    await openApp(page, "/me");
    await studiosOn(mia)
      .getByRole("link", { name: /^Pixel Fern/ })
      .click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pixel Fern");
    await expect(page).toHaveURL("/@" + handle);
    // Her studios are hers to see: not on the page others get, nor in what it loads.
    for (const path of ["/@" + mia.handle, `/@${mia.handle}/__data.json`])
      expect(await (await leo.page.request.get(path)).text(), path).not.toContain(handle);

    // Its page is down: there is nothing to open, and she can still change it.
    await mia.db.makerPage.update({ where: { userId: fern }, data: { listed: false } });
    // And Ruken paused the other, so it isn't here at all.
    const at = new Date();
    await mia.db.accountHold.create({
      data: {
        userId: frog,
        kind: "days",
        reason: "copied",
        fromAt: at,
        until: new Date(at.getTime() + 7 * 864e5),
        madeById: leo.id,
      },
    });
    await openApp(page, "/me");
    await expect(studiosOn(mia)).toHaveCount(1);
    await expect(studiosOn(mia)).toContainText("Its page is down.");
    await expect(studiosOn(mia).getByRole("link")).toHaveCount(1);
    await expect(studiosOn(mia).getByRole("link")).toHaveAccessibleName("Edit page, Pixel Fern");
  } finally {
    await mia.db.accountHold.deleteMany({ where: { madeById: leo.id } });
    await finish(mia, leo);
  }
});

test("the only Owner of a studio says who takes over, or closes it for good", async ({ page }, info) => {
  const mia = await someone(page, info, "609", "Mia"),
    leo = await other(page, info, "612", "Leo");
  try {
    const kept = await studioOf(mia, "Pixel Fern");
    await mia.db.studioMember.create({
      data: { studioId: kept, userId: leo.id, role: "numbers", joinedAt: new Date() },
    });
    await openApp(page, `/studio/team/${kept}`);
    const leave = mia.button("Leave Pixel Fern"),
      dialog = page.getByRole("dialog");
    await leave.press("Enter");
    await expect(dialog).toContainText("Who takes over Pixel Fern?");
    await checkPage(page);
    await mia.button("Stay on the team").press("Enter");
    await expect(leave).toBeFocused();
    await leave.press("Enter");
    await mia.button("Make Leo an Owner and leave").press("Enter");
    await expect(page.getByRole("link", { name: "Mia Your own studio" })).toBeVisible();
    expect(
      await mia.db.studioMember.findMany({ where: { studioId: kept }, select: { userId: true, role: true } }),
    ).toEqual([{ userId: leo.id, role: "owner" }]);

    const closed = await studioOf(mia, "Frog Friends"),
      slug = await gameOf(mia, closed);
    await openApp(page, "/make");
    await page.getByRole("link", { name: "Frog Friends Owner · name, team, helpers and history" }).click();
    await page.getByRole("link", { name: /^Team/ }).click();
    await mia.button("Leave Frog Friends").click();
    await page.getByRole("radio", { name: /Take the games off Ruken/ }).click();
    await mia.button("Next").click();
    await expect(dialog).toContainText("Close Frog Friends for good?");
    await expect(dialog).toContainText("Nobody can undo this.");
    await mia.button("Close it").click();
    await expect(page.getByRole("link", { name: "Mia Your own studio" })).toBeVisible();
    expect(await mia.db.game.findUniqueOrThrow({ where: { slug }, select: { state: true } })).toEqual({
      state: "taken_off",
    });
    expect((await page.goto(`/studio/team/${closed}`))?.status()).toBe(404);
  } finally {
    // The hourly job would clear the closed one. No other journey should find it due.
    await mia.db.deletionRequest.updateMany({
      where: { user: { email: { endsWith: "@studio.invalid" }, status: "pending_deletion" } },
      data: { cancelledAt: new Date() },
    });
    await finish(mia, leo);
  }
});

test("what someone saves goes to the studio the page was opened for, whichever they work in by then", async ({
  page,
}, info) => {
  const mia = await someone(page, info, "615", "Mia");
  try {
    const fern = await studioOf(mia, "Pixel Fern");
    await openApp(page, "/make/page/name");
    await expect(page.getByRole("textbox")).toHaveValue("Pixel Fern");
    // In another tab they go back to their own studio.
    const headers = { origin: new URL(page.url()).origin };
    expect(await (await page.request.put("/api/studios", { headers, data: { studio: null } })).json()).toEqual({
      done: true,
    });
    await page.getByRole("textbox").fill("Pixel Ferns");
    await mia.button("Save").click();
    const nameOf = async (userId: string) => (await mia.db.makerPage.findUniqueOrThrow({ where: { userId } })).name;
    await expect.poll(() => nameOf(fern)).toBe("Pixel Ferns");
    expect(await nameOf(mia.id)).toBe("Mia");
    // Every way on from there stays with the studio too.
    await expect(page).toHaveURL("/make/page?as=" + fern);
    const link = await mia.db.pageLink.create({
      data: {
        page: { connect: { userId: fern } },
        title: "Our shop",
        url: "https://shop.example/",
        kind: "link",
        position: 0,
      },
    });
    await openApp(page, "/make/page/links?as=" + fern);
    await page.getByRole("link", { name: "Change" }).click();
    await expect(page.getByRole("textbox")).toHaveValue("Our shop");
    await page.getByRole("textbox").fill("The shop");
    await mia.button("Next").click();
    await page.getByRole("textbox").fill("https://shop.example/new");
    await mia.button("Save").click();
    await expect(page).toHaveURL("/make/page/links?as=" + fern);
    await expect(page.getByText("The shop", { exact: true })).toBeVisible();
    expect(
      await mia.db.pageLink.findUniqueOrThrow({
        where: { id: link.id },
        select: { page: { select: { userId: true } }, title: true, url: true },
      }),
    ).toEqual({ page: { userId: fern }, title: "The shop", url: "https://shop.example/new" });
  } finally {
    await finish(mia);
  }
});

test("a player's question to a studio opens and leads back in that studio, whichever they work in by then", async ({
  page,
}, info) => {
  const mia = await someone(page, info, "635", "Mia"),
    at = new Date();
  try {
    const fern = await studioOf(mia, "Pixel Fern"),
      slug = await gameOf(mia, fern);
    await mia.db.helpThread.create({
      data: {
        game: { connect: { slug } },
        user: { connect: { id: mia.id } },
        topic: "save",
        state: "open",
        madeAt: at,
        lastAt: at,
        messages: {
          create: { user: { connect: { id: mia.id } }, fromMaker: false, words: "Where did my save go?", madeAt: at },
        },
      },
    });
    await openApp(page, "/make/inbox");
    await mia.db.studioMember.updateMany({ where: { userId: mia.id }, data: { working: false } });
    await page.getByRole("link", { name: /Moss Runner/ }).click();
    await expect(page.locator("[data-help-answer]")).toContainText("Where did my save go?");
    await page.locator("[data-help-answer]").getByRole("textbox").fill("It is back now.");
    await page.locator("[data-help-answer]").getByRole("button", { name: /^Send/ }).click();
    await page.locator("[data-help-answer]").getByRole("link").click();
    await expect(page).toHaveURL("/make/inbox?as=" + fern);
    await expect(page.locator("[data-studio-inbox]")).toContainText("Pixel Fern");
  } finally {
    await mia.db.helpThread.deleteMany({ where: { userId: mia.id } });
    await finish(mia);
  }
});

test("an Owner asks for another look at their studio's page from its own editor, and never about their own page", async ({
  page,
}, info) => {
  const mia = await someone(page, info, "631", "Mia");
  let fern = "";
  try {
    fern = await studioOf(mia, "Pixel Fern");
    await mia.db.makerPage.update({ where: { userId: fern }, data: { listed: false } });
    await mia.db.pageTakedown.create({
      data: { pageUserId: fern, reason: "copied", note: "", byId: mia.id, at: new Date() },
    });
    await mia.db.studioMember.updateMany({ where: { userId: mia.id }, data: { working: false } });
    await openApp(page, "/make/page");
    await expect(page.getByText("Ask us to look again")).toHaveCount(0);
    await openApp(page, "/make/page?as=" + fern);
    await mia.button("Ask us to look again").click();
    await page.getByRole("dialog").getByRole("textbox").fill("The logo is ours.");
    await page.getByRole("dialog").getByRole("button", { name: /Send/ }).click();
    await expect(page.locator("[data-look-again=asked]")).toBeVisible();
    expect(
      await mia.db.appeal.findMany({
        where: { userId: { in: [fern, mia.id] } },
        select: { userId: true, subjectKind: true },
      }),
    ).toEqual([{ userId: fern, subjectKind: "page" }]);
  } finally {
    await mia.db.appeal.deleteMany({ where: { userId: fern } });
    await mia.db.pageTakedown.deleteMany({ where: { pageUserId: fern } });
    await finish(mia);
  }
});

test("an Owner of a studio Ruken paused hears why and asks for another look, and works there again once it is back", async ({
  page,
}, info) => {
  const mia = await someone(page, info, "623", "Mia"),
    leo = await other(page, info, "627", "Leo");
  let fern = "";
  try {
    fern = await studioOf(mia, "Pixel Fern");
    await mia.db.studioMember.create({
      data: { studioId: fern, userId: leo.id, role: "numbers", joinedAt: new Date() },
    });
    const at = new Date();
    await mia.db.accountHold.create({
      data: {
        userId: fern,
        kind: "days",
        reason: "copied",
        fromAt: at,
        until: new Date(at.getTime() + 7 * 864e5),
        madeById: leo.id,
      },
    });
    await mia.db.moderationNotice.create({ data: { userId: fern, kind: "hold", reason: "copied", at } });
    await openApp(page, "/inbox");
    await page.getByRole("link", { name: /Ruken paused Pixel Fern/ }).click();
    const held = page.locator("[data-held-studio]");
    await waitForState(held, "owner");
    await expect(held).toContainText("Copying someone else's work");
    await checkPage(page);
    await mia.button("Ask us to look again").click();
    await page.getByRole("dialog").getByRole("textbox").fill("We drew it all ourselves.");
    await page.getByRole("dialog").getByRole("button", { name: /Send/ }).click();
    await expect(held).toContainText("We'll look again.");
    expect(
      await mia.db.appeal.findMany({ where: { userId: fern }, select: { words: true, subjectKind: true } }),
    ).toEqual([{ words: "We drew it all ourselves.", subjectKind: "hold" }]);
    // Leo reads that it is paused, and not why.
    await openApp(leo.page, "/studio/switch");
    await leo.page.getByRole("link", { name: /Pixel Fern.*paused by Ruken/ }).click();
    await waitForState(leo.page.locator("[data-held-studio]"), "member");
    await expect(leo.page.locator("[data-held-studio]")).not.toContainText("Copying");
    await checkPage(leo.page);
    await mia.db.accountHold.updateMany({ where: { userId: fern }, data: { liftedAt: new Date() } });
    await openApp(page, "/make");
    await expect(page.getByRole("link", { name: "Pixel Fern Owner · name, team, helpers and history" })).toBeVisible();
  } finally {
    // Staff would find these in their list, in other journeys.
    await mia.db.appeal.deleteMany({ where: { userId: fern } });
    await mia.db.accountHold.deleteMany({ where: { userId: fern } });
    await mia.db.moderationNotice.deleteMany({ where: { userId: fern } });
    await finish(mia, leo);
  }
});

test("a maker moves a game they already have into their studio, and players find the same game under the studio's name", async ({
  page,
}, info) => {
  const mia = await someone(page, info, "637", "Mia");
  try {
    const slug = await gameOf(mia, mia.id),
      fern = await studioOf(mia, "Pixel Fern");
    // One Ruken is checking stays where it is, and says why.
    const waiting = await gameOf(mia, mia.id);
    await mia.db.game.update({ where: { slug: waiting }, data: { name: "Fog", state: "waiting" } });
    await openApp(page, "/make");
    await page.getByRole("link", { name: "Move one of your games here" }).click();
    const move = page.locator("[data-move-game]");
    await waitForState(move, "ready");
    await expect(move).toContainText("We're checking it now.");
    await expect(page.getByRole("radio", { name: /Fog/ })).toBeDisabled();
    await checkPage(page);
    await clearOfMenu(page);
    await mia.button("Move it").press("Enter");
    const asked = page.getByRole("dialog");
    await expect(asked).toContainText("Move Moss Runner to Pixel Fern?");
    await checkPage(page);
    await asked.getByRole("button", { name: "Move it", exact: true }).press("Enter");
    await expect(page.getByRole("status")).toHaveText("Moved. The game is here now.");
    const games = page.locator("#games");
    await waitForState(games, "ready");
    await expect(games).toContainText("Moss Runner");
    await expect(games).not.toContainText("Fog");
    await expect(page.getByRole("link", { name: "Pixel Fern Owner · name, team, helpers and history" })).toBeVisible();
    await clearOfMenu(page);
    await checkPage(page);
    expect(
      await mia.db.game.findMany({
        where: { slug: { in: [slug, waiting] } },
        select: { slug: true, makerUserId: true, state: true },
        orderBy: { name: "desc" },
      }),
    ).toEqual([
      { slug, makerUserId: fern, state: "live" },
      { slug: waiting, makerUserId: mia.id, state: "waiting" },
    ]);
    await openApp(page, "/g/" + slug);
    await expect(page.getByText("Pixel Fern", { exact: true }).first()).toBeVisible();
  } finally {
    // What didn't move goes along too, or it would hold on to Mia's account.
    const kept = await mia.db.studioMember.findFirst({ where: { userId: mia.id } });
    if (kept)
      await mia.db.game.updateMany({
        where: { makerUserId: mia.id },
        data: { makerUserId: kept.studioId, state: "taken_down" },
      });
    await finish(mia);
  }
});

test("someone picks where they work, says no to an invite, shows on a studio's page again, and is taken off its team", async ({
  page,
}, info) => {
  const mia = await someone(page, info, "237", "Mia"),
    jo = await other(page, info, "241", "Jo"),
    name = "Moss " + mia.id.slice(0, 8);
  try {
    const studioId = await studioOf(mia, name),
      slug = await gameOf(mia, studioId);
    const memberOf = (userId: string) => mia.db.studioMember.findMany({ where: { studioId, userId } });

    // Where they work is kept: the Studio opens there the next time too.
    const works = async (where: string, shows: string) => {
      await openApp(page, "/studio/switch");
      await waitForState(page.locator("[data-studio-switch]"), "ready");
      await page
        .locator("[data-studio-switch]")
        .getByRole("button", { name: new RegExp("^" + where) })
        .press("Enter");
      await expect(page).toHaveURL(/\/make$/);
      await openApp(page, "/make");
      await expect(page.getByRole("link", { name: new RegExp(shows) })).toBeVisible();
    };
    await works("Mia", "Mia Your own studio");
    await expect(page.getByRole("link", { name: /Moss Runner/ })).toHaveCount(0);
    await works(name, "Moss Runner");

    // Jo is asked on, and says no.
    await openApp(page, "/studio/team/" + studioId);
    const people = page.locator("[data-people]");
    await mia.button("Invite someone").click();
    await page.getByLabel("Their Ruken name or link").fill(jo.handle);
    await mia.button("Send invite").click();
    await expect(people).toContainText("waiting for a yes");
    await openApp(jo.page, "/inbox");
    const asked = jo.page.getByRole("link", { name: `Mia asked you to join ${name}` });
    await asked.click();
    await jo.button("No thanks").click();
    await expect(jo.page).toHaveURL(/\/inbox$/);
    await openApp(jo.page, "/inbox");
    await expect(asked).toHaveCount(0);
    expect(await memberOf(jo.id)).toEqual([]);
    await openApp(page, "/studio/team/" + studioId);
    await expect(people).not.toContainText("Jo");

    // On the team but hidden, Jo shows on the studio's page again.
    await mia.db.studioMember.create({
      data: { studioId, userId: jo.id, role: "numbers", joinedAt: new Date(), working: true, shown: false },
    });
    await openApp(jo.page, "/studio/team/" + studioId);
    const shown = jo.page.getByRole("switch", { name: "Show me on the studio's page" });
    await expect(shown).not.toBeChecked();
    await shown.click();
    await expect(shown).toBeChecked();
    await expect(jo.page.locator("[data-people]")).not.toContainText("hidden from the page");
    const { handle: address } = await mia.db.makerPage.findUniqueOrThrow({ where: { userId: studioId } });
    await openApp(page, "/@" + address);
    await expect(page.getByRole("region", { name: "The team" }).getByRole("link")).toHaveText([/Mia/, /Jo/]);

    // Taken off the team, which asks first, Jo can't open its games.
    expect((await jo.page.request.get("/make/" + slug)).status()).toBe(200);
    await openApp(page, "/studio/team/" + studioId);
    await people.getByRole("button", { name: /^Jo / }).click();
    await mia.button("Remove Jo from the team").click();
    const sure = page.getByRole("dialog", { name: "Remove Jo from the team?" });
    await pageHasSettled(page, "dialog[open]");
    await checkPage(page);
    await sure.getByRole("button", { name: "Remove", exact: true }).click();
    await expect(page.getByText("Jo is off the team")).toBeVisible();
    await expect(people).not.toContainText("Jo");
    expect(await memberOf(jo.id)).toEqual([]);
    expect((await jo.page.request.get("/make/" + slug)).status()).toBe(404);
  } finally {
    await finish(mia, jo);
  }
});
