import { expect, test } from "@playwright/test";
import { openApp } from "../support/phone.ts";
import { studio } from "../support/studio.ts";
import { waitForState } from "../support/wait.ts";

test("a maker connects GitHub, picks a project, copies the game, and sees each refusal", async ({ page }, info) => {
  const { start, slug, button, connect, pick, finish } = await studio(page, info, "732");
  try {
    await start();
    await openApp(page, "/make/" + slug + "/files");
    const files = page.locator("[data-files]");
    await waitForState(files, "not-linked");
    await connect();
    await expect(page.getByText("Not there? Let Ruken see more projects")).toHaveAttribute("href", /install=1/);
    const branches = page.waitForResponse("/api/make/" + slug + "/branches");
    await pick("unfinished");
    expect(await (await branches).headerValue("cache-control")).toBe("no-store");
    const invalid = page.waitForResponse("/api/make/" + slug + "/answers");
    await button("Copy my game").click();
    expect(await (await invalid).headerValue("cache-control")).toBe("no-store");
    await expect(files).toContainText("Choose what you made your game with.");
    await page.getByRole("radio", { name: "Godot", exact: true }).click();
    await button("Try again").click();
    await expect(files).toContainText("We couldn't find an index.html");
    await pick("sample-game");
    const folder = page.getByRole("textbox").first();
    await folder.fill("../bad");
    await button("Try again").click();
    await expect(files).toContainText("That doesn't look like a folder.");
    await folder.fill("missing");
    await button("Try again").click();
    await expect(files).toContainText("We couldn't find that folder");
    await folder.fill("");
    const hosts = page.locator("textarea");
    await hosts.fill("https://example.org");
    await button("Try again").click();
    await expect(files).toContainText("Five at most.");
    await hosts.fill("example.org");
    await button("Try again").click();
    await waitForState(files, "copied");
    await expect(files).toContainText("Copied. It starts.");
  } finally {
    await finish();
  }
});

test("each engine's Short guide opens beside the question, and what was typed there stays", async ({ page }, info) => {
  const { start, slug, connect, pick, finish } = await studio(page, info, "895");
  try {
    await start();
    await openApp(page, "/make/" + slug + "/files");
    await connect();
    await pick("sample-game");
    await page.getByRole("textbox").first().fill("web/build");
    for (const [engine, id] of [
      ["Custom web", "web-game"],
      ["Godot", "godot"],
      ["Unity", "unity"],
      ["Unreal", "unreal"],
      ["GameMaker", "gamemaker"],
      ["Bevy", "bevy"],
    ]) {
      await page.getByRole("radio", { name: engine, exact: true }).click();
      await expect(page.getByRole("link", { name: "Short guide" })).toHaveAttribute("href", "/help/" + id);
    }
    const opened = page.context().waitForEvent("page");
    await page.getByRole("link", { name: "Short guide" }).click();
    const guide = await opened;
    await expect(guide.getByRole("heading", { level: 1, name: "Put a Bevy game on Ruken" })).toBeVisible();
    await guide.close();
    await expect(page.getByRole("textbox").first()).toHaveValue("web/build");
    await page.getByRole("radio", { name: "Something else", exact: true }).click();
    await expect(page.getByRole("link", { name: "Not sure? Ask us" })).toHaveAttribute("href", "/help/topic/making");
  } finally {
    await finish();
  }
});
