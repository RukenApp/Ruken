import { expect } from "@playwright/test";
import { words } from "../../../src/lib/words/en.ts";
import { words as people } from "../../../src/lib/words/people/en.ts";
import { words as profiles } from "../../../src/lib/words/profiles/en.ts";
import { player } from "../../support/feed-actions.ts";
import { openApp } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { test } from "./member-test.ts";
import { button, remove, target, top } from "./person.ts";

test("a visitor who presses More is asked to sign in, and comes back to the page", async ({ page }) => {
  for (const [name, path] of [
    [words.common.signIn, "sign-in"],
    [words.signInAsk.make, "sign-up"],
  ] as const) {
    await openApp(page, "/@" + target);
    await button(page, people.menu.more).click();
    await expect(page.getByRole("dialog", { name: words.signInAsk.title })).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name, exact: true }).click();
    await expect(page).toHaveURL("/" + path + "?next=/@" + target);
  }
});

test("a member follows someone from their page, and blocking them ends it", async ({ page }, info) => {
  const { db, id, finish } = await player(page, info, "847"),
    follow = top(page).locator(".follow").first();
  const following = () => db.makerFollow.count({ where: { followerId: id } });
  try {
    await openApp(page, "/@" + target);
    await follow.click();
    await expect(follow).toHaveAttribute("aria-pressed", "true");
    await expect.poll(following).toBe(1);
    await page.reload();
    await expect(follow).toHaveAttribute("aria-pressed", "true");
    await button(page, people.menu.more).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: new RegExp("^" + people.menu.block) })
      .click();
    await button(page, people.menu.block).click();
    await expect(top(page)).toHaveAttribute("data-relation", "blocked");
    expect(await following()).toBe(0);
    // Unblocking doesn't follow them again.
    await button(page, people.menu.unblock).click();
    await expect(top(page)).toHaveAttribute("data-relation", "none");
    await expect(follow).toHaveAttribute("aria-pressed", "false");
  } finally {
    await remove(page, "block");
    await finish();
  }
});

test("a page report that doesn't send keeps its answer, is sent once, and can be taken back", async ({
  page,
}, info) => {
  const { db, id, finish } = await player(page, info, "848"),
    card = page.locator("[data-report]"),
    r = profiles.pageReport;
  const reason = page.getByRole("radio", { name: r.reasons.scam }),
    api = `**/api/pages/${target}/report`;
  const reports = () => db.pageReport.count({ where: { userId: id } });
  const open = async () => {
    await button(page, people.menu.more).click();
    await page.getByRole("dialog").getByRole("button", { name: people.menu.report }).click();
    await waitForState(card, "rest");
  };
  try {
    await openApp(page, "/@" + target);
    await open();
    await reason.click();
    await page.route(api, route => route.abort());
    await button(page, words.report.send).click();
    await waitForState(card, "failed");
    await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
    await expect(reason).toBeChecked();
    expect(await reports()).toBe(0);
    await page.unroute(api);
    await page
      .getByRole("dialog")
      .getByRole("button", { name: words.common.tryAgain })
      .or(button(page, words.report.send))
      .click();
    await waitForState(card, "thanks");
    expect(await reports()).toBe(1);
    await button(page, words.common.done).click();
    await open();
    await expect(reason).toBeChecked();
    await button(page, r.withdraw).click();
    await expect(card).toHaveCount(0);
    expect(await reports()).toBe(0);
  } finally {
    await db.pageReport.deleteMany({ where: { userId: id } });
    await finish();
  }
});
