import { expect, test, type Page } from "@playwright/test";
import { words } from "../../src/lib/words/en.ts";
import { words as spanish } from "../../src/lib/words/es.ts";
import { clip, player } from "../support/feed-actions.ts";
import { hold } from "../support/hold.ts";
import { pageHasSettled, waitForState } from "../support/wait.ts";

test("a player likes, saves, and reposts a clip, a failed save goes back, and a double tap saves once", async ({
  page,
}, info) => {
  const { finish, id, db } = await player(page, info, "701");
  try {
    await clip(page, "test-orbit-hop");
    const keys: string[] = [];
    await page.route("**/marks/save", route => {
      keys.push(route.request().headers()["idempotency-key"]!);
      return keys.length === 1 ? route.fulfill({ status: 503 }) : route.continue();
    });
    for (const kind of ["like", "save", "repost"]) {
      const button = page.locator(`[data-action="${kind}"]`);
      await waitForState(button, "off");
      await button.evaluate((el: HTMLButtonElement) => {
        el.click();
        el.click();
      });
      if (kind === "save") {
        await waitForState(button, "failed");
        await expect(button).toHaveAttribute("aria-pressed", "false");
        await page.getByRole("button", { name: "Try again" }).click();
      }
      await waitForState(button, "on");
      await expect(button).toHaveAttribute("aria-pressed", "true");
      expect(await db.gameMark.count({ where: { userId: id } })).toBe(1);
      if (kind === "save") expect(keys).toEqual([expect.any(String), keys[0]]);
      await button.click();
      await waitForState(button, "off");
    }
    expect(await db.commandReceipt.count({ where: { userId: id } })).toBe(6);
  } finally {
    await finish();
  }
});

test("a like made with no connection waits and is saved once when the connection returns", async ({
  page,
  context,
}, info) => {
  const { finish, id, db } = await player(page, info, "702");
  try {
    await clip(page);
    const button = page.locator('[data-action="like"]');
    await context.setOffline(true);
    await waitForState(page.locator("[data-feed]"), "offline");
    await button.click();
    await waitForState(button, "queued");
    expect(await db.gameMark.count({ where: { userId: id } })).toBe(0);
    await context.setOffline(false);
    await waitForState(button, "on");
    expect(await db.commandReceipt.count({ where: { userId: id } })).toBe(1);
    expect(await db.gameMark.count({ where: { userId: id } })).toBe(1);
  } finally {
    await context.setOffline(false);
    await finish();
  }
});

test("the taste card keeps more and less of a game and its maker and reports the game", async ({ page }, info) => {
  const { finish, id, db } = await player(page, info, "703");
  try {
    await clip(page, "test-orbit-hop");
    const more = page.getByRole("button", { name: /^(More|Settings · More or less like this)$/ });
    await more.click();
    const card = page.locator("[data-taste]");
    await waitForState(card, "ready");
    await expect(card.locator("[data-direction]")).toHaveCount(4);
    for (const kind of ["game", "maker"]) {
      const row = card.locator(`[data-kind="${kind}"]`);
      for (const direction of ["less", "more"]) {
        await row.getByRole("button", { name: new RegExp(direction, "i") }).click();
        await expect(row).toHaveAttribute("data-direction", direction);
      }
    }
    await page.keyboard.press("Escape");
    await more.click();
    await expect(card.locator('[data-direction="more"]')).toHaveCount(2);
    await page.getByText("Report this game").click();
    await page.getByRole("radio", { name: "Ads" }).click();
    await page.getByRole("button", { name: "Send report" }).click();
    await expect(page.getByText("Thanks for telling us")).toBeVisible();
    await page.getByRole("button", { name: "Done" }).click();
    await expect(page.locator('[data-slug="test-orbit-hop"]')).toHaveCount(0);
    expect(await db.feedTaste.findFirst({ where: { userId: id, kind: "game" } })).toMatchObject({ direction: "less" });
    expect(await db.gameReport.findFirst({ where: { userId: id } })).toMatchObject({ reason: "ads" });

    await clip(page, "test-tide-racer");
    await more.click();
    await waitForState(card, "ready");
    await page.getByText("Report this game").click();
    await page.getByRole("radio", { name: "Ads" }).click();
    const hide = page.getByRole("switch", { name: /Stop showing me this game/ });
    await hide.click();
    await expect(hide).toHaveAttribute("aria-checked", "false");
    await page.getByRole("button", { name: "Send report" }).click();
    await page.getByRole("button", { name: "Done" }).press("Enter");
    await expect(page.locator("[data-current=true]")).toHaveAttribute("data-slug", "test-tide-racer");
    // Closed with a key, the focus goes back to what opened the first card.
    await expect(more).toBeFocused();
    expect(await db.feedTaste.count({ where: { userId: id, kind: "game" } })).toBe(1);
    expect(await db.gameReport.count({ where: { userId: id } })).toBe(2);
  } finally {
    await finish();
  }
});

