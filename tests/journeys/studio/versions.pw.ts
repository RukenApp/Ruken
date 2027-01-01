import { expect, test, type Page } from "@playwright/test";
import { openApp } from "../../support/phone.ts";
import { player, playing } from "../../support/playing.ts";
import { completeGame, studio } from "../../support/studio.ts";
import { waitForState } from "../../support/wait.ts";
import { zipOf, type Zipped } from "../../support/zip.ts";
import { checkPage } from "../inbox/check-page.ts";

const send = async (page: Page, name: string, files: Zipped[], more?: Buffer) =>
  page
    .locator("[data-zip] input")
    .setInputFiles({ name, mimeType: "application/zip", buffer: more ?? Buffer.from(await zipOf(files)) });
const index = (says: string): Zipped => ({
  path: "moss/index.html",
  content: `<!doctype html><title>Moss</title><h1>${says}</h1><canvas></canvas>`,
  deflate: true,
});

test("a maker with no GitHub sends a .zip, sees why one can't be used, stops one, tries a lost one again, and plays the game", async ({
  page,
}, info) => {
  const { start, slug, button, next, finish } = await studio(page, info, "746");
  try {
    await start();
    await openApp(page, "/make/" + slug + "/files");
    await page.getByRole("radio", { name: /^On my computer/ }).click();
    const zip = page.locator("[data-zip]");
    await waitForState(zip, "none");
    await expect(button("Next")).toBeDisabled();
    await send(page, "moss.rar", [index("Hello")]);
    await expect(zip).toContainText("Pick a file that ends in .zip.");
    await button("Pick another").press("Enter");
    await expect(zip.getByRole("button")).toBeFocused();
    await send(page, "moss.zip", [{ path: "moss/game.js", content: "" }]);
    await expect(zip).toContainText("There's no index.html in it.");
    await button("Pick another").click();

    // The first part never arrives, so it is still on its way.
    let hold = true,
      lost = 0;
    await page.route("**/zip/*/0", route => (hold ? undefined : lost++ ? route.continue() : route.abort()));
    const first = page.waitForRequest("**/zip/*/0"),
      asked = page.waitForRequest(request => request.method() === "POST" && request.url().endsWith("/zip"));
    await send(page, "moss.zip", [index("Hello")]);
    const part = await first,
      { size } = (await asked).postDataJSON();
    await waitForState(zip, "going");
    await expect(button("Next")).toBeDisabled();
    const dropped = page.waitForResponse(response => response.request().method() === "DELETE");
    await button("Stop").click();
    expect((await dropped).status()).toBe(204);
    await waitForState(zip, "none");
    // Ruken has let go of it too: a part that comes late has nowhere to go.
    const late = { method: part.method(), headers: { origin: new URL(page.url()).origin }, data: Buffer.alloc(size) };
    expect((await page.request.fetch(part.url(), late)).status()).toBe(409);
    hold = false;
    await send(page, "moss.zip", [index("Hello"), { path: "__MACOSX/moss/._index.html", content: "x" }]);
    await expect(zip).toContainText("It didn't send");
    await checkPage(page);
    // It lands, and only the answer gets lost. Asked again, Ruken says that it has the files.
    let landings = 0;
    await page.route(/\/zip\/[^/]+$/, async route => {
      if (route.request().method() !== "POST" || landings++) return route.continue();
      await route.fetch();
      await route.abort();
    });
    await button("Try again").press("Enter");
    await expect.poll(() => landings).toBe(1);
    await waitForState(zip, "failed");
    await expect(button("Try again")).toBeFocused();
    await button("Try again").press("Enter");
    await expect(zip).toContainText("Sent. It starts.");
    expect(landings).toBe(2);
    await expect(zip).toContainText("moss.zip");
    await page.getByRole("radio", { name: "Godot", exact: true }).click();
    await next("clips");

    // It is still there on the way back, with nothing to send again.
    await openApp(page, "/make/" + slug + "/files");
    await waitForState(zip, "done");
    await expect(page.getByRole("radio", { name: /^On my computer/ })).toBeChecked();
    await openApp(page, "/make/" + slug + "/play");
    await expect((await playing(page)).contentFrame().getByRole("heading")).toHaveText("Hello");
  } finally {
    await finish();
  }
});

