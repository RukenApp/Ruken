import { expect, type Page, type TestInfo } from "@playwright/test";
import { settingsFixture } from "./settings.ts";
import { openApp } from "./phone.ts";
import { waitForState } from "./wait.ts";

export async function player(page: Page, info: TestInfo, area: string) {
  const account = await settingsFixture(page, info, area);
  const { db, id } = account;
  return { ...account, async finish() {
    await db.gameReport.deleteMany({ where: { userId: id } });
    await db.wishlist.deleteMany({ where: { userId: id } });
    await db.gameFollow.deleteMany({ where: { userId: id } });
    await db.makerFollow.deleteMany({ where: { followerId: id } });
    await db.commandReceipt.deleteMany({ where: { userId: id } });
    await account.finish();
  } };
}

export async function clip(page: Page, slug?: string) {
  await openApp(page, "/feed");
  await waitForState(page.locator("[data-current=true] .clip"), "playing");
  if (slug) await selectClip(page, slug);
}

export async function selectClip(page: Page, slug: string) {
  await page.locator(`[data-slug="${slug}"]`).first().evaluate(el => el.scrollIntoView({ behavior: "instant" }));
  await expect(page.locator("[data-current=true]")).toHaveAttribute("data-slug", slug);
  await waitForState(page.locator("[data-current=true] .clip"), "playing");
}

/** The shown clip, paused. Without a graphics chip, WebKit takes seconds to answer a press on a card over a moving, blurred clip. */
export async function stillClip(page: Page, slug: string) {
  await clip(page, slug);
  await page.locator("[data-current=true] video").evaluate((video: HTMLVideoElement) => video.pause());
  await waitForState(page.locator("[data-current=true] .clip"), "paused");
}
