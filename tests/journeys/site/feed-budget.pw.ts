import { presetConsent } from "../../support/phone.ts";
import { expect, test } from "@playwright/test";
import { gzipSync } from "node:zlib";
import { waitForState } from "../../support/wait.ts";

test("the phone feed stays under 150 KiB and starts within 2.5 seconds on 4G", async ({ page, context }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 40,
    downloadThroughput: 9_000_000 / 8,
    uploadThroughput: 1_500_000 / 8,
    connectionType: "cellular4g",
  });
  const scripts: Promise<number>[] = [];
  page.on("response", (response) => {
    if (response.request().resourceType() === "script" && response.url().startsWith("http://localhost:4173/"))
      scripts.push(response.body().then((body) => gzipSync(body).length));
  });
  await page.addInitScript(() =>
    document.addEventListener("playing", () => performance.mark("first-clip"), { capture: true, once: true }),
  );
  await page.goto("/feed");
  await waitForState(page.locator("[data-current=true] .clip"), "playing");
  const ms = await page.evaluate(() => performance.getEntriesByName("first-clip")[0]!.startTime);
  const bytes = (await Promise.all(scripts)).reduce((sum, n) => sum + n, 0);
  console.log({ bytes, ms });
  expect(bytes).toBeGreaterThan(0);
  expect(bytes).toBeLessThan(150 * 1024);
  expect(ms).toBeLessThan(2500);
});

test("a vertical finger swipe advances one clip and a sideways swipe opens Followed", async ({ page, context }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true });
  await presetConsent(page);
  await page.goto("/feed");
  await waitForState(page.locator("[data-current=true] .clip"), "playing");
  async function swipe(dx: number, dy: number) {
    const x = 240,
      y = 330;
    // A flick shorter than half a page depends on release velocity. Model 8 frames of finger
    // movement independently of the time the test runner spends between CDP calls.
    const frame = 1 / 60;
    const start = Date.now() / 1000 - 9 * frame;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", timestamp: start, touchPoints: [{ x, y }] });
    for (let i = 1; i <= 8; i++)
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        timestamp: start + i * frame,
        touchPoints: [{ x: x + (i * dx) / 8, y: y + (i * dy) / 8 }],
      });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", timestamp: start + 9 * frame, touchPoints: [] });
  }
  await swipe(0, -270);
  await expect(page.locator("[data-id]").nth(1)).toHaveAttribute("data-current", "true");
  await expect(page.locator("[data-moving]")).toHaveAttribute("data-moving", "no");
  await swipe(-160, 0);
  await expect(page).toHaveURL("/feed/followed");
});
