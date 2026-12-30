import { expect, test, type Page } from "@playwright/test";
import { splitStarts } from "../../../src/features/money/split.ts";
import { handOn } from "../../support/hands.ts";
import { plugInPad } from "../../support/pad.ts";
import { openApp } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";
import { twoPeople } from "./two-people.ts";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const pool = (page: Page) => page.locator("section[data-pool]");
const home = "/studio/money/creators";

async function ask({ db, maker, leo, on }: Awaited<ReturnType<typeof twoPeople>>) {
  const at = new Date(),
    fromPeriod = splitStarts(+at);
  const { id: askId } = await db.shareAsk.create({
    data: { studioUserId: maker, state: "agreed", askedAt: at, endedAt: at },
  });
  await db.splitVersion.create({
    data: {
      studioUserId: maker,
      fromPeriod,
      askId,
      at,
      shares: {
        create: [
          { userId: maker, percent: 60 },
          { userId: leo, percent: 40 },
        ],
      },
    },
  });
  const asker = await on(maker),
    other = await on(leo);
  for (const page of [asker, other]) await plugInPad(page);
  const hand = handOn(asker, "pad");
  await openApp(asker, "/studio/money");
  await hand.press(asker.getByRole("link", { name: "Change creator pool" }));
  await waitForState(pool(asker), "ready");
  await expect(pool(asker)).toHaveAttribute("data-pool", "off");
  await asker.locator(".rk-chip").filter({ hasText: /^10%$/ }).press("Space");
  await asker.getByRole("radio", { name: "Half and half" }).press("Space");
  await checkPage(asker);
  await hand.press(button(asker, "Ask everyone"));
  await expect(asker).toHaveURL(/\/studio\/money\/creators\/[a-z][a-z0-9]{23}$/);
  await waitForState(pool(asker), "ready");
  await openApp(other, "/studio/money");
  await expect(other.locator("[data-money=page]")).not.toContainText("$");
  await other.getByRole("link", { name: /Pixel Fern wants to change the creator pool/ }).click();
  await waitForState(pool(other), "ready");
  await expect(pool(other)).toHaveAttribute("data-pool", "to-answer");
  await expect(pool(other)).toContainText("40%");
  await checkPage(other);
  return { asker, other, fromPeriod };
}

test("everyone agrees and it starts next month", async ({ page, browser }, info) => {
  const people = await twoPeople(browser, page, info, "835");
  try {
    const { asker, other, fromPeriod } = await ask(people);
    await handOn(other, "pad").press(button(other, "Yes, that's fine"));
    await expect(pool(other)).toContainText("Everyone said yes");
    await openApp(asker, home);
    await expect(pool(asker)).toHaveAttribute("data-pool", "changing");
    expect(await people.db.poolVersion.findMany({ where: { studioUserId: people.maker } })).toMatchObject([
      { percent: 10, clips: 50, fromPeriod },
    ]);
  } finally {
    await people.finish();
  }
});

test("one no changes nothing, and nobody is asked again for 7 days", async ({ page, browser }, info) => {
  const people = await twoPeople(browser, page, info, "836");
  try {
    const { asker, other } = await ask(people);
    await button(other, "No, keep it as it is").click();
    await expect(pool(other)).toContainText("You said no");
    await openApp(asker, new URL(asker.url()).pathname);
    await expect(pool(asker)).toContainText("Leo said no");
    await button(asker, "Take it back").click();
    await expect(asker).toHaveURL(home);
    await expect(asker.locator("[data-again]")).toContainText("You can ask again on");
    await expect(button(asker, "Ask everyone")).toHaveCount(0);
    await expect(pool(asker)).toContainText("Your last question is over");
    expect(await people.db.poolVersion.count({ where: { studioUserId: people.maker } })).toBe(0);
  } finally {
    await people.finish();
  }
});