for (const teen of [true, false]) {
  test(`reporting hides the game when ${teen ? "a teen has no parental approval" : "an adult has turned off feed learning"}`, async ({
    page,
  }, info) => {
    const { finish, id, db } = await player(page, info, teen ? "708" : "709");
    try {
      await db.user.update({
        where: { id },
        data: teen ? { adultOn: new Date("2099-01-01") } : { feedPersonal: false },
      });
      await clip(page, "test-orbit-hop");
      await page.getByRole("button", { name: /^(More|Settings · More or less like this)$/ }).click();
      await waitForState(page.locator("[data-taste]"), "ready");
      await page.getByText("Report this game").click();
      // A press while the card still rises can go down on a choice and come up beside it, which picks none.
      await expect(page.getByRole("radio", { name: "Ads" })).toBeVisible();
      await pageHasSettled(page);
      await page.getByRole("radio", { name: "Ads" }).click();
      const statuses: number[] = [];
      page.on("response", response => {
        if (response.url().endsWith("/api/taste")) statuses.push(response.status());
      });
      if (!teen) await page.route("**/api/taste", route => route.fulfill({ status: 503 }), { times: 1 });
      await page.getByRole("button", { name: "Send report" }).click();
      if (!teen) {
        await waitForState(page.locator(".report"), "failed");
        await page.getByRole("button", { name: "Try again" }).click();
      }
      await expect(
        page.getByRole("dialog", { name: "Thanks for telling us" }).locator('[data-state="thanks"]'),
      ).toBeVisible();
      await page.getByRole("button", { name: "Done" }).click();
      await expect(page.locator('[data-slug="test-orbit-hop"]')).toHaveCount(0);
      expect(statuses).toEqual(teen ? [409] : [503, 409]);
      expect(await db.gameReport.count({ where: { userId: id } })).toBe(1);
      expect(await db.feedTaste.count({ where: { userId: id } })).toBe(0);
    } finally {
      await finish();
    }
  });
}

test("a signed-out visitor tapping Like is asked to sign in and the like is kept after", async ({ page }, info) => {
  const { finish, db, id, phone, password, button } = await player(page, info, "704");
  try {
    await page.context().clearCookies();
    await clip(page, "test-orbit-hop");
    const like = page.locator('[data-action="like"]');
    await like.click();
    await button(words.common.signIn).click();
    await page.getByLabel(words.field.phone, { exact: true }).fill(phone);
    await page.getByLabel(words.gettingIn.password).and(page.locator("input")).fill(password);
    await button(words.gettingIn.signIn).click();
    await waitForState(like, "on");
    expect(await db.gameMark.findFirst({ where: { userId: id } })).toMatchObject({
      kind: "like",
      gameId: "seed-game-orbit",
    });
  } finally {
    await finish();
  }
});

