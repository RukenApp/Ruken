// Sentry and PostHog wait for the person's yes (spec slice 1, criteria 9 and 10), each way: with no record, V1's old
// yes or the switch off, nothing goes to PostHog or the stand-in Sentry and nothing is written to cookies or storage;
// with the switch on, the request goes out. Every report carries its environment and release, the Worker's always.
// PostHog's hosts are caught in the browser and the Sentry address is the stand-in's: nothing reaches either service.
import { expect, test, type BrowserContext, type Page, type Request } from "@playwright/test";
import { openApp, pageRoot } from "../../support/phone.ts";
import { catchPostHog, sentrySeen, toSentry } from "../../support/stand-ins.ts";

const BASE = "http://localhost:4173";

async function consent(context: BrowserContext, value: string): Promise<void> {
  await context.addCookies([{ name: "rk_consent", value, url: BASE, httpOnly: value.startsWith("v1.") }]);
}

/** Throws an error in the page outside any handler, as a broken screen would. */
async function breakThePage(page: Page, marker: string): Promise<void> {
  const thrown = page.waitForEvent("pageerror", error => error.message.includes(marker));
  await page.evaluate(message => {
    requestAnimationFrame(() => {
      throw new Error(message);
    });
  }, marker);
  await thrown;
}

/** What the page stored beyond the consent record itself. */
async function stored(page: Page) {
  return page.evaluate(() => ({
    cookies: document.cookie
      .split(";")
      .map(part => part.trim().split("=")[0])
      .filter(name => name !== "" && name !== "rk_consent"),
    local: Object.keys(localStorage),
    session: Object.keys(sessionStorage),
  }));
}

/** Opens the app with the requests to both services counted, then waits for the network to go quiet. */
async function openCounting(page: Page) {
  const posthog = await catchPostHog(page.context());
  const sentry: Request[] = [];
  page.on("request", request => {
    if (toSentry(request)) sentry.push(request);
  });
  await openApp(page, `${BASE}/`, "preserve");
  await page.waitForLoadState("networkidle");
  return { posthog, sentry };
}

/** With no yes, the page sends nothing to either service, even when it breaks, and stores nothing. */
async function nothingGoesOut(page: Page, context: BrowserContext, value: string | undefined): Promise<void> {
  if (value !== undefined) await consent(context, value);
  const { posthog, sentry } = await openCounting(page);
  await expect(pageRoot(page)).toHaveAttribute("data-errors", "off");
  await expect(pageRoot(page)).toHaveAttribute("data-analytics", "off");
  await breakThePage(page, "journey with no yes");
  await page.waitForLoadState("networkidle");
  expect(posthog).toEqual([]);
  expect(sentry).toEqual([]);
  expect(await stored(page)).toEqual({ cookies: [], local: [], session: [] });
}

test("with no record, nothing goes to PostHog or Sentry and nothing is stored", async ({ page, context }) => {
  await nothingGoesOut(page, context, undefined);
});

test("with V1's old yes, nothing goes to PostHog or Sentry and nothing is stored", async ({ page, context }) => {
  await nothingGoesOut(page, context, "v1.2026-11-30");
});

test("with both switches off, nothing goes to PostHog or Sentry and nothing is stored", async ({ page, context }) => {
  await nothingGoesOut(page, context, "v2.2026-12-12.00");
});

test("with Shows what people like on, PostHog starts and Sentry stays off", async ({ page, context }) => {
  await consent(context, "v2.2026-12-12.01");
  const posthog = await catchPostHog(context);
  const sentry: Request[] = [];
  page.on("request", request => {
    if (toSentry(request)) sentry.push(request);
  });
  await openApp(page, `${BASE}/`);
  await expect(pageRoot(page)).toHaveAttribute("data-analytics", "on");
  await expect.poll(async () => (await stored(page)).local.some(name => name.startsWith("ph_"))).toBe(true);
  await expect(pageRoot(page)).toHaveAttribute("data-errors", "off");
  await breakThePage(page, "journey analytics only");
  await page.waitForLoadState("networkidle");
  expect(sentry).toEqual([]);
  // It has nothing to say until there is an event, and asks PostHog for nothing: a question would carry the page's address.
  expect(posthog).toEqual([]);
});

