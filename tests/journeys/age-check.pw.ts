import { expect, test, type Page } from "@playwright/test";
import { makeSignature } from "better-auth/crypto";
import pg from "pg";
import { openApp } from "../support/phone.ts";
import { pageHasSettled, waitForState } from "../support/wait.ts";

const path = "/g/test-night";
const gate = (page: Page) => page.locator("[data-age-check]");

async function connect() {
  const url = new URL(process.env.TEST_DATABASE_URL!);
  if (!["localhost", "127.0.0.1", "[::1]", "postgres"].includes(url.hostname) || url.search)
    throw new Error("Age journeys need the disposable test database");
  const db = new pg.Client({ connectionString: url.href });
  await db.connect();
  return db;
}

// Independent local sessions let every browser exercise both tiers without changing a seeded account.
async function session(page: Page, db: pg.Client, adult: boolean) {
  const id = crypto.randomUUID(),
    token = crypto.randomUUID().replaceAll("-", "");
  await db.query(
    `INSERT INTO "User" (id,name,email,"adultOn","updatedAt")
    VALUES ($1,'Test Player',$2, CURRENT_DATE + $3::int,now())`,
    [id, id + "@test.ruken.invalid", adult ? -1 : 365],
  );
  await db.query(
    `INSERT INTO "Session" (id,token,"userId","expiresAt","updatedAt")
    VALUES ($1,$2,$1,now()+interval '30 days',now())`,
    [id, token],
  );
  const signature = await makeSignature(token, "ruken-synthetic-preview-accounts-only");
  await page.context().addCookies([
    {
      name: "rk_session",
      value: encodeURIComponent(token + "." + signature),
      url: "http://localhost:4173",
      httpOnly: true,
    },
  ]);
  return id;
}

test("18+ games return 404 to signed-out and teen viewers and run the age check once for adults", async ({
  page,
  baseURL,
}) => {
  const db = await connect();
  const ids: string[] = [];
  async function missing() {
    for (const suffix of ["", "/updates", "/achievements"]) {
      const response = await page.request.get(path + suffix);
      expect(response.status()).toBe(404);
      const html = await response.text();
      expect(html).toContain("Search for it");
      expect(html).not.toContain("Test Night");
    }
  }
  async function check(outcome: string) {
    await openApp(page, path);
    await page.locator(".actions .play").click();
    await waitForState(gate(page), "start");
    await page.getByText("Start with Didit").click();
    await expect(page).toHaveURL(/\/api\/accounts\/age-check\/fake\?/);
    const choose = (name: string) => page.getByRole("button", { name, exact: true }).click();
    if (outcome === "id") {
      await Promise.all([page.waitForEvent("domcontentloaded"), choose("borderline")]);
    }
    await choose(outcome);
    await waitForState(gate(page), ["id", "passed"].includes(outcome) ? "passed" : "failed");
    await expect(gate(page)).toBeVisible();
    return gate(page).textContent();
  }
  try {
    await missing();
    ids.push(await session(page, db, false));
    await missing();
    for (const tier of ["face", "id"]) {
      const id = await session(page, db, true);
      ids.push(id);
      if (tier === "face") {
        const failed = await check("failed");
        expect(failed).toContain("couldn't confirm");
        expect(await check("banned_face")).toBe(failed);
      }
      await check(tier === "face" ? "passed" : "id");
      const record = await db.query('SELECT "ageCheckTier" FROM "User" WHERE id=$1 AND "ageVerifiedAt" IS NOT NULL', [
        id,
      ]);
      expect(record.rows).toEqual([{ ageCheckTier: tier }]);
      await openApp(page, path);
      await expect(gate(page)).toHaveCount(0);
      const again = await page.request.post("/api/accounts/age-check/start", {
        headers: { origin: new URL(baseURL!).origin },
        data: {},
      });
      expect(await again.json()).toEqual({ passed: true });
      await expect(page.locator(".actions .play")).toBeVisible();
    }
  } finally {
    await db.query('DELETE FROM "User" WHERE id = ANY($1)', [ids]);
    await db.end();
  }
});

test("the age check goes back to the game or the extra it was asked for, and nowhere else", async ({
  page,
  baseURL,
}) => {
  const db = await connect();
  const id = await session(page, db, true),
    headers = { origin: new URL(baseURL!).origin };
  try {
    const extra = "/g/test-store-frog/store?buy=frog-island&checked=1",
      play = "/play/test-night",
      from = play + "?from=" + "c".repeat(24);
    for (const [next, goes] of [
      [path + "?checked=1", true],
      [extra, true],
      [extra + "&next=/feed", false],
      ["/g/test-store-frog/store?checked=1", false],
      ["/feed", false],
      [play + "?checked=1", true],
      [from + "&checked=1", true],
      [play, false],
      [from, false],
      [from + "&checked=1&next=/feed", false],
      [play + "?from=/feed&checked=1", false],
      [play + "/more?checked=1", false],
      ["//example.org/play/test-night?checked=1", false],
      ["https://example.org/play/test-night?checked=1", false],
    ] as const) {
      // Somebody can begin five in a day, and this asks for more.
      await db.query(`DELETE FROM "RateLimit" WHERE key LIKE '%:age-check%:' || $1`, [id]);
      const start = await page.request.post("/api/accounts/age-check/start", { headers, data: { next } });
      await expect(start).toBeOK();
      const done = await page.request.post((await start.json()).url, {
        headers,
        form: { result: "failed" },
        maxRedirects: 0,
      });
      expect([done.status(), done.headers().location], next).toEqual(goes ? [303, next] : [200, undefined]);
    }
  } finally {
    await db.query('DELETE FROM "User" WHERE id=$1', [id]);
    await db.end();
  }
});

test("the waiting age check keeps keyboard focus across a poll and shows the result in place", async ({
  page,
  baseURL,
}) => {
  const db = await connect();
  const id = await session(page, db, true);
  try {
    const start = await page.request.post("/api/accounts/age-check/start", {
      headers: { origin: new URL(baseURL!).origin },
      data: { next: path },
    });
    await expect(start).toBeOK();
    const provider = (await start.json()).url;
    await openApp(page, path + "?checked=1");
    await waitForState(gate(page), "waiting");
    const back = page.getByRole("button", { name: "Go back" });
    await back.focus();
    const poll = await page.waitForResponse(response => response.url().includes(path + "/__data.json"));
    expect(poll.ok()).toBe(true);
    await poll.finished();
    await pageHasSettled(page, "[data-age-check]");
    await expect(back).toBeFocused();
    const finish = await page.request.post(provider, {
      headers: { origin: new URL(page.url()).origin },
      form: { result: "passed" },
    });
    await expect(finish).toBeOK();
    await waitForState(gate(page), "passed");
    await expect(back).toBeFocused();
  } finally {
    await db.query('DELETE FROM "User" WHERE id=$1', [id]);
    await db.end();
  }
});
