import { expect, test } from "@playwright/test";
import { openApp } from "../support/phone.ts";
import { studio } from "../support/studio.ts";
import { waitForState } from "../support/wait.ts";

test("a new maker opens Studio from the plus button, sees the three steps, and starts a first game", async ({
  page,
}, info) => {
  await openApp(page, "/studio");
  await waitForState(page.locator("#home"), "signed-out");
  await page.getByRole("button", { name: "Add a game" }).click();
  await expect(page).toHaveURL(/sign-in\?next=(%2F|\/)make/);
  const { db, id, handle, slug, button, next, finish } = await studio(page, info, "731");
  try {
    for (const path of ["/studio", "/make", "/make/new"]) {
      const response = await page.request.get(path);
      expect(response.status()).toBe(200);
      expect(response.headers()["cache-control"]).toBe("no-store");
    }
    const headers = { origin: new URL(page.url()).origin };
    const invalid = await page.request.post("/make?maker", { headers, form: { name: "" } });
    expect(invalid.status()).toBe(400);
    expect(invalid.headers()["cache-control"]).toBe("no-store");
    expect(await invalid.text()).toContain("Use 1 to 40 characters.");
    for (const data of [{ check: true, slug }, {}]) {
      const response = await page.request.post("/api/make/new", { headers, data });
      expect(response.status()).toBe(data.check ? 200 : 400);
      expect(response.headers()["cache-control"]).toBe("no-store");
    }
    await openApp(page, "/feed");
    await page.getByRole("link", { name: "Studio", exact: true }).click();
    await waitForState(page.locator("#home"), "new");
    await button("Add a game").click();
    const steps = page.locator("#gamesempty");
    await waitForState(steps, "empty");
    await expect(steps).toContainText("A person checks every game.");
    for (const title of ["1. Your address", "2. Your page", "3. Your first game"])
      await expect(steps).toContainText(title);
    await expect(steps.getByText("Change")).toHaveAttribute("href", "/make/page/address");
    await steps.getByText("ruken.io/@" + handle).click();
    await waitForState(page.locator("#q-maker"), "ready");
    await page.getByRole("textbox").fill("Pixel Fern");
    await next("name");
    expect((await db.makerPage.findUniqueOrThrow({ where: { userId: id } })).name).toBe("Pixel Fern");
    await page.getByRole("textbox").first().fill(slug);
    await next("line");
    await page.getByRole("textbox").fill("Catch the stars.");
    await button("Finish later").click();
    await waitForState(page.locator("#games"), "ready");
    await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();
    await openApp(page, "/settings");
    await page.getByRole("button", { name: /My games.*1/ }).click();
    await page.getByRole("link", { name: new RegExp(slug) }).click();
    await expect(page.locator("#q-files")).toBeVisible();
    await button("Throw this draft away").click();
    await page.getByRole("dialog").getByRole("button", { name: "Keep it" }).click();
    await button("Throw this draft away").click();
    await button("Throw it away").click();
    await waitForState(steps, "empty");
    await openApp(page, "/settings");
    await button("Add a game").click();
    await waitForState(page.locator("#home"), "new");
    // The discarded draft and another maker's game must be indistinguishable.
    for (const game of [slug, "test-orbit-hop"])
      for (const part of ["line", "agreement"]) {
        const response = await page.goto("/make/" + game + "/" + part);
        expect(response?.status()).toBe(404);
        await expect(page.getByText("We can't find that game.")).toBeVisible();
      }
  } finally {
    await finish();
  }
});
