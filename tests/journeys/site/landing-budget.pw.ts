// Home's limits (public pages spec, section 6.1), on the journeys' own small pictures. The live page's weight is read by hand.
import { expect, test, type Page } from "@playwright/test";
import { countScript, countWeight, HOME_SCRIPT_LIMIT } from "../../support/first-load.ts";
import { LAYOUTS } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";

/** Opens Home, and waits until its clip's player is there: the last thing Home asks for by itself. */
async function openHome(page: Page) {
  await page.goto("/");
  await waitForState(page.locator("[data-home]"), "game");
  await expect(page.locator("[data-clip]")).toHaveAttribute("data-clip", "player");
}

/** When the headline and the clip's poster were painted, and how much has moved by itself. */
const painted = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<{ hero: number; pick: number; moved: number }>(resolve => {
        const at: Record<string, number> = {};
        let moved = 0;
        new PerformanceObserver(list => {
          for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[])
            if (!entry.hadRecentInput) moved += entry.value;
        }).observe({ type: "layout-shift", buffered: true });
        new PerformanceObserver(list => {
          for (const entry of list.getEntries())
            if ("identifier" in entry) at[String(entry.identifier)] = entry.startTime;
          const { hero, pick } = at;
          // The shifts were handed over before this frame, so they are all counted by the next one.
          if (hero !== undefined && pick !== undefined)
            requestAnimationFrame(() => requestAnimationFrame(() => resolve({ hero, pick, moved })));
        }).observe({ type: "element", buffered: true });
      }),
  );

test("Home on a phone stays under 105 KiB of script and 400 KB in all, and shows its headline and poster within 2.5 seconds on 4G", async ({
  page,
  context,
}) => {
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 40,
    downloadThroughput: 9_000_000 / 8,
    uploadThroughput: 1_500_000 / 8,
    connectionType: "cellular4g",
  });
  const script = countScript(page),
    weight = countWeight(page);
  await openHome(page);
  const read = { script: await script(), weight: await weight(), ...(await painted(page)) };
  console.log(read);
  expect(read.script).toBeGreaterThan(0);
  expect(read.script).toBeLessThan(HOME_SCRIPT_LIMIT);
  expect(read.weight).toBeGreaterThan(read.script);
  expect(read.weight).toBeLessThan(400_000);
  for (const ms of [read.hero, read.pick]) {
    expect(ms).toBeGreaterThan(0);
    expect(ms).toBeLessThan(2500);
  }
  expect(read.moved).toBeLessThanOrEqual(0.02);
});

test.describe("on a computer", () => {
  test.use(LAYOUTS.computer);
  test("Home on a computer stays under 600 KB with the maker's pictures, and nothing moves as it loads", async ({
    page,
  }) => {
    const weight = countWeight(page);
    await openHome(page);
    const stills = page.locator("[data-pick] .stills img");
    await expect(stills).toHaveCount(3);
    await expect
      .poll(() => stills.evaluateAll(all => all.every(img => (img as HTMLImageElement).naturalWidth > 0)))
      .toBe(true);
    const read = { weight: await weight(), ...(await painted(page)) };
    console.log(read);
    expect(read.weight).toBeLessThan(600_000);
    expect(read.moved).toBeLessThanOrEqual(0.02);
  });
});
