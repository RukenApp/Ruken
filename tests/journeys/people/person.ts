import { expect, test, type Page } from "@playwright/test";
import { openApp } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";

export const target = "test-player-one";
export const top = (page: Page) => page.locator("[data-maker-page]");
export const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
export const headers = () => ({
  origin: new URL(test.info().project.use.baseURL!).origin,
  "Idempotency-Key": crypto.randomUUID(),
});

export async function remove(page: Page, kind: string, handle = target) {
  const response = await page.request.put(`/api/people/${handle}/${kind}`, { headers: headers(), data: { on: false } });
  expect(response.ok()).toBe(true);
}

export async function choose(page: Page, label: string, handle = target) {
  await openApp(page, "/@" + handle);
  await button(page, "More").click();
  await waitForState(page.locator("#pmenu"), "rest");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: new RegExp("^" + label) })
    .click();
  if (label !== "Mute") await waitForState(page.locator("#pmenu"), "asking");
}
