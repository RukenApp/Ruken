import { expect, test, type Page } from "@playwright/test";
import { openApp, pageRoot } from "../../support/phone.ts";
import { player, playing } from "../../support/playing.ts";
import { completeGame, studio } from "../../support/studio.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";
import { member } from "../inbox/member.ts";
import { words as makerWords } from "../../../src/lib/words/maker/en.ts";
import { MAKER_AGREEMENT_VERSION } from "../../../src/features/games/agreement.ts";

type Studio = Awaited<ReturnType<typeof studio>>;
type Game = Awaited<ReturnType<typeof completeGame>>;

/** A person at Ruken let the game in long ago, so what waits now is a change to it. */
const letInBefore = ({ db }: Studio, { pull }: Game) =>
  db.gameReview.create({
    data: {
      gameId: pull.gameId,
      pullId: pull.id,
      staffUserId: "seed-staff-one",
      decision: "accepted",
      decidedAt: new Date("2000-01-07"),
    },
  });
/** What a person at Ruken says of what waits, as it stands now. */
async function staffSay(page: Page, { db, slug }: Studio, say: object) {
  const { changedAt } = await db.game.findUniqueOrThrow({ where: { slug } });
  const answer = await page.request.post("/jobs/review", {
    headers: { authorization: "Bearer local-journeys-only" },
    data: { ...say, game: slug, seen: changedAt!.toISOString() },
  });
  expect(answer.status(), await answer.text()).toBe(200);
}
const sent = (page: Page) =>
  expect(page.getByText("We're looking at it. Come back here to see when it's live.")).toBeVisible();

test("a maker lists a website the machine found in their files, then sends the game", async ({ page }, info) => {
  const fixture = await studio(page, info, "746"),
    { db, id, slug, button, pick } = fixture;
  try {
    const { base, link } = await completeGame(page, fixture, false),
      files = page.locator("[data-files]"),
      report = page.locator("#autocheck");
    await db.makerAgreement.create({ data: { userId: id, version: MAKER_AGREEMENT_VERSION, acceptedAt: new Date() } });
    // Another project takes the place of the copied one. Its page names a website that the maker didn't list.
    await openApp(page, base + "/files?onechange&check");
    await waitForState(files, "copied");
    await pick("star-quest");
    await button("Copy my game").click();
    await waitForState(files, "copied");
    await button("Save").click();
    await waitForState(page.locator("#check"), "ready");
    await expect(page.getByText("Our machine found a website you didn't list.")).toBeVisible();
    await link("See the report").click();
    await waitForState(report, "found");
    await expect(report).toContainText("outside.example");
    await checkPage(page);
    // The website is written in already, and the copy is made again with it.
    await link("Add it").click();
    await waitForState(pageRoot(page), "ready");
    await expect(page.locator("textarea")).toHaveValue("outside.example");
    await button("Copy my game").click();
    await waitForState(files, "copied");
    await button("Save").click();
    await waitForState(page.locator("#check"), "ready");
    await link("See the report").click();
    await waitForState(report, "clean");
    await expect(report).toContainText("Talks only to websites you listed");
    await link("Check it, then send").click();
    await page.getByRole("checkbox", { name: makerWords.studio.theirs.yes }).check();
    await button("Send for a check").click();
    await waitForState(page.locator("#live"), "waiting");
    const game = await db.game.findUniqueOrThrow({ where: { slug }, include: { pendingPull: true } });
    expect(game.connectHosts).toEqual(["outside.example"]);
    expect(game.pendingPull).toMatchObject({ connectHosts: ["outside.example"] });
  } finally {
    // Nothing stays in the queue that staff read.
    await db.game.update({ where: { slug }, data: { state: "thrown_away", pendingSince: null, pendingPullId: null } });
    await fixture.finish();
  }
});

test("a live game's update is changed, and players read the old one until it is checked", async ({
  page,
  browser,
}, info) => {
  const fixture = await studio(page, info, "747"),
    { db, id: makerId, slug, button } = fixture;
  const reader = await browser.newPage({ baseURL: info.project.use.baseURL!, viewport: page.viewportSize() }),
    fan = await member(reader, info, "748");
  try {
    const game = await completeGame(page, fixture),
      { base, link, pull } = game,
      post = page.locator("#r-post");
    await letInBefore(fixture, game);
    await db.makerFollow.create({ data: { makerId, followerId: fan.userId, followedAt: new Date() } });
    await openApp(page, base + "/page/post");
    await waitForState(post, "ready");
    await page.getByRole("textbox").first().fill("A new level");
    await page.locator("textarea").fill("Climb the cliffs.");
    await button("Save").click();
    await waitForState(page.locator("#r-page"), "ready");
    await button("Send changes for a check").click();
    await sent(page);
    await staffSay(page, fixture, { do: "accept" });
    // They didn't ask to tell anybody, so a follower hears nothing yet.
    await fan.open("empty");

    await openApp(page, base + "/page");
    await expect(page.getByText("On the page")).toBeVisible();
    await link("Change").click();
    await waitForState(post, "ready");
    await expect(page.getByRole("heading", { name: "Change this update" })).toBeVisible();
    await expect(page.getByRole("textbox").first()).toHaveValue("A new level");
    await expect(page.locator("textarea")).toHaveValue("Climb the cliffs.");
    await page.locator("textarea").fill("Climb the cliffs, then slide down.");
    await page.getByRole("switch", { name: /Tell my followers/ }).press("Space");
    await checkPage(page);
    await button("Save").click();
    await waitForState(page.locator("#r-page"), "ready");
    await expect(page.locator(".row").filter({ hasText: "A new level" })).toContainText("Waiting for a check");
    // Players still read the old words.
    await openApp(reader, "/g/" + slug);
    await expect(reader.getByText("Climb the cliffs.", { exact: true })).toBeVisible();
    await expect(reader.getByText("then slide down")).toHaveCount(0);
    await openApp(page, base + "/page");
    await button("Send changes for a check").click();
    await sent(page);
    await staffSay(page, fixture, { do: "accept" });
    await openApp(reader, "/g/" + slug);
    await expect(reader.getByText("Climb the cliffs, then slide down.")).toBeVisible();
    expect(
      await db.gameUpdate.findMany({ where: { gameId: pull.gameId }, select: { title: true, heldTitle: true } }),
    ).toEqual([{ title: "A new level", heldTitle: null }]);
    await fan.open();
    await expect(fan.screen.getByRole("listitem")).toHaveText([/A new level/]);
  } finally {
    await fan.finish();
    await reader.close();
    await fixture.finish();
  }
});

