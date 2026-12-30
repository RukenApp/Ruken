import { expect, test } from "@playwright/test";
import { openApp } from "../support/phone.ts";
import { studio } from "../support/studio.ts";
import { waitForState } from "../support/wait.ts";

test("clips of 15 to 60 seconds and three pictures go up, a long clip is refused, and the fifth is the most", async ({
  page,
}, info) => {
  const { start, slug, slot, video, pictures, next, finish } = await studio(page, info, "733");
  try {
    await start();
    await openApp(page, "/make/" + slug + "/clips");
    const upright = slot("upright");
    await upright
      .locator("input")
      .setInputFiles({ name: "bad.mp4", mimeType: "video/mp4", buffer: Buffer.from("no movie") });
    await waitForState(upright, "cant-open");
    await expect(upright).toContainText("That file doesn't look like a video.");
    await video("upright", 14999);
    await waitForState(upright, "too-short");
    await video("upright", 100000);
    await waitForState(upright, "too-long");
    await expect(upright).toContainText("1 minute 40 seconds");
    for (let i = 1; i <= 5; i++) {
      await video("upright", i === 1 ? 15000 : 60000);
      await expect(upright.locator('[data-state="added"]')).toHaveCount(i);
    }
    await waitForState(upright, "full");
    await expect(upright.locator("input")).toHaveCount(0);
    await video("wide", 45000);
    await waitForState(slot("wide"), "added");
    await slot("pictures").locator("input").setInputFiles("src/stories/clips/ladder/maker-photo.jpg");
    await expect(slot("pictures")).toContainText("Choose a picture at least 640 pixels wide and tall.");
    await pictures();
    await next("about");
  } finally {
    await finish();
  }
});
