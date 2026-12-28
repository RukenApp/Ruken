import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { settingsFixture } from "../../support/settings.ts";
import { openApp } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

type Person = Awaited<ReturnType<typeof someone>>;
/** Someone with a page of their own, on a page of the browser's own. */
async function someone(page: Page, info: TestInfo, area: string, name: string) {
  const fixture = await settingsFixture(page, info, area), handle = name.toLowerCase() + "-" + fixture.id.slice(0, 8);
  await fixture.db.user.update({ where: { id: fixture.id }, data: { name } });
  await fixture.db.makerPage.create({ data: { userId: fixture.id, name, handle, listed: true } });
  return { ...fixture, page, name, handle, button: (name: string) => page.getByRole("button", { name, exact: true }) };
}
const other = async (page: Page, info: TestInfo, area: string, name: string) =>
  someone(await (await page.context().browser()!.newContext({ baseURL: info.project.use.baseURL, viewport: page.viewportSize() })).newPage(), info, area, name);
/** Where nothing is left to scroll under the menu, which is along the bottom of an upright phone and the top of one on its side. */
const clearOfMenu = (page: Page) => page.evaluate(() => scrollTo({ top: innerHeight > innerWidth ? document.documentElement.scrollHeight : 0, behavior: "instant" }));
/** A studio of theirs, as starting one leaves it. */
async function studioOf({ db, id }: Person, name: string) {
  const at = new Date(Date.now() - 60_000);
  const made = await db.user.create({ data: { name, email: `studio-${crypto.randomUUID()}@studio.invalid`, adultOn: new Date("2020-01-01"),
    makerPage: { create: { name, handle: "s-" + crypto.randomUUID().slice(0, 12), listed: true } }, studio: { create: { startedAt: at } } } });
  await db.studioMember.create({ data: { studioId: made.id, userId: id, role: "owner", joinedAt: at, working: true } });
  return made.id;
}
async function gameOf({ db }: Person, makerUserId: string) {
  const letters = Array.from(crypto.getRandomValues(new Uint8Array(10)), byte => "abcdefghijklmnopqrstuvwxyz"[byte % 26]).join("");
  const { id, slug } = await db.game.create({ data: { publicId: letters, slug: "team-" + letters, makerUserId, name: "Moss Runner", oneLine: "Run on moss.", playsOn: "phone_and_computer", repoFullName: "acme/game", ageRating: "age_3" } });
  const pull = await db.gamePull.create({ data: { id: crypto.randomUUID(), gameId: id, commitSha: "a".repeat(40), fileCount: 1, totalBytes: 10n, connectHosts: [], pulledAt: new Date() } });
  await db.game.update({ where: { id }, data: { state: "live", livePullId: pull.id } });
  return slug;
}
/** A game holds on to its maker, so what was made here stays, out of every other journey's way. */
async function finish(...people: Person[]) {
  const [{ db }] = people as [Person], ids = people.map(({ id }) => id);
  try {
    const studios = (await db.studioMember.findMany({ where: { userId: { in: ids } }, select: { studioId: true } })).map(row => row.studioId);
    await db.game.updateMany({ where: { makerUserId: { in: studios }, state: "live" }, data: { state: "taken_down" } });
    await db.inboxState.deleteMany({ where: { userId: { in: [...ids, ...studios] } } });
    await db.studioInvite.deleteMany({ where: { OR: [{ byId: { in: ids } }, { userId: { in: ids } }] } });
    await db.studioMember.deleteMany({ where: { studioId: { in: studios } } });
    await db.studio.deleteMany({ where: { userId: { in: studios } } });
  } finally { for (const person of people) await person.finish(); }
}

test("someone starts a studio and asks a friend on, who sees its numbers and nothing else until they are made an Owner", async ({ page }, info) => {
  const mia = await someone(page, info, "602", "Mia"), jo = await other(page, info, "608", "Jo");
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
    await expect(games).toContainText("Owner · team and settings");
    await clearOfMenu(page);
    await checkPage(page);
    const { studioId } = await mia.db.studioMember.findFirstOrThrow({ where: { userId: mia.id } });
    const slug = await gameOf(mia, studioId);

    // An invite, taken back, and sent again.
    await page.getByRole("link", { name: new RegExp(name) }).click();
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
    expect((await jo.page.request.post(`/api/make/${slug}/state`, { headers, data: { action: "take-off" } })).status()).toBe(403);
    expect(await (await jo.page.request.post(`/api/studios/${studioId}`, { headers, data: { do: "role", who: jo.handle, role: "owner" } })).json()).toEqual({ problem: "gone" });
    await openApp(jo.page, `/studio/team/${studioId}`);
    await expect(jo.button("Invite someone")).toHaveCount(0);
    const shown = jo.page.getByRole("switch", { name: "Show me on the studio's page" });
    await shown.click();
    await expect(shown).not.toBeChecked();
    await expect(jo.page.locator("[data-people]")).toContainText("hidden from the page");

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
    expect((await page.goto(`/studio/team/${studioId}`))?.status()).toBe(404);
  } finally { await finish(mia, jo); }
});

test("the only Owner of a studio says who takes over, or closes it for good", async ({ page }, info) => {
  const mia = await someone(page, info, "609", "Mia"), leo = await other(page, info, "612", "Leo");
  try {
    const kept = await studioOf(mia, "Pixel Fern");
    await mia.db.studioMember.create({ data: { studioId: kept, userId: leo.id, role: "numbers", joinedAt: new Date() } });
    await openApp(page, `/studio/team/${kept}`);
    const leave = mia.button("Leave Pixel Fern"), dialog = page.getByRole("dialog");
    await leave.press("Enter");
    await expect(dialog).toContainText("Who takes over Pixel Fern?");
    await checkPage(page);
    await mia.button("Stay on the team").press("Enter");
    await expect(leave).toBeFocused();
    await leave.press("Enter");
    await mia.button("Make Leo an Owner and leave").press("Enter");
    await expect(page.getByRole("link", { name: "Mia Your own studio" })).toBeVisible();
    expect(await mia.db.studioMember.findMany({ where: { studioId: kept }, select: { userId: true, role: true } })).toEqual([{ userId: leo.id, role: "owner" }]);

    const closed = await studioOf(mia, "Frog Friends"), slug = await gameOf(mia, closed);
    await openApp(page, "/make");
    await page.getByRole("link", { name: "Frog Friends Owner · team and settings" }).click();
    await mia.button("Leave Frog Friends").click();
    await page.getByRole("radio", { name: /Take the games off Ruken/ }).click();
    await mia.button("Next").click();
    await expect(dialog).toContainText("Close Frog Friends for good?");
    await expect(dialog).toContainText("Nobody can undo this.");
    await mia.button("Close it").click();
    await expect(page.getByRole("link", { name: "Mia Your own studio" })).toBeVisible();
    expect(await mia.db.game.findUniqueOrThrow({ where: { slug }, select: { state: true } })).toEqual({ state: "taken_off" });
    expect((await page.goto(`/studio/team/${closed}`))?.status()).toBe(404);
  } finally {
    // The hourly job would clear the closed one. No other journey should find it due.
    await mia.db.deletionRequest.updateMany({ where: { user: { email: { endsWith: "@studio.invalid" }, status: "pending_deletion" } }, data: { cancelledAt: new Date() } });
    await finish(mia, leo);
  }
});
