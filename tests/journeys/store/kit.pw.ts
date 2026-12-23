import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { words } from "../../../src/lib/words/en.ts";
import { GAMES_PORT } from "../../support/games-gate.ts";
import { openApp } from "../../support/phone.ts";
import { player, playing, screen } from "../../support/playing.ts";
import { waitForState } from "../../support/wait.ts";

const w = words.playCard;
const ADDRESS = "https://ruken.io/kit.js";
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

/** Plays the sample with one part of it swapped. Its page then says when Ruken answers the kit, and when sound is off. */
async function play(page: Page, part: string, other: string) {
  await page.addInitScript(() => {
    if (parent === window) return;
    addEventListener("message", ({ source, data }) => {
      if (source === parent && data?.ruken === 1 && data.type === "ruken:mute")
        document.body.dataset.state = data.muted ? "muted" : "answered";
    });
  });
  await page.route("http://localhost:" + GAMES_PORT + "/g-*/**", async route => {
    if (route.request().method() !== "GET") return route.continue();
    const response = await route.fetch();
    const html = await response.text();
    expect(html).toContain(part);
    await route.fulfill({ response, body: html.replace(part, () => other) });
  });
  await openApp(page, "/play/test-orbit-hop");
  return (await playing(page)).contentFrame().locator("body");
}

/** The preview plays this branch's kit in place of the script line. This puts a maker's line back. */
const realLine = (page: Page) =>
  play(page, `<script>${readFileSync("static/kit.js", "utf8")}</script>`, `<script src="${ADDRESS}"></script>`);

test("a game loads the kit from Ruken's address and its Sound button works", async ({ page }) => {
  const member = await player(page);
  try {
    await page.route(ADDRESS, route => route.fulfill({ path: "static/kit.js", contentType: "text/javascript" }));
    const game = await realLine(page);
    await waitForState(game, "answered");
    await button(page, w.menu).click();
    await waitForState(screen(page), "paused");
    await button(page, w.sound).click();
    await waitForState(game, "muted");
    await expect(button(page, w.sound)).toHaveAttribute("aria-pressed", "false");
  } finally { await member.cleanup(); }
});

test("a game that never took sound shows no Sound button", async ({ page }) => {
  const member = await player(page);
  try {
    const game = await play(page, "window.ruken?.onmute(", "void (");
    await waitForState(game, "answered");
    await button(page, w.menu).click();
    await waitForState(screen(page), "paused");
    await expect(button(page, w.keep)).toBeVisible();
    await expect(button(page, w.sound)).toHaveCount(0);
  } finally { await member.cleanup(); }
});

test("a game still plays when the kit can't be loaded", async ({ page }) => {
  const member = await player(page);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  let asked = 0;
  try {
    await page.route(ADDRESS, route => { asked++; return route.abort(); });
    await realLine(page);
    await button(page, w.menu).click();
    await waitForState(screen(page), "paused");
    await expect(button(page, w.sound)).toHaveCount(0);
    await button(page, w.keep).click();
    await playing(page);
    expect(asked).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  } finally { await member.cleanup(); }
});
