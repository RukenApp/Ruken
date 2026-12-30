import { afterAll, beforeAll, expect, it } from "bun:test";
import { createHmac } from "node:crypto";
import { membershipOf, premiumAccess } from "../../../src/features/membership/membership.ts";
import {
  keepPaymentEvent,
  membershipRepository,
  takePaymentEvent,
} from "../../../src/features/membership/repository.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

const clock = new TestClock("2026-12-18T00:00Z");
const root = {
  auth: { production: false, baseURL: "http://localhost", secret: "" },
  payments: { webhookSecret: "synthetic", apiKey: "", merchantId: "", environment: "" },
};
let database: TestDatabase;
beforeAll(async () => {
  database = await startTestDatabase();
});
afterAll(async () => {
  await database?.stop();
});

const unavailable = { ok: false, reason: "unavailable" } as const;
const feed = { ok: true, location: "/join/done?next=%2Ffeed" } as const;

async function counts(userId: string) {
  const db = database.prisma;
  const where = { userId };
  return Promise.all([
    db.checkoutIntent.count({ where }),
    db.membershipStart.count({ where }),
    db.premiumMembership.count({ where }),
    db.billingCustomer.count({ where }),
  ]);
}

async function person(id: string) {
  await database.prisma.user.create({ data: { id, email: id + "@test.ruken.invalid", name: "Dana" } });
}

it.each([true, false])("beta joins are idempotent without a payment provider (production %p)", async production => {
  const db = database.prisma;
  const service = membershipOf({ ...root, auth: { ...root.auth, production } }, membershipRepository(db), clock);
  const userId = "joiner-" + production;
  await person(userId);
  const input = { idempotencyKey: "same", next: "/play/test-orbit-hop" };
  const results = await Promise.all([service.joinBeta(userId, input), service.joinBeta(userId, input)]);
  expect(results[0]).toEqual({ ok: true, location: "/join/done?next=%2Fplay%2Ftest-orbit-hop" });
  expect(results[1]).toEqual(results[0]);
  const where = { userId };
  const row = await db.premiumMembership.findUniqueOrThrow({ where });
  expect(await service.joinBeta(userId, { ...input, next: "/feed" })).toEqual(results[0]);
  expect(await service.joinBeta(userId, { idempotencyKey: "second" })).toEqual(feed);
  expect(await counts(userId)).toEqual([1, 1, 1, 0]);
  expect(await db.checkoutIntent.findFirst({ where })).toMatchObject({
    provider: "beta",
    providerSessionId: "beta:" + userId + ":same",
    state: "completed",
    returnTo: input.next,
  });
  expect(await db.membershipStart.findFirst({ where })).toMatchObject({ provider: "beta" });
  expect(await db.premiumMembership.findUnique({ where })).toEqual(row);
  expect(row).toMatchObject({
    state: "active",
    isBetaFree: true,
    plan: "monthly",
    provider: "beta",
    providerSubscriptionId: "beta:sub:" + userId + ":same",
    stripeSubscriptionId: null,
  });
  expect(premiumAccess(row, +row.currentPeriodEnd + 86400000)).toBe(true);

  const other = "generated-" + production;
  await person(other);
  for (const idempotencyKey of ["", "x".repeat(129), "bad key", null, 1])
    expect(await service.joinBeta(other, { idempotencyKey })).toBeNull();
  expect(await service.joinBeta(other, { next: "//other.invalid" })).toEqual(feed);
  expect(await counts(other)).toEqual([1, 1, 1, 0]);
  const intent = await db.checkoutIntent.findFirstOrThrow({ where: { userId: other } });
  expect(intent.providerSessionId).toMatch(new RegExp("^beta:" + other + ":[a-f0-9-]{36}$"));
  expect(intent.returnTo).toBe("/feed");
});

