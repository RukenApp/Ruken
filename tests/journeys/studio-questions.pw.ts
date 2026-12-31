import { expect, test } from "@playwright/test";
import { openApp, pageRoot } from "../support/phone.ts";
import { studio } from "../support/studio.ts";
import { waitForState } from "../support/wait.ts";
import { words as makerWords } from "../../src/lib/words/maker/en.ts";
import { MAKER_AGREEMENT_VERSION } from "../../src/features/games/agreement.ts";

const words = makerWords.studio;

test("a maker answers the nine questions with each rule refused in its own words and Finish later keeps every answer", async ({
  page,
}, info) => {
  const { slug, db, id, button, next, connect, pick, slot, video, pictures, finish } = await studio(page, info, "734");
  const field = page.getByRole("textbox").first();
  const refuse = async (text: string) => {
    await button("Next").click();
    await expect(page.getByRole("alert").filter({ hasText: text }).first()).toBeVisible();
  };
  try {
    await openApp(page, "/make/new");
    await expect(button("Throw this draft away")).toHaveCount(0);
    await refuse("A game needs a name.");
    await field.fill("ab");
    await expect(page.getByText("A game needs a name.")).toHaveCount(0);
    await refuse("at least three letters or numbers");
    await field.fill("a".repeat(61));
    await refuse("up to 60 characters");
    await field.fill("new");
    await expect(page.getByText("new is taken. Use new-2")).toBeVisible();
    await field.fill(slug);
    const address = page.getByRole("textbox").last();
    await address.fill("test-orbit-hop");
    await expect(page.getByText("test-orbit-hop is taken. Use test-orbit-hop-2")).toBeVisible();
    await address.fill("x".repeat(41));
    await expect(page.getByText(/Use 3 to 40/).first()).toBeVisible();
    await address.fill(slug);
    await expect(page.getByText("It's free")).toBeVisible();
    await next("line");
    await refuse("A game needs one line");
    await field.fill("x".repeat(61));
    await refuse("The one line can be up to 60");
    await field.fill("Save the frogs.");
    await next("files");
    await connect();
    await pick("sample-game");
    await page.getByRole("radio", { name: "Custom web", exact: true }).click();
    await button("Copy my game").click();
    await waitForState(page.locator("[data-files]"), "copied");
    await next("clips");
    await refuse("Add at least one clip.");
    await video("wide", 15000);
    await expect(slot("wide").locator('[data-state="added"]')).toHaveCount(1);
    await refuse("Add at least three pictures.");
    await pictures();
    await next("about");
    await field.fill("https://example.org");
    await refuse("Take the link out");
    await field.fill("x".repeat(281));
    await refuse("Keep it to 280");
    await field.fill("Jump over the pond.");
    await button("Finish later").click();
    await waitForState(page.locator("#games"), "ready");
    await waitForState(pageRoot(page), "ready");
    await page.getByRole("link", { name: /Go on from question 6/ }).click();
    await refuse("Pick at least 1.");
    for (const chip of ["Jumping", "Cute", "Funny", "Hard"]) await button(chip).click();
    await refuse("Pick up to 3.");
    await button("Hard").click();
    await next("facts");
    await refuse("Choose at least one.");
    await button("Online with others").click();
    await refuse("Choose at least one.");
    await button("Western Europe").click();
    await button("Players anywhere join their nearest server").click();
    await refuse("Pick areas, or pick Players anywhere.");
    await button("Western Europe").click();
    await refuse("Choose Yes or No.");
    await page.getByRole("radio", { name: "No", exact: true }).click();
    await button("Touch").click();
    await next("whats-in");
    await button("Finish later").click();
    await waitForState(page.locator("#games"), "ready");
    await waitForState(pageRoot(page), "ready");
    await expect(page).toHaveURL("/make?saved");
    expect((await db.game.findUniqueOrThrow({ where: { slug } })).contentAnswers).toBeNull();
    await page.getByRole("link", { name: /Go on from question 8/ }).click();
    await waitForState(page.locator("#q-whats-in"), "typing");
    await waitForState(pageRoot(page), "ready");
    await page.getByRole("radio", { name: "A few mild ones", exact: true }).click();
    await field.fill("x".repeat(101));
    await refuse("Keep it to 100");
    await field.fill("One song.");
    await next("when");
    await page.getByRole("button", { name: /On a day/ }).click();
    await refuse("Pick a day and time");
    await page.getByRole("radio", { name: "Midnight", exact: true }).click();
    await page.locator(".day:enabled").first().click();
    await refuse("at least an hour");
    for (let i = 0; i < 13; i++) await button("Month after").click();
    await page.locator(".day:enabled").first().click();
    await refuse("no more than a year");
    await page.getByRole("button", { name: /Right away/ }).click();
    await button("Next").click();
    await waitForState(page.locator("#agree"), "ready");
    await waitForState(pageRoot(page), "ready");
    await expect(page.getByText("Read the whole deal")).toHaveAttribute("href", "/legal/maker-agreement");
    await button("I agree").click();
    await waitForState(page.locator("#check"), "ready");
    expect(await db.makerAgreement.count({ where: { userId: id, version: MAKER_AGREEMENT_VERSION } })).toBe(1);
    expect(
      await db.game.findUnique({ where: { slug }, include: { _count: { select: { clips: true, pictures: true } } } }),
    ).toMatchObject({
      name: slug,
      oneLine: "Save the frogs.",
      repoFullName: "preview-maker/sample-game",
      about: "Jump over the pond.",
      genres: ["jumping"],
      moods: ["cute", "funny"],
      playsOn: "phone_and_computer",
      serverAreas: ["anywhere"],
      ageRating: "age_12",
      contentNote: "One song.",
      contentAnswers: { rightAway: true },
      _count: { clips: 1, pictures: 3 },
    });
    await waitForState(pageRoot(page), "ready");
    await page.getByRole("link", { name: "Change One line" }).click();
    await waitForState(page.locator("#q-line"), "typing");
    await expect(field).toHaveValue("Save the frogs.");
    await expect(button("Finish later")).toHaveCount(0);
    await expect(button("Throw this draft away")).toHaveCount(0);
    await field.fill("Catch the frogs.");
    await button("Save").click();
    await waitForState(page.locator("#check"), "ready");
    expect((await db.game.findUniqueOrThrow({ where: { slug } })).oneLine).toBe("Catch the frogs.");
    // Ruken asks once whose game it is, and says so when that is skipped.
    await expect(page.getByText(words.theirs.ask)).toBeVisible();
    await button("Send for a check").click();
    await expect(page.getByText(words.theirs.needed)).toBeVisible();
    expect((await db.game.findUniqueOrThrow({ where: { slug } })).mineAt).toBeNull();
    await page.getByRole("checkbox", { name: words.theirs.yes }).check();
    await button("Send for a check").click();
    await expect.poll(async () => (await db.game.findUniqueOrThrow({ where: { slug } })).mineAt).not.toBeNull();
  } finally {
    await finish();
  }
});

