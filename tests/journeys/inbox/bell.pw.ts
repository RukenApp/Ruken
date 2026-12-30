import { expect, test } from "@playwright/test";
import { layoutProblems } from "../../support/layout.ts";
import { openApp } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { member } from "./member.ts";

test("the bell shows a dot until the inbox is opened", async ({ page }, info) => {
  const { talk, screen, finish } = await member(page, info, "768");
  try {
    await talk(2);
    const bell = page.getByRole("button", { name: "Inbox, 2 new", exact: true });
    for (const path of ["/me", "/studio", "/settings", "/feed"]) {
      await openApp(page, path);
      const dot = bell.locator("[data-state=inbox]");
      for (const target of [bell, dot]) {
        await expect(target).toBeVisible();
        await expect(target).toBeInViewport({ ratio: 1 });
      }
      const overlaps = await bell.evaluate(button => {
        const boxes = [button, button.querySelector("[data-state=inbox]")!].map(el => el.getBoundingClientRect());
        return [...button.parentElement!.querySelectorAll("button")]
          .filter(other => {
            if (other === button) return false;
            const b = other.getBoundingClientRect();
            return boxes.some(a => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom);
          })
          .map(other => other.getAttribute("aria-label"));
      });
      expect(overlaps, path).toEqual([]);
      if (path === "/me") expect((await page.request.get("/inbox")).status()).toBe(200);
      if (path === "/feed") expect(await layoutProblems(page), path).toEqual([]);
    }
    const document = await page.evaluateHandle(() => window.document);
    const seen = page.waitForResponse("**/api/inbox/seen");
    await bell.click();
    await expect(page).toHaveURL("/inbox");
    await waitForState(screen, "ready");
    expect((await seen).status()).toBe(204);
    const cleared = page.getByRole("button", { name: "Inbox", exact: true });
    await expect(cleared).toHaveAttribute("aria-current", "page");
    await expect(cleared.locator("[data-state=inbox]")).toHaveCount(0);
    expect(await document.evaluate(original => original === window.document)).toBe(true);
    expect(await layoutProblems(page)).toEqual([]);
  } finally {
    await finish();
  }
});

test("the feed's bell opens the inbox", async ({ page }, info) => {
  const bell = page.getByRole("button", { name: "Inbox", exact: true });
  await openApp(page);
  await bell.click();
  await expect(page.getByRole("dialog", { name: "Sign in first" })).toBeVisible();
  const { screen, finish } = await member(page, info, "840");
  try {
    await openApp(page);
    const seen = page.waitForResponse("**/api/inbox/seen");
    await bell.click();
    await expect(page).toHaveURL("/inbox");
    await waitForState(screen, "empty");
    expect((await seen).status()).toBe(204);
  } finally {
    await finish();
  }
});
