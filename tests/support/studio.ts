import { expect, type Page, type TestInfo } from "@playwright/test";
import { readFileSync } from "node:fs";
import { settingsFixture } from "./settings.ts";
import { openApp, pageRoot } from "./phone.ts";
import { waitForState } from "./wait.ts";

export async function studio(page: Page, info: TestInfo, area: string) {
  const fixture = await settingsFixture(page, info, area);
  const { db, id } = fixture;
  const slug = "moss-" + id.slice(0, 8);
  const handle = "fern-" + id.slice(0, 8);
  await db.makerPage.create({ data: { userId: id, name: "Dana", handle } });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const next = async (question: string) => {
    await button("Next").click();
    await expect(page.locator("#q-" + question)).toBeVisible();
    await waitForState(pageRoot(page), "ready");
  };
  const start = async () => {
    await openApp(page, "/make/new");
    await page.getByRole("textbox").first().fill(slug);
    await waitForState(page.locator("#q-name"), "free");
    await next("line");
  };
  const pick = async (project: string) => {
    await page.getByRole("radio", { name: "preview-maker/" + project }).click();
    await expect(page.getByRole("button", { name: /Which branch.*main/ })).toBeVisible();
  };
  const connect = async () => {
    await page.getByRole("link", { name: "Connect GitHub" }).click();
    await waitForState(page.locator("[data-files]"), "pick-project");
    await waitForState(pageRoot(page), "ready");
  };
  const slot = (shape: string) => page.locator('[data-slot="' + shape + '"]');
  const video = async (shape: string, ms: number) => {
    const buffer = readFileSync("src/stories/clips/tall.mp4");
    buffer.writeUInt32BE(ms, buffer.indexOf("mvhd") + 20);
    await slot(shape).locator("input").setInputFiles({ name: "fern.mp4", mimeType: "video/mp4", buffer });
  };
  const pictures = async () => {
    const png = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 640;
      canvas.getContext("2d")!.fillRect(0, 0, 640, 640);
      return canvas.toDataURL().split(",")[1]!;
    });
    const buffer = Buffer.from(png, "base64");
    for (let i = 1; i <= 3; i++) {
      await slot("pictures").locator("input").setInputFiles({ name: "fern.png", mimeType: "image/png", buffer });
      await expect(slot("pictures").locator('[data-state="added"]')).toHaveCount(i);
    }
  };
  async function finish() {
    // Pulls are append-only. Revoke the synthetic session and release its phone for the next run.
    try {
      await db.session.deleteMany({ where: { userId: id } });
      await db.user.update({ where: { id }, data: { phoneNumber: null, phoneNumberVerified: false } });
    } finally { await db.$disconnect(); }
  }
  return { db, id, slug, handle, button, next, start, connect, pick, slot, video, pictures, finish };
}