test("the content answers set the age mark and a refused answer blocks Next", async ({ page }, info) => {
  const { start, slug, button, finish } = await studio(page, info, "735");
  try {
    await start();
    await openApp(page, "/make/" + slug + "/whats-in");
    const content = page.locator("[data-content]");
    await waitForState(content, "age-3");
    await page.getByRole("radio", { name: "Real-looking", exact: true }).click();
    await expect(content).toContainText("13+");
    await page.getByRole("radio", { name: "With blood", exact: true }).click();
    await waitForState(content, "age-16");
    await page.getByRole("radio", { name: "Nudity or sex scenes, nothing shown in detail", exact: true }).click();
    await waitForState(content, "age-18");
    await page.getByRole("radio", { name: "Sex shown in detail", exact: true }).click();
    await waitForState(content, "refused");
    await expect(button("Next")).toBeDisabled();
    await expect(content).toContainText("We can't take games that show sex in detail");
    await page.getByRole("radio", { name: "A little nudity", exact: true }).click();
    await page.getByRole("radio", { name: "With real money", exact: true }).click();
    await expect(content).toContainText("We can't take games with real-money gambling");
    await expect(button("Next")).toBeDisabled();
    await page.getByRole("radio", { name: "With play money", exact: true }).click();
    await expect(button("Next")).toBeEnabled();
  } finally {
    await finish();
  }
});

test("Next accepts the default content answers and a saved release minute stays selected", async ({ page }, info) => {
  const { db, start, slug, button, next, finish } = await studio(page, info, "736");
  try {
    await start();
    await openApp(page, "/make/" + slug + "/whats-in");
    await next("when");
    await button("Finish later").click();
    await waitForState(page.locator("#games"), "ready");
    await waitForState(pageRoot(page), "ready");
    const game = await db.game.findUniqueOrThrow({ where: { slug } });
    expect(game.contentAnswers).toMatchObject({ fighting: "none" });
    expect(game.contentAnswers).not.toHaveProperty("rightAway");
    const releasedAt = new Date(Date.now() + 7 * 86400000);
    releasedAt.setUTCMinutes(17, 0, 0);
    await db.game.update({ where: { slug }, data: { releasedAt } });
    await openApp(page, "/make/" + slug + "/when?onechange");
    await expect(button("Minute, 17")).toBeVisible();
    await button("Save").click();
    await waitForState(page.locator("#q-line"), "typing");
    expect((await db.game.findUniqueOrThrow({ where: { slug } })).releasedAt).toEqual(releasedAt);
  } finally {
    await finish();
  }
});
