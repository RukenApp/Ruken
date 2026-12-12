// /health, both ways (spec slice 1, criterion 2): the deploy and the uptime check read it. Two copies of the same build
// run: one over the journeys' Postgres, one over a database that is down.
import { expect, test } from "@playwright/test";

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
