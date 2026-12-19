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
  } finally { await finish(); }
});