test("a maker sends new versions with their news, and gives players an older one again and back", async ({
  page,
  browser,
}, info) => {
  const fixture = await studio(page, info, "747");
  const { db, slug, button } = fixture;
  const context = await browser.newContext({ baseURL: info.project.use.baseURL, viewport: page.viewportSize() }),
    other = await context.newPage();
  const member = await player(other);
  try {
    const { base, link } = await completeGame(page, fixture);
    await db.game.update({ where: { slug }, data: { releasedAt: new Date(0) } });
    const accept = async () => {
      const { changedAt } = await db.game.findUniqueOrThrow({ where: { slug } });
      const result = await page.request.post("/jobs/review", {
        headers: { authorization: "Bearer local-journeys-only" },
        data: { do: "accept", game: slug, seen: changedAt!.toISOString() },
      });
      expect(result.status(), await result.text()).toBe(200);
    };
    const row = (label: string) => page.locator(`[data-version="${label}"]`);
    const plays = async (heading: string | null) => {
      await openApp(other, "/play/" + slug);
      const game = (await playing(other)).contentFrame();
      if (heading) await expect(game.getByRole("heading")).toHaveText(heading);
      else await expect(game.getByRole("heading", { name: "Second" })).toHaveCount(0);
    };

    await openApp(page, base);
    await page.getByRole("link", { name: /^Versions/ }).click();
    await expect(row("1.0")).toContainText("First version");
    await expect(page.getByText("Once you send a new version", { exact: false })).toBeVisible();
    await button("Send the newest").click();
    await waitForState(page.locator("#r-version"), "ready");
    await expect(page.locator("#r-version")).toContainText("Newest on GitHub, becomes 1.1");
    await checkPage(page);
    await button("Change the words").click();
    await page.getByRole("textbox", { name: "Title" }).fill("");
    await button("Send it for a check").click();
    await expect(page.getByRole("alert")).toContainText("1 to 60");
    await page.getByRole("textbox", { name: "Title" }).fill("A new boss");
    await button("Try again").click();
    await expect(row("1.1")).toHaveAttribute("data-state", "waiting");
    await expect(row("1.1")).toContainText('1.1 · "A new boss"');
    await expect(row("1.0")).toHaveAttribute("data-state", "live");
    await accept();
    await openApp(other, "/g/" + slug);
    await expect(other.getByText("A new boss", { exact: true })).toBeVisible();

    // The next one comes from the maker's computer.
    await openApp(page, base + "/files");
    await page.getByRole("radio", { name: /^On my computer/ }).click();
    await send(page, "second.zip", [index("Second")]);
    await waitForState(page.locator("[data-zip]"), "done");
    await openApp(page, base + "/versions/new");
    await expect(page.locator("[data-zip]")).toContainText("second.zip");
    await button("Send it for a check").click();
    await expect(row("1.2")).toHaveAttribute("data-state", "waiting");
    await plays(null);
    await accept();
    await plays("Second");

    await openApp(page, base + "/versions");
    // A player opens the game between the press and its Undo, which takes longer than the four seconds the line stays.
    await page.addStyleTag({ content: ":root { --toast-stay: 60s !important; }" });
    await row("1.1").getByRole("button", { name: "Go back to this" }).press("Enter");
    await checkPage(page);
    await button("Keep 1.2").press("Enter");
    await expect(row("1.1").getByRole("button")).toBeFocused();
    await row("1.1").getByRole("button").press("Enter");
    await button("Go back to 1.1").press("Enter");
    await expect(page.getByText("Players have 1.1 again.")).toBeVisible();
    await expect(row("1.1")).toHaveAttribute("data-state", "live");
    await expect(row("1.2").getByRole("button", { name: "Go forward to this" })).toBeVisible();
    await plays(null);
    await button("Undo").click();
    await expect(page.getByText("Players have 1.2 again.")).toBeVisible();
    await plays("Second");

    // One that can't reach Ruken changes nothing, and can be tried again.
    await page.route("**/versions", route => (route.request().method() === "POST" ? route.abort() : route.continue()), {
      times: 1,
    });
    await row("1.0").getByRole("button").click();
    await button("Go back to 1.0").click();
    await expect(page.getByText("Didn't go back. Players still have 1.2.")).toBeVisible();
    await expect(row("1.2")).toHaveAttribute("data-state", "live");
    await button("Try again").click();
    await expect(row("1.0")).toHaveAttribute("data-state", "live");
    await link(slug).click();
    await expect(page.getByRole("link", { name: /^Versions/ })).toContainText("Players have 1.0");
  } finally {
    await member.cleanup();
    await context.close();
    await fixture.finish();
  }
});
