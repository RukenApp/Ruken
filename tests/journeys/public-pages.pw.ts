// The pages that moved into the public pages' frame, opened in the built app: the stories draw in the browser only, and
// a page that fails on the server passes all of them.
import { expect, test, type Page } from "@playwright/test";
import { words as help } from "../../src/lib/words/help/en.ts";
import { words as legal } from "../../src/lib/words/legal/en.ts";
import { words as maker } from "../../src/lib/words/maker/en.ts";
import { words as frame } from "../../src/lib/words/public/en.ts";
import { layoutProblems } from "../support/layout.ts";
import { articleOf, legalText, textOf } from "../support/page-text.ts";
import { pageRoot, presetConsent } from "../support/phone.ts";
import { player } from "../support/playing.ts";
import { waitForState } from "../support/wait.ts";

const GUIDE = "/help/get-your-game-on-ruken";
const PAGES = [
  ["/terms", 200, legal.terms.title],
  ["/privacy", 200, legal.privacy.title],
  ["/cookies", 200, legal.cookiePage.title],
  ["/legal/maker-agreement", 200, maker.studio.deal],
  ["/help", 200, help.title],
  ["/help/topic/making", 200, help.topics.making],
  [GUIDE, 200, help.answers["get-your-game-on-ruken"].title],
  ["/help/github?from=" + GUIDE, 200, help.answers.github.title],
  ["/help/how-the-feed-works", 200, help.answers["how-the-feed-works"].title],
  ["/help/not-a-page", 404, help.missing],
] as const;

async function openEach(page: Page, signedIn: boolean) {
  await presetConsent(page);
  for (const [path, status, title] of PAGES) {
    const answer = await page.goto(path);
    expect(answer?.status(), path).toBe(status);
    expect(answer?.headers()["cache-control"], path).toBe("private, no-store");
    await waitForState(pageRoot(page), "ready");
    await expect(page.getByRole("heading", { level: 1 }), path).toHaveText([title]);
    const inside = page.locator("main > [data-public-frame]");
    await expect(inside, path).toHaveCount(1);
    await expect(page.locator("main"), path).toHaveCount(1);
    await expect(page.locator("footer"), path).toHaveCount(1);
    await expect(page.locator("nav.menu"), path).toHaveCount(0);
    await expect(inside.locator('a[href^="/sign-in?next="]'), path).toHaveCount(signedIn ? 0 : 2);
    await expect(inside.locator("a", { hasText: frame.back }), path).toHaveCount(signedIn ? 1 : 0);
    expect(await layoutProblems(page), path).toEqual([]);
  }
}

test("Help and the legal pages open in the public frame for a visitor", async ({ page }) => {
  await openEach(page, false);
});

test("Help and the legal pages open in the public frame for a member, with the way back to the feed", async ({ page }) => {
  const account = await player(page);
  try {
    await openEach(page, true);
    const back = page.getByRole("link", { name: frame.back });
    if (!(await back.isVisible())) await page.getByRole("button", { name: frame.menu.open }).click();
    await back.click();
    await expect(page).toHaveURL("/feed");
  } finally {
    await account.cleanup();
  }
});

test("the legal pages say every word they said before they moved", async ({ page }) => {
  const paid: readonly string[] = [legal.privacy.shares, legal.privacy.fans, ...legal.privacy.paid];
  for (const [path, name] of [["/terms", "terms"], ["/privacy", "privacy"], ["/cookies", "cookies"],
    ["/legal/maker-agreement", "maker-agreement"]] as const) {
    const answer = await page.request.get(path);
    expect(answer.status(), path).toBe(200);
    const said = articleOf(await answer.text());
    // The money here is pretend, so Privacy also says who shares a studio's money and what is kept of how someone is paid. Production has none of these.
    if (name === "privacy") expect(said.filter(line => paid.includes(line)), path).toEqual(paid);
    expect(said.filter(line => !paid.includes(line)), path).toEqual(legalText(name));
  }
});

test("a wrong address of a machine, the staff or a file says no more than it did", async ({ page }) => {
  const read = async (path: string) => {
    const answer = await page.request.get(path);
    expect(answer.status(), path).toBe(404);
    const html = await answer.text();
    expect(html, path).not.toContain("data-public-frame");
    return textOf(html.replace(/<(script|style)[\s\S]*?<\/\1>/g, ""));
  };
  expect(await read("/media/nothing")).toEqual([]);
  // A staff page that exists looks to a stranger like one that doesn't.
  const staff = await read("/staff/games");
  for (const path of ["/staff/nothing", "/staff/no/such/room", "/api/nothing", "/api/v1/no/such/thing", "/jobs/nothing", "/webhooks/nothing"])
    expect(await read(path), path).toEqual(staff);
});
