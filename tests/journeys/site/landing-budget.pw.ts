import { pageRoot } from "../../support/phone.ts";
import { expect, test } from "@playwright/test";
import { gzipSync } from "node:zlib";
import { waitForState } from "../../support/wait.ts";

test("the phone landing stays under 150 KiB and shows its hero within 2.5 seconds on 4G", async ({ page, context }) => {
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
  await page.goto("/");
  await waitForState(pageRoot(page), "ready");
  const ms = await page.evaluate(() => new Promise<number>(resolve => {
    const observer = new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        if ("identifier" in entry && entry.identifier === "hero") {
          observer.disconnect();
          resolve(entry.startTime);
        }
      }
    });
    observer.observe({ type: "element", buffered: true });
  }));
  const bytes = (await Promise.all(scripts)).reduce((sum, n) => sum + n, 0);
  console.log({ bytes, ms });
  expect(bytes).toBeGreaterThan(0);
  expect(bytes).toBeLessThan(150 * 1024);
  expect(ms).toBeGreaterThan(0);
  expect(ms).toBeLessThan(2500);
});
