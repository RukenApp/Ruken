// The Desk's Ask box, and Is everything working, where the catalogue test cannot see. The catalogue has no server, so its answers are made up here.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { storyHasSettled, storyPath, tabKey, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as {
  entries: Record<string, StoryEntry>;
};
async function open(page: Page, name: string, width = 360, height = 640) {
  const story = Object.values(entries).find(
    entry => entry.type === "story" && entry.title === "Staff" && entry.name === name,
  )!;
  await page.setViewportSize({ width, height });
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
}
const box = (page: Page) => page.locator("[data-ask-ai]");

test("a question whose answer is lost stays typed and can be asked again", async ({ page }) => {
  const sent: unknown[] = [];
  await page.route("**/api/staff/ai/ask", route => {
    sent.push(route.request().postDataJSON());
    return sent.length === 1
      ? route.abort()
      : sent.length === 2
        ? route.fulfill({ status: 429, json: { says: "x" } })
        : route.fulfill({
            json: { state: "answered", words: "4 reports are open.", looked: ["reports", "how we do it"] },
          });
  });
  await open(page, "Desk morning checker");
  const field = box(page).getByRole("textbox"),
    go = box(page).getByRole("button", { name: "Ask", exact: true });
  await field.fill(" How many reports are open? ");
  await go.click();
  await expect(box(page)).toContainText("No answer came back. Try again.");
  await expect(field).toHaveValue(" How many reports are open? ");
  await go.click();
  await expect(box(page)).toContainText("You've done that a lot. Wait a little, then try again.");
  await go.click();
  await expect(box(page)).toHaveAttribute("data-state", "answered");
  await expect(box(page).getByRole("status")).toBeFocused();
  await expect(box(page)).toContainText("Read from: Reports, how we do it.");
  expect(sent).toEqual(Array(3).fill({ question: "How many reports are open?" }));
  // The answer has the one button there is. Typing another question takes the old answer away.
  await expect(go).toHaveCount(0);
  await field.fill("Why?");
  await expect(go).toBeVisible();
  await expect(box(page)).toHaveAttribute("data-state", "rest");
});

for (const [width, height] of [
  [360, 640],
  [820, 1180],
  [844, 390],
  [1440, 900],
] as const)
  test(`every control on the Desk can be reached with keys and is seen at ${width}x${height}`, async ({ page }) => {
    await open(page, "Desk morning", width, height);
    const seen = new Set<string>(),
      covered: string[] = [];
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press(tabKey(page));
      const at = await page.evaluate(() => {
        const on = document.activeElement!;
        if (!on.closest("main")) return null;
        const box = on.getBoundingClientRect(),
          top = document.querySelector("[data-staff-room] header")!.getBoundingClientRect();
        return {
          name: on.textContent!.trim() || on.tagName,
          low: on.tagName !== "INPUT" && box.height < 44,
          hidden: box.top < top.bottom - 1 || box.bottom > innerHeight + 1,
        };
      });
      if (!at) continue;
      seen.add(at.name);
      if (at.hidden || at.low) covered.push(at.name);
    }
    // From 1000 pixels the list on the left has the rooms, so the page doesn't say them again.
    const wide = width >= 1000;
    await expect(page.locator("main .rooms")).toBeVisible({ visible: !wide });
    expect([seen.size > (wide ? 5 : 12), covered]).toEqual([true, []]);
  });

test("the Ask box comes after what waits, and isn't the main button then", async ({ page }) => {
  await open(page, "Desk morning");
  expect(
    await page.evaluate(() => {
      const ask = document.querySelector("[data-ask-ai]")!,
        waits = document.querySelector("[data-morning]")!;
      return !!(waits.compareDocumentPosition(ask) & Node.DOCUMENT_POSITION_FOLLOWING);
    }),
  ).toBe(true);
  const go = box(page).getByRole("button", { name: "Ask", exact: true });
  await expect(go).toHaveClass(/quiet/);
  await open(page, "StaffShell lead");
  await expect(go).toHaveClass(/main/);
});