it("preserves active Stripe access and allows rejoining after a lapse or the end", async () => {
  const db = database.prisma;
  const service = membershipOf(root, membershipRepository(db), clock);
  const userId = "paid";
  await person(userId);
  const where = { userId };
  const paid = await db.premiumMembership.create({
    data: {
      userId,
      stripeSubscriptionId: "original",
      plan: "annual",
      state: "active",
      currentPeriodEnd: new Date("2027-01-01"),
    },
  });
  expect(await service.joinBeta(userId, {})).toEqual(feed);
  expect(await db.premiumMembership.findUnique({ where })).toEqual(paid);
  expect(await counts(userId)).toEqual([0, 0, 1, 0]);
  await db.premiumMembership.update({ where, data: { state: "past_due", pastDueSince: new Date("2026-12-01") } });
  expect(await service.joinBeta(userId, {})).toEqual(feed);
  expect(await db.premiumMembership.findUnique({ where })).toMatchObject({
    state: "active",
    pastDueSince: null,
    provider: "beta",
    stripeSubscriptionId: null,
  });
  expect(await counts(userId)).toEqual([1, 1, 1, 0]);
  await db.premiumMembership.update({ where, data: { state: "ended" } });
  expect(await service.joinBeta(userId, {})).toEqual(feed);
  expect(await counts(userId)).toEqual([2, 2, 1, 0]);
});

it("requires an existing active account", async () => {
  const db = database.prisma;
  const service = membershipOf(root, membershipRepository(db), clock);
  // Exercise a future status only in this disposable database.
  await db.$executeRaw`ALTER TYPE "UserStatus" ADD VALUE 'suspended'`;
  for (const status of ["pending_deletion", "deleted", "suspended", "missing"]) {
    if (status !== "missing") {
      await person(status);
      await db.$executeRaw`UPDATE "User" SET status = ${status}::"UserStatus" WHERE id = ${status}`;
    }
    expect(await service.joinBeta(status, {})).toEqual(unavailable);
    expect(await counts(status)).toEqual([0, 0, 0, 0]);
  }
});

it("production rejects fake checkout and records a signed delivery once", async () => {
  const db = database.prisma;
  const service = membershipOf({ ...root, auth: { ...root.auth, production: true } }, membershipRepository(db), clock);
  expect(await service.checkout("other", { idempotencyKey: "id", method: "google_pay" })).toEqual({
    ok: false,
    reason: "unavailable",
  });
  const body = JSON.stringify({ deliveryId: "event" });
  const digest = createHmac("sha256", root.payments.webhookSecret)
    .update("12." + body)
    .digest("hex");
  const send = () =>
    service.webhook(
      new Request("https://example.invalid", {
        method: "POST",
        body,
        headers: { "Coinflow-Signature": "t=12,v1=" + digest },
      }),
    );
  expect(await Promise.all([send(), send()])).toEqual([true, true]);
  expect(await db.webhookInbox.findMany()).toMatchObject([
    { deliveryId: "event", provider: "coinflow", payload: JSON.parse(body) },
  ]);
});

it("keeps a payment event once, and two takers of it take turns", async () => {
  const db = database.prisma,
    at = new Date(clock.epochMs()),
    deliveryId = "kept";
  const keep = (cents: number) => keepPaymentEvent({ provider: "fake", deliveryId, payload: { cents } }, at, db);
  await keep(299);
  await Promise.all([keep(1), keep(2)]);
  expect(await db.webhookInbox.findMany({ where: { deliveryId } })).toMatchObject([
    { provider: "fake", payload: { cents: 299 }, processedAt: null },
  ]);
  expect(await db.$transaction(tx => takePaymentEvent(tx, "nobody's"))).toBeUndefined();

  let second!: Promise<unknown>;
  await db.$transaction(
    async tx => {
      const event = await takePaymentEvent(tx, deliveryId);
      expect(event).toMatchObject({ done: false, error: null });
      second = db.$transaction(async other => {
        const { done, error } = (await takePaymentEvent(other, deliveryId))!;
        return { done, error };
      });
      void second.catch(() => {});
      for (const end = Date.now() + 5000; ; await Bun.sleep(10)) {
        const [row] = await db.$queryRaw<
          { n: number }[]
        >`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
        if (row!.n) break;
        if (Date.now() > end) throw new Error("The second taker didn't wait");
      }
      await event!.finish(at, "Already theirs");
    },
    { timeout: 10_000 },
  );
  expect(await second).toEqual({ done: true, error: "Already theirs" });
}, 15_000);
