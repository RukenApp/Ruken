// A version for grown-ups beside the one for everyone (spec slice 4b, versions players pick): its maker adds it, a checker plays it
// and lets it in, and a player who has shown their age picks it. Nobody else is told that there is one.
import { expect, test } from "@playwright/test";
import { openApp } from "../../support/phone.ts";
import { player, playing } from "../../support/playing.ts";
import { passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { keepTexted, settingsFixture } from "../../support/settings.ts";
import { completeGame, studio } from "../../support/studio.ts";
import { waitForState } from "../../support/wait.ts";
import { zipOf } from "../../support/zip.ts";
import { checkPage } from "../inbox/check-page.ts";

test("a maker adds a version for grown-ups, a checker lets it in, and only a grown-up player gets to pick it", async ({
  page,
  browser,
}, info) => {
  const fixture = await studio(page, info, "748"),
    { db, slug, button } = fixture;
  const open = async () =>
    (await browser.newContext({ baseURL: info.project.use.baseURL, viewport: page.viewportSize() })).newPage();
  const [desk, other, visitor] = [await open(), await open(), await open()],
    checker = await settingsFixture(desk, info, "749"),
    member = await player(other);
  const screen = page.locator("[data-edition-screen]"),
    question = page.locator("[data-edition-question]");
  try {
    const { base } = await completeGame(page, fixture);
    await db.game.update({ where: { slug }, data: { releasedAt: new Date(0) } });
    await openApp(page, base + "/versions");
    await page.getByRole("link", { name: "Add a version" }).click();
    await waitForState(question, "blank");
    await page.getByRole("textbox", { name: "What's it called?" }).fill("Uncensored version");
    await page
      .getByRole("textbox", { name: "What's different, in a few words?" })
      .fill("More blood and scarier bosses.");
    await page.getByRole("radio", { name: /^Grown-ups only/ }).click();
    await waitForState(question, "ready");
    await checkPage(page);
    await button("Add it").click();
    await waitForState(screen, "draft");
    await expect(screen.locator("[data-needs]")).toContainText("Add its files.");
    await expect(button("Send it for a check")).toHaveCount(0);

    await page.getByRole("link", { name: "Change: Its files" }).click();
    await page.getByRole("radio", { name: /^On my computer/ }).click();
    await page.locator("[data-zip] input").setInputFiles({
      name: "uncensored.zip",
      mimeType: "application/zip",
      buffer: Buffer.from(
        await zipOf([
          {
            path: "index.html",
            content: "<!doctype html><title>Moss</title><h1>Uncensored</h1><canvas></canvas>",
            deflate: true,
          },
        ]),
      ),
    });
    await waitForState(page.locator("[data-zip]"), "done");
    await checkPage(page);
    await button("Save").click();
    await waitForState(screen, "draft");
    await expect(screen).toContainText("uncensored.zip");

    // What is in it has to come out 18+.
    await page.getByRole("link", { name: "Change: What's in it" }).click();
    await page.getByRole("radio", { name: "A little nudity", exact: true }).click();
    await expect(question.getByRole("alert")).toContainText("Yours comes out younger.");
    await expect(button("Save")).toBeDisabled();
    await page.getByRole("radio", { name: "Nudity or sex scenes, nothing shown in detail", exact: true }).click();
    await button("Save").click();
    await waitForState(screen, "draft");
    await expect(screen).toContainText("It comes out 18+");
    await checkPage(page);
    await button("Send it for a check").press("Enter");
    await waitForState(screen, "waiting");
    await expect(screen.getByRole("heading", { name: "Uncensored version" })).toBeFocused();
    const { id } = await db.gameEdition.findFirstOrThrow({ where: { game: { slug } } });

    // Nobody can pick it, or open it by its address, before a yes.
    await openApp(other, `/play/${slug}?version=uncensored-version`);
    await expect(other).toHaveURL(`/play/${slug}`);

    await passStaffDoor(db, desk.context(), checker.id, { id: checker.sessionId });
    await openApp(desk, "/staff/store/" + id);
    const staff = desk.locator(".staff"),
      press = (name: string) => desk.getByRole("button", { name, exact: true });
    await waitForState(staff, "ready");
    await checkPage(desk);
    await press("Play it yourself").click();
    await waitForState(desk.locator(".session"), "ready");
    await expect(desk.locator(".session iframe").contentFrame().getByRole("heading")).toHaveText("Uncensored");
    await press("Stop playing").click();
    await press("Let it in").click();
    await desk.getByRole("dialog").getByRole("button", { name: "Let it in", exact: true }).click();
    await waitForState(staff, "decided");

    // A player who has shown their age picks it, with keys alone.
    await member.showsAge();
    await openApp(other, "/g/" + slug);
    const game = other.locator("[data-game-page]"),
      card = other.getByRole("dialog");
    await waitForState(game, "ready");
    await game.getByRole("button", { name: "Play", exact: true }).first().press("Enter");
    await expect(card).toContainText("Which one?");
    await expect(card.getByRole("radio", { name: /^For everyone/ })).toBeChecked();
    await checkPage(other);
    await card.getByRole("radio", { name: /^For everyone/ }).press("ArrowDown");
    await expect(card.getByRole("radio", { name: /^Uncensored version/ })).toBeChecked();
    await card.getByRole("button", { name: "Play", exact: true }).press("Enter");
    await expect((await playing(other)).contentFrame().getByRole("heading")).toHaveText("Uncensored");

    // Somebody signed out sees the game as it was.
    await openApp(visitor, "/g/" + slug);
    await waitForState(visitor.locator("[data-game-page]"), "ready");
    await visitor.getByRole("button", { name: "Play", exact: true }).first().click();
    await expect(visitor.getByText("Which one?")).toHaveCount(0);
    expect(await (await visitor.request.get("/g/" + slug)).text()).not.toContain("Uncensored");

    // Thrown away, it is gone for everyone.
    await openApp(page, base + "/versions/uncensored-version");
    await waitForState(screen, "live");
    await button("Throw it away").click();
    await checkPage(page);
    await page.getByRole("dialog").getByRole("button", { name: "Throw it away", exact: true }).click();
    await expect(page.locator("[data-editions]")).toBeVisible();
    await expect(page.locator("[data-edition]")).toHaveCount(0);
    await openApp(other, "/g/" + slug);
    await waitForState(game, "ready");
    await game.getByRole("button", { name: "Play", exact: true }).first().click();
    await playing(other);
  } finally {
    await takeOffStaff(db, checker.id);
    await keepTexted(checker);
    await member.cleanup();
    await Promise.all([desk, other, visitor].map(one => one.context().close()));
    await fixture.finish();
  }
});

test("a maker takes a version's files from GitHub, and the game's own files stay as they were", async ({
  page,
}, info) => {
  const fixture = await studio(page, info, "257"),
    { db, slug, button, pick } = fixture,
    screen = page.locator("[data-edition-screen]");
  try {
    const { base, pull } = await completeGame(page, fixture),
      own = () => db.game.findUniqueOrThrow({ where: { slug }, select: { livePullId: true, pendingPullId: true } }),
      before = await own();
    const at = new Date(),
      edition = { code: "short-one", name: "Short one", line: "Three levels.", adults: false };
    await db.gameEdition.create({ data: { gameId: pull.gameId, ...edition, createdAt: at, changedAt: at } });
    await openApp(page, base + "/versions/short-one");
    await waitForState(screen, "draft");
    await page.getByRole("link", { name: "Change: Its files" }).click();
    await pick("star-quest");
    await button("Get these files").click();
    await waitForState(screen, "draft");
    await expect(screen).toContainText("star-quest");
    await openApp(page, base + "/versions/short-one");
    await expect(screen).toContainText("star-quest");
    await expect(screen).not.toContainText("Add its files.");
    expect(await own()).toEqual(before);
  } finally {
    await fixture.finish();
  }
});