for (const name of [
  "Desk nothing checks new posts",
  "Desk nothing checks new posts, no credit",
  "Desk nothing checks new posts, no key",
  "Desk nothing checks new posts, and work waits",
])
  test(`the Owner reads first that nothing checks new posts, and goes to Our AI from there: ${name}`, async ({
    page,
  }) => {
    await open(page, name);
    const red = page.getByRole("link", { name: /^Nothing is checking new posts/ }),
      watch = page.locator("[data-watch]");
    await expect(red).toHaveAttribute("href", "/staff/ai");
    // It leads to Our AI, where the button is, so it names none.
    await expect(red).not.toContainText("Try again");
    // What is wrong has a line of its own, and why comes under it.
    expect(
      await red.evaluate(el => {
        const what = el.querySelector("b")!,
          why = document.createRange(),
          { top, height } = what.getBoundingClientRect();
        why.selectNodeContents(what.parentElement!.lastChild!);
        return why.getClientRects()[0]!.top > top + height / 2;
      }),
    ).toBe(true);
    await expect(red).toBeInViewport({ ratio: 1 });
    // Before every tile, and not said twice.
    expect(
      await red.evaluate(el =>
        [...document.querySelectorAll("main .tile")].every(
          tile => !!(el.compareDocumentPosition(tile) & Node.DOCUMENT_POSITION_FOLLOWING),
        ),
      ),
    ).toBe(true);
    await expect(watch).toBeVisible();
    await expect(watch).not.toContainText("new posts");
    await expect(page.getByText("Nothing is waiting for you right now.")).toHaveCount(0);
  });

test("a Desk whose posts are still checked has no red line, whatever else stopped", async ({ page }) => {
  await open(page, "Desk ai stopped itself");
  await expect(page.getByRole("link", { name: /Nothing is checking new posts/ })).toHaveCount(0);
  await expect(page.locator("[data-ai-stopped]")).toContainText("it stopped its full check of posts");
  await expect(page.getByText("Nothing is waiting for you right now.")).toBeVisible();
});

test("what our AI stopped has a card of its own, which names the button and leads to Our AI", async ({ page }) => {
  await page.route("**/staff/ai", route => route.fulfill({ contentType: "text/html", body: "" }));
  await open(page, "Desk ai stopped itself");
  const card = page.locator(".tile", { has: page.locator("[data-ai-stopped]") });
  await expect(card.getByRole("heading")).toHaveText("Our AI");
  for (const name of ["Try again: helping staff", "Try again: posts"])
    await expect(card).toContainText(`press "${name}" in Our AI.`);
  await expect(page.locator("[data-watch]")).not.toContainText("Our AI");
  await card.getByRole("button", { name: "Open" }).click();
  await page.waitForURL("**/staff/ai");
  await open(page, "Desk ai stopped hiding posts");
  await expect(card).toContainText(
    "Our AI stopped hiding new posts. Staff put back more than 1 in 10 of what our AI hid. It still lists them in Held. You can turn hiding on again in Set up.",
  );
  // An account that can't be deleted isn't our AI's doing.
  await open(page, "Desk an account can't be deleted");
  await expect(page.locator("[data-watch]")).toContainText("An account that should be deleted by now is still here.");
  await expect(page.locator("[data-ai-stopped]")).toHaveCount(0);
});

for (const [width, height] of [
  [360, 640],
  [844, 390],
  [667, 330],
] as const)
  test(`the message after a refund covers no control that takes the focus at ${width}x${height}`, async ({ page }) => {
    await page.route("**/api/staff/asks/*", route =>
      route.fulfill({
        json: {
          standing: null,
          refund: { open: true, may: true, last: null, step: null, given: null, ask: null, waits: null },
        },
      }),
    );
    await open(page, "Desk refund yes", width, height);
    // The message stays for the whole walk.
    await page.addStyleTag({ content: ":root { --toast-stay: 60s !important; }" });
    await page.getByRole("dialog").getByRole("button", { name: "Yes, refund it" }).click();
    await expect(page.locator(".toast")).toHaveText("Refunded $9.99.");
    for (const key of [tabKey(page), tabKey(page).replace("Tab", "Shift+Tab")]) {
      const seen = new Set<string>(),
        covered = new Set<string>();
      for (let i = 0; i < 24; i++) {
        await page.keyboard.press(key);
        const at = await page.evaluate(() => {
          const on = document.activeElement!;
          if (!on.closest("main")) return null;
          const box = on.getBoundingClientRect(),
            top = document.querySelector("[data-staff-room] header")!.getBoundingClientRect();
          return {
            name: on.textContent!.trim() || on.tagName,
            under:
              box.top < top.bottom - 1 ||
              box.bottom > document.querySelector(".toast")!.getBoundingClientRect().top + 1,
          };
        });
        if (!at) continue;
        seen.add(at.name);
        if (at.under) covered.add(at.name);
      }
      expect(seen.size, key).toBeGreaterThan(3);
      expect([...covered], key).toEqual([]);
    }
  });

test("Check again says that it is reading", async ({ page }) => {
  await open(page, "SetUp up now");
  const again = page.getByRole("button", { name: "Check again" });
  await again.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-staff-room=set_up]")).toHaveAttribute("data-state", "ready");
  await expect(again).toBeFocused();
  await expect(page.getByRole("status")).toHaveText(/^Checked 12:00/);
});