test("signing in brings the language of the account, and a Like pressed in English is still kept", async ({
  page,
}, info) => {
  const { finish, db, id, phone, password, button } = await player(page, info, "716");
  try {
    await db.user.update({ where: { id }, data: { language: "es" } });
    await page.context().clearCookies();
    await clip(page, "test-orbit-hop");
    await expect(page.locator("html")).toHaveAttribute("lang", /^en/);
    const like = page.locator('[data-action="like"]');
    await like.click();
    await button(words.common.signIn).click();
    await page.getByLabel(words.field.phone, { exact: true }).fill(phone);
    await page.getByLabel(words.gettingIn.password).and(page.locator("input")).fill(password);
    await button(words.gettingIn.signIn).click();
    await waitForState(like, "on");
    await expect(page.locator("html")).toHaveAttribute("lang", /^es/);
    await expect(page.getByRole("tab", { name: spanish.feed.tabs.fresh })).toBeVisible();
    expect(await db.gameMark.findFirst({ where: { userId: id } })).toMatchObject({
      kind: "like",
      gameId: "seed-game-orbit",
    });
    // The next page comes in it too.
    await page.reload();
    await expect(page.getByRole("tab", { name: spanish.feed.tabs.fresh })).toBeVisible();
  } finally {
    await finish();
  }
});

test("a Like tapped while a tab is on its way is kept after signing in", async ({ page }, info) => {
  const { finish, db, id, phone, password, button } = await player(page, info, "715");
  try {
    await page.context().clearCookies();
    await clip(page, "test-orbit-hop");
    const tab = await hold(page, "**/feed/followed/__route.js");
    await page.getByRole("tab", { name: "Followed" }).click();
    await tab.asked;
    const like = page.locator('[data-action="like"]');
    await like.click();
    await button(words.common.signIn).click();
    // The sheet someone closes stays closed, and the tab they left behind stays away.
    await button("Close").click();
    await tab.release("**/feed/followed/__data.json*");
    await pageHasSettled(page);
    await expect(page.locator("[data-sheet]")).toHaveCount(0);
    await expect(page).toHaveURL("/feed");
    await page.unrouteAll();
    const slow = await hold(page, "**/feed/your-turn/__data.json*");
    await page.getByRole("tab", { name: "Your turn" }).click();
    await slow.asked;
    await like.click();
    await button(words.common.signIn).click();
    await page.getByLabel(words.field.phone, { exact: true }).fill(phone);
    await slow.release();
    await page.getByLabel(words.gettingIn.password).and(page.locator("input")).fill(password);
    await button(words.gettingIn.signIn).click();
    await waitForState(like, "on");
    expect(await db.gameMark.findFirst({ where: { userId: id } })).toMatchObject({
      kind: "like",
      gameId: "seed-game-orbit",
    });
  } finally {
    await finish();
  }
});

/** A finger on the clip, as a phone tells a page of it. */
async function finger(page: Page, does: "down" | "up") {
  await page
    .locator("[data-current=true] video")
    .dispatchEvent("pointer" + does, { pointerType: "touch", isPrimary: true, clientX: 180, clientY: 260 });
}
async function tap(page: Page) {
  await finger(page, "down");
  await finger(page, "up");
  await page.locator("[data-current=true] video").dispatchEvent("click", { clientX: 180, clientY: 260 });
}

test("two taps on a clip like it and never take a like back, one tap opens the game, and a held finger opens the taste card", async ({
  page,
}, info) => {
  const { finish, id, db } = await player(page, info, "722");
  try {
    await clip(page, "test-orbit-hop");
    const like = page.locator('[data-action="like"]');
    await waitForState(like, "off");
    await tap(page);
    await tap(page);
    await waitForState(like, "on");
    expect(await db.gameMark.count({ where: { userId: id, kind: "like" } })).toBe(1);

    await finger(page, "down");
    const card = page.locator("[data-taste]");
    await waitForState(card, "ready");
    await finger(page, "up");
    await page.keyboard.press("Escape");
    await expect(card).toBeHidden();
    await expect(page).toHaveURL(/\/feed/);

    await tap(page);
    await tap(page);
    await tap(page);
    await expect(page).toHaveURL(/\/g\/test-orbit-hop/);
    expect(await db.gameMark.count({ where: { userId: id, kind: "like" } })).toBe(1);
  } finally {
    await finish();
  }
});
