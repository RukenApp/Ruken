import { afterAll, beforeAll, expect, it } from "bun:test";
import { createHmac } from "node:crypto";
import { membershipOf, premiumAccess } from "../../../src/features/membership/membership.ts";
import { membershipRepository } from "../../../src/features/membership/repository.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

const clock = new TestClock("2026-12-18T00:00Z");
const root = {
  auth: { production: false, baseURL: "http://localhost", secret: "" },
  payments: { webhookSecret: "synthetic", apiKey: "", merchantId: "", environment: "" },
};
let database: TestDatabase;
beforeAll(async () => { database = await startTestDatabase(); });
afterAll(async () => { await database?.stop(); });

it("a concurrent checkout, its retry and another tab create a single beta membership and start", async () => {
  const db = database.prisma;
  const service = membershipOf(root, membershipRepository(db), clock);
  const userId = "joiner";
  await db.user.create({ data: { id: userId, email: "joiner@test.ruken.invalid", name: "Dana" } });
  const input = { method: "apple_pay", idempotencyKey: "same", next: "/play/test-orbit-hop" };
  const results = await Promise.all([service.checkout(userId, input), service.checkout(userId, input)]);
  expect(results[0]).toEqual({ ok: true, location: "/join/done?next=%2Fplay%2Ftest-orbit-hop" });
  expect(await service.checkout(userId, { ...input, next: "/feed" })).toEqual(results[0]);
  expect(await service.checkout(userId, { ...input, idempotencyKey: "second" })).toEqual(results[0]);
  expect(results[1]).toEqual(results[0]);
  expect(await db.checkoutIntent.findMany()).toMatchObject([{ state: "completed", returnTo: input.next, userId }]);
  expect(await db.membershipStart.count()).toBe(1);
  const row = await db.premiumMembership.findUniqueOrThrow({ where: { userId } });
  expect(row).toMatchObject({ state: "active", isBetaFree: true, plan: "monthly", provider: "fake" });
  expect(premiumAccess(row, +row.currentPeriodEnd + 86400000)).toBe(true);
});

it("production rejects fake checkout and records a signed delivery once", async () => {
  const db = database.prisma;
  const service = membershipOf({ ...root, auth: { ...root.auth, production: true } }, membershipRepository(db), clock);
  expect(await service.checkout("other", { idempotencyKey: "id", method: "google_pay" })).toEqual({ ok: false, reason: "unavailable" });
  const body = JSON.stringify({ deliveryId: "event" });
  const digest = createHmac("sha256", root.payments.webhookSecret).update("12." + body).digest("hex");
  const send = () => service.webhook(new Request("https://example.invalid", {
    method: "POST", body, headers: { "Coinflow-Signature": "t=12,v1=" + digest },
  }));
  expect(await Promise.all([send(), send()])).toEqual([true, true]);
  expect(await db.webhookInbox.findMany()).toMatchObject([{ deliveryId: "event", provider: "coinflow", payload: JSON.parse(body) }]);
});
