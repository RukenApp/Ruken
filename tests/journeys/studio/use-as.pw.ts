import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { clip } from "../../support/feed-actions.ts";
import { openApp } from "../../support/phone.ts";
import { settingsFixture } from "../../support/settings.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

/** Someone with a page of their own, in a browser of their own. */
async function someone(page: Page, info: TestInfo, area: string, name: string) {
  const fixture = await settingsFixture(page, info, area),
    handle = name.toLowerCase() + "-" + fixture.id.slice(0, 8);
  await fixture.db.user.update({ where: { id: fixture.id }, data: { name } });
  await fixture.db.makerPage.create({ data: { userId: fixture.id, name, handle, listed: true } });
  return { ...fixture, page, name, handle };
}
const elsewhere = async (page: Page, info: TestInfo) =>
  (
    await page.context().browser()!.newContext({ baseURL: info.project.use.baseURL, viewport: page.viewportSize() })
  ).newPage();
type Person = Awaited<ReturnType<typeof someone>>;

/** A studio that these people are on the team of, and that `fan` follows. */
async function studioOf(mia: Person, jo: Person, fan: Person) {
  const at = new Date(Date.now() - 60_000),
    name = "Fern " + mia.id.slice(0, 6),
    handle = "fern-" + crypto.randomUUID().slice(0, 12);
  const { id } = await mia.db.user.create({
    data: {
      name,
      email: `studio-${crypto.randomUUID()}@studio.invalid`,
      adultOn: new Date("2020-01-01"),
      makerPage: { create: { name, handle, listed: true } },
      studio: { create: { startedAt: at } },
    },
  });
  await mia.db.studioMember.createMany({
    data: [
      { studioId: id, userId: mia.id, role: "owner", joinedAt: at, working: false },
      { studioId: id, userId: jo.id, role: "numbers", edits: true, joinedAt: at, working: false },
    ],
  });
  await mia.db.makerFollow.create({ data: { followerId: fan.id, makerId: id, followedAt: new Date() } });
  return { id, name, handle };
}
/** Presses the name on their own page, and picks whom to use Ruken as. */
async function use({ page }: Person, now: string, next: string) {
  await openApp(page, "/me");
  await page.getByRole("button", { name: `${now}. Use Ruken as someone else` }).click();
  const list = page.locator("[data-use-as]");
  await waitForState(list, "ready");
  await expect(list.locator('[aria-pressed="true"]')).toContainText(now);
  await list.getByRole("button", { name: next }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(next);
}

test("a studio follows back, its team sees who did it, and no press lands on an account its page didn't show", async ({
  page,
}, info) => {
  const mia = await someone(page, info, "612", "Mia"),
    jo = await someone(await elsewhere(page, info), info, "613", "Jo"),
    leo = await someone(await elsewhere(page, info), info, "614", "Leo"),
    { db } = mia;
  const fern = await studioOf(mia, jo, leo);
  const follows = async () =>
    (await db.makerFollow.findMany({ where: { makerId: leo.id } })).map(({ followerId }) => followerId).toSorted();
  try {
    await openApp(page, "/me");
    await page.getByRole("button", { name: "Mia. Use Ruken as someone else" }).click();
    const list = page.locator("[data-use-as]");
    await waitForState(list, "ready");
    await expect(list.getByRole("button", { name: fern.name })).toContainText(/Owner\s*1 new/);
    await checkPage(page);
    await page.getByRole("button", { name: "Close" }).click();
    await use(mia, "Mia", fern.name);
    await expect(page).toHaveURL("/@" + fern.handle);
    await expect(page.getByRole("tab", { name: "Library" })).toHaveCount(0);
    await expect(page.getByText("Only Owners and people who can edit see this")).toBeVisible();
    await checkPage(page);

    // The menu shows who they are on every page by the picture alone, and the inbox is the studio's.
    await openApp(page, "/inbox");
    const you = page.getByRole("link", { name: "You: " + fern.name });
    await expect(you).toBeVisible();
    await expect(you).not.toContainText(fern.name);
    const row = page.getByRole("listitem").filter({ hasText: "Leo started following you" });
    await row.getByRole("button", { name: "Follow back: Leo" }).click();
    await expect(page.getByRole("status", { name: "Notice" }).or(page.locator(".toast"))).toContainText(
      "Followed as " + fern.name,
    );
    await expect(row.getByRole("button", { name: "Following: Leo" })).toBeVisible();
    expect(await follows()).toEqual([fern.id]);
    await checkPage(page);

    // Its team reads who it was. Leo hears only of the studio.
    await openApp(page, "/make/studio/did?as=" + fern.id);
    const did = page.locator("#did");
    await waitForState(did, "ready");
    await expect(did.locator("[data-act=follow]")).toContainText("You followed Leo");
    await checkPage(page);
    await openApp(leo.page, "/inbox");
    await expect(leo.page.getByText(fern.name + " started following you")).toBeVisible();
    await expect(leo.page.getByText("Mia")).toHaveCount(0);

    // Two tabs: they go back to themselves in one, and press in the other.
    const second = await page.context().newPage();
    await openApp(second, "/@" + leo.handle);
    await expect(second.getByRole("link", { name: "You: " + fern.name })).toBeVisible();
    await use(mia, fern.name, "Mia");
    await second.locator("[data-maker-page] .follow").click();
    const outdated = second.getByRole("dialog", { name: "This page is out of date" });
    await expect(outdated).toContainText("nothing was saved");
    await checkPage(second);
    expect(await follows()).toEqual([fern.id]);
    await outdated.getByRole("button", { name: "Load it again" }).click();
    await expect(second.getByRole("link", { name: "You", exact: true })).toBeVisible();
    await second.locator("[data-maker-page] .follow[data-following=false]").click();
    await expect.poll(follows).toEqual([fern.id, mia.id].toSorted());
    await second.close();

    // Someone who can edit uses it too, until an Owner lets them go in the middle of it.
    await use(jo, "Jo", fern.name);
    await expect(jo.page.getByRole("link", { name: "Edit page" })).toHaveCount(0);
    await openApp(jo.page, "/@" + leo.handle);
    await openApp(page, "/studio/team/" + fern.id);
    await expect(page.locator("[data-level=edit]")).toContainText("Uses Ruken as " + fern.name);
    await checkPage(page);
    await page.locator("[data-level=edit]").getByRole("button", { name: /^Jo/ }).click();
    await page.getByRole("button", { name: "Remove Jo from the team" }).click();
    await page.getByRole("button", { name: "Remove", exact: true }).click();
    await expect(page.getByText("Jo is off the team")).toBeVisible();
    await jo.page.locator("[data-maker-page] .follow").click();
    await expect(jo.page.getByRole("dialog", { name: "This page is out of date" })).toBeVisible();
    expect(await follows()).toEqual([fern.id, mia.id].toSorted());
    // The next page can't be opened while this one is still on its way.
    const loaded = jo.page.waitForEvent("load");
    await jo.page.getByRole("button", { name: "Load it again" }).click();
    await loaded;
    await expect(jo.page.getByRole("link", { name: "You", exact: true })).toBeVisible();
    await openApp(jo.page, "/me");
    await expect(jo.page.getByRole("heading", { level: 1 })).toHaveText("Jo");
    await openApp(jo.page, "/make/studio/did?as=" + fern.id);
    await expect(jo.page).toHaveURL("/make");
    await expect(jo.page.getByText(fern.name)).toHaveCount(0);
  } finally {
    await db.studioAct.deleteMany({ where: { studioId: fern.id } });
    await db.commandReceipt.deleteMany({ where: { userId: { in: [mia.id, jo.id, leo.id, fern.id] } } });
    await db.inboxState.deleteMany({ where: { userId: { in: [mia.id, jo.id, leo.id, fern.id] } } });
    await db.makerFollow.deleteMany({
      where: { OR: [{ makerId: { in: [fern.id, leo.id] } }, { followerId: fern.id }] },
    });
    await db.studioMember.deleteMany({ where: { studioId: fern.id } });
    await db.studio.deleteMany({ where: { userId: fern.id } });
    await db.makerPage.deleteMany({ where: { userId: fern.id } });
    await db.user.deleteMany({ where: { id: fern.id } });
    for (const person of [mia, jo, leo]) await person.finish();
  }
});

test("the feed left open while they switch in another tab starts again as the studio", async ({ page }, info) => {
  const mia = await someone(page, info, "615", "Mia"),
    leo = await someone(await elsewhere(page, info), info, "616", "Leo"),
    { db } = mia,
    fern = await studioOf(mia, leo, leo),
    like = page.locator('[data-action="like"]'),
    everyone = { in: [mia.id, leo.id, fern.id] },
    likes = async () => (await db.gameMark.findMany({ where: { userId: everyone } })).map(({ userId }) => userId);
  try {
    await clip(page);
    await like.click();
    await waitForState(like, "on");
    expect(await likes()).toEqual([mia.id]);
    const second = await page.context().newPage();
    await use({ ...mia, page: second }, "Mia", fern.name);
    await second.close();

    // What friends did is a person's, so Followed leads back to the feed. Nothing they liked themselves shows there now.
    await page.getByRole("tab", { name: "Followed" }).click();
    await expect(page.getByRole("link", { name: "You: " + fern.name })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Followed" })).toHaveCount(0);
    await waitForState(like, "off");
    await like.click();
    await expect(page.locator(".toast")).toContainText("Liked as " + fern.name);
    await waitForState(like, "on");
    expect((await likes()).toSorted()).toEqual([mia.id, fern.id].toSorted());
    await checkPage(page);
  } finally {
    await db.studioAct.deleteMany({ where: { studioId: fern.id } });
    await db.commandReceipt.deleteMany({ where: { userId: everyone } });
    await db.inboxState.deleteMany({ where: { userId: everyone } });
    await db.gameMark.deleteMany({ where: { userId: everyone } });
    await db.makerFollow.deleteMany({ where: { makerId: fern.id } });
    await db.studioMember.deleteMany({ where: { studioId: fern.id } });
    await db.studio.deleteMany({ where: { userId: fern.id } });
    await db.makerPage.deleteMany({ where: { userId: fern.id } });
    await db.user.deleteMany({ where: { id: fern.id } });
    for (const person of [mia, leo]) await person.finish();
  }
});
