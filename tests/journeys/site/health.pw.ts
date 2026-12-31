// /health, both ways (spec slice 1, criterion 2): the deploy and the uptime check read it. Two copies of the same build
// run: one over the journeys' Postgres, one over a database that is down, one over a database that never answers.
import { expect, test } from "@playwright/test";
import { WAIT_BUDGET_MS } from "../../../src/lib/machines/budget.ts";

// Leave room for the Worker to return the failure after its own database budget expires.
test.use({ actionTimeout: WAIT_BUDGET_MS * 2 });

test("/health says ok when the database answers", async ({ request }) => {
  const answer = await request.get("http://localhost:4173/health");
  expect(answer.status()).toBe(200);
  expect(await answer.json()).toEqual({ ok: true, db: "ok" });
});

test("/health says failed with 503 when the database is down", async ({ request }) => {
  const answer = await request.get("http://localhost:4174/health");
  expect(answer.status()).toBe(503);
  expect(await answer.json()).toEqual({ ok: false, db: "failed" });
});

test("the app still opens while the database is down", async ({ request }) => {
  const answer = await request.get("http://localhost:4174/");
  expect(answer.status()).toBe(200);
});

test("/health says failed with 503 within the budget when the database never answers", async ({ request }) => {
  const asked = Date.now();
  const answer = await request.get("http://localhost:4176/health");
  const took = Date.now() - asked;
  expect(answer.status()).toBe(503);
  expect(await answer.json()).toEqual({ ok: false, db: "failed" });
  // The budget, and a little for the Worker to send its answer; never the database's own silence.
  expect(took).toBeLessThan(WAIT_BUDGET_MS * 1.5);
});

test("/health?only=site says ok without the database, so asking it often costs nothing", async ({ request }) => {
  const answer = await request.get("http://localhost:4174/health?only=site");
  expect(answer.status()).toBe(200);
  expect(await answer.json()).toEqual({ ok: true });
});