test("a live game's change is sent back, fixed and sent again, and another is taken back whole", async ({
  page,
}, info) => {
  const fixture = await studio(page, info, "749"),
    { db, slug, button } = fixture;
  try {
    const game = await completeGame(page, fixture),
      { base, link, pull } = game,
      fix = page.locator("#sentback"),
      held = page.locator("#live [data-state=held]");
    await letInBefore(fixture, game);
    const about = async (words: string) => {
      await page.locator("textarea").fill(words);
      await button("Save").click();
    };
    await openApp(page, base + "/about?onechange");
    await about("Catch ten stars.");
    await waitForState(page.locator("#live"), "soon");
    await button("Send changes for a check").click();
    await sent(page);
    await staffSay(page, fixture, { do: "send-back", parts: [{ part: "about", words: "Say how to win." }] });

    await openApp(page, base);
    await waitForState(fix, "to-fix");
    await expect(fix).toContainText("Your update was sent back");
    await expect(fix).toContainText("Say how to win.");
    await expect(button("Send it again")).toBeDisabled();
    await checkPage(page);
    // The game stays up as it was.
    expect(await db.game.findUnique({ where: { slug } })).toMatchObject({
      state: "live",
      livePullId: pull.id,
      about: "Jump over the pond.",
    });
    await link("Fix it").click();
    await about("Catch all ten stars to win.");
    await waitForState(fix, "all-fixed");
    await button("Send it again").click();
    await sent(page);
    await staffSay(page, fixture, { do: "accept" });
    await openApp(page, "/g/" + slug);
    await expect(page.getByText("Catch all ten stars to win.")).toBeVisible();

    // A new clip and new words wait together, and one press takes both back.
    await openApp(page, base + "/clips");
    await fixture.video("upright", 18000);
    await expect(fixture.slot("upright").getByText("Waiting for a check")).toBeVisible();
    await openApp(page, base + "/about?onechange");
    await about("Catch a hundred stars.");
    await waitForState(page.locator("#live"), "soon");
    await expect(held).toContainText("Your new About text is waiting for a check.");
    await expect(held).toContainText("Players still see the old version until we check your changes.");
    await checkPage(page);
    await button("Take all changes back").click();
    await expect(held).toHaveCount(0);
    await expect(button("Send changes for a check")).toHaveCount(0);
    expect(await db.game.findUnique({ where: { slug } })).toMatchObject({
      about: "Catch all ten stars to win.",
      heldAnswers: null,
      pendingPullId: null,
    });
    expect(await db.gameClip.count({ where: { gameId: pull.gameId } })).toBe(1);
  } finally {
    await fixture.finish();
  }
});

test("a live game's new files wait for a check, and players get them after a staff yes", async ({
  page,
  browser,
}, info) => {
  const fixture = await studio(page, info, "750"),
    { db, slug, button, pick } = fixture;
  const theirs = await browser.newPage({ ...info.project.use }),
    who = await player(theirs);
  try {
    const game = await completeGame(page, fixture),
      { base, link, pull } = game,
      files = page.locator("[data-files]");
    const now = () => db.game.findUniqueOrThrow({ where: { slug } });
    await letInBefore(fixture, game);
    await db.game.update({
      where: { slug },
      data: { releasedAt: new Date(Date.now() - 60_000), playsOn: "phone_and_computer" },
    });
    // Only the new copy names this website.
    const played = async () => {
      await openApp(theirs, "/play/" + slug);
      const src = await (await playing(theirs)).getAttribute("src");
      return (await (await theirs.request.get(src!)).text()).includes("outside.example");
    };
    await openApp(page, base + "/page");
    await link("Change Game files").click();
    await waitForState(files, "pick-branch");
    await pick("star-quest");
    await page.locator("textarea").fill("outside.example");
    await button("Copy my game").click();
    await waitForState(files, "copied");
    await button("Save").click();
    await waitForState(page.locator("#r-page"), "ready");
    await expect(page.getByText("Your new game files is waiting for a check.", { exact: false })).toBeVisible();
    await checkPage(page);
    expect((await now()).livePullId).toBe(pull.id);
    expect(await played()).toBe(false);
    await button("Send changes for a check").click();
    await sent(page);
    await staffSay(page, fixture, { do: "accept" });
    const after = await now();
    expect(after.livePullId).not.toBe(pull.id);
    expect(await db.gamePull.findUnique({ where: { id: after.livePullId! } })).toMatchObject({
      commitSha: "2".repeat(40),
      connectHosts: ["outside.example"],
    });
    await openApp(page, base);
    await expect(page.locator("#live [data-state=held], #live [data-state=sent]")).toHaveCount(0);
    expect(await played()).toBe(true);
  } finally {
    await theirs.close();
    await who.cleanup();
    await fixture.finish();
  }
});