test("with Finds what breaks on, a broken page reaches Sentry with its environment and release", async ({
  page,
  context,
}) => {
  await consent(context, "v2.2026-12-12.10");
  const posthog = await catchPostHog(context);
  await openApp(page, `${BASE}/`);
  await expect(pageRoot(page)).toHaveAttribute("data-errors", "on");
  await expect(pageRoot(page)).toHaveAttribute("data-analytics", "off");
  const marker = `journey browser ${crypto.randomUUID()}`;
  const sent = page.waitForRequest(toSentry);
  await breakThePage(page, marker);
  await sent;
  await expect
    .poll(async () => (await sentrySeen()).find(event => JSON.stringify(event).includes(marker)))
    .toMatchObject({ environment: "preview", release: expect.stringMatching(/^[0-9a-f]{40}$/) });
  const event = (await sentrySeen()).find(one => JSON.stringify(one).includes(marker)) ?? {};
  // No IP address, no cookies.
  expect(JSON.stringify(event)).not.toContain("rk_consent");
  expect((event.user as { ip_address?: string } | undefined)?.ip_address).toBeUndefined();
  // Sentry is told not to work out the address itself from where the report came from.
  expect((event.sdk as { settings?: { infer_ip?: string } } | undefined)?.settings?.infer_ip).toBe("never");
  expect(posthog).toEqual([]);
});

test("an error in a route on the Worker reaches Sentry with its environment and release", async ({ request }) => {
  const marker = crypto.randomUUID();
  // Asked the way a person's browser asks through Cloudflare: with the consent cookie and the person's address.
  const address = "203.0.113.77";
  const answer = await request.get(`${BASE}/errors-check?check=${marker}`, {
    headers: { cookie: "rk_consent=v2.2026-12-12.10", "cf-connecting-ip": address, "x-forwarded-for": address },
  });
  expect(answer.status()).toBe(500);
  await expect
    .poll(async () => (await sentrySeen()).find(event => JSON.stringify(event).includes(marker)))
    .toMatchObject({ environment: "preview", release: expect.stringMatching(/^[0-9a-f]{40}$/) });
  // No IP address, no cookies.
  const event = JSON.stringify((await sentrySeen()).find(one => JSON.stringify(one).includes(marker)));
  expect(event).not.toContain(address);
  expect(event).not.toContain("rk_consent");
  expect(event).not.toContain("ip_address");
});

test("the hourly jobs' run reaches Sentry with its schedule, and each job that failed with it", async ({ request }) => {
  const answer = await request.post(`${BASE}/jobs/report`, {
    headers: { authorization: "Bearer local-journeys-only" },
    data: { cron: "0 * * * *", failures: ["/jobs/texts answered 500"] },
  });
  expect(answer.status()).toBe(200);
  await expect
    .poll(async () => (await sentrySeen()).find(event => event.monitor_slug === "hourly-jobs"))
    .toMatchObject({ status: "ok", monitor_config: { schedule: { type: "crontab", value: "0 * * * *" } } });
  await expect
    .poll(async () => JSON.stringify(await sentrySeen()))
    .toContain("A timed job failed: /jobs/texts answered 500");
});

test("when Sentry's code cannot come in, the page still works and says errors failed to start", async ({ browser }) => {
  // The files a first load fetches with no yes; anything more is a service's code, held back here like a lost network.
  const plain = await browser.newContext();
  const first: string[] = [];
  const firstPage = await plain.newPage();
  firstPage.on("request", request => first.push(request.url()));
  await openApp(firstPage, `${BASE}/`);
  await firstPage.waitForLoadState("networkidle");
  await plain.close();

  const context = await browser.newContext();
  await consent(context, "v2.2026-12-12.10");
  await context.route(/\/_app\/immutable\/.*\.js$/, route =>
    first.includes(route.request().url()) ? route.continue() : route.abort("internetdisconnected"),
  );
  const page = await context.newPage();
  await openApp(page, `${BASE}/`);
  await expect(pageRoot(page)).toHaveAttribute("data-errors", "failed");
  await expect(pageRoot(page)).toHaveAttribute("data-state", "ready");
  await context.close();
});
