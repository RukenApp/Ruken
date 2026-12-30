import { afterAll, beforeAll, expect, it } from "bun:test";
import { PAST_DUE_GRACE_MS } from "../../../src/features/membership/access.ts";
import { membershipOf } from "../../../src/features/membership/membership.ts";
import { membershipRepository } from "../../../src/features/membership/repository.ts";
import type { Mine } from "../../../src/features/membership/mine.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

const START = "2026-12-18T00:00:00Z",
  DAY = 86400000;
const now = new Date(START),
  until = new Date(+now + 20 * DAY),
  end = until.toISOString();
const payments = { webhookSecret: "", apiKey: "", merchantId: "", environment: "" };
let database: TestDatabase;
beforeAll(async () => {
  database = await startTestDatabase();
});
afterAll(async () => {
  await database?.stop();
});

const read = (userId: string) => database.prisma.premiumMembership.findUniqueOrThrow({ where: { userId } });
const paid: Mine = { state: "paid", cents: 999, until: end, renews: true, back: 999 };
const canceling: Mine = { state: "canceling", until: end };
const gone: Mine = { state: "none", before: true };

function setUp(production = false) {
  const clock = new TestClock(START);
  const root = { auth: { production, baseURL: "http://localhost", secret: "" }, payments };
  return { clock, service: membershipOf(root, membershipRepository(database.prisma), clock) };
}

interface Row {
  state?: "active" | "canceling" | "past_due";
  currentPeriodEnd?: Date;
  pastDueSince?: Date | null;
}
/** Someone who pays, with one payment kept, unless `row` says otherwise. */
async function member(userId: string, row: Row = {}) {
  const db = database.prisma;
  await db.user.create({ data: { id: userId, email: userId + "@test.ruken.invalid", name: "Dana" } });
  await db.premiumMembership.create({
    data: {
      userId,
      provider: "fake",
      providerSubscriptionId: "sub:" + userId,
      plan: "monthly",
      state: "active",
      currentPeriodEnd: until,
      ...row,
    },
  });
  await db.membershipCharge.create({
    data: {
      userId,
      provider: "fake",
      providerPaymentId: "pay:" + userId,
      cents: 999,
      periodStart: now,
      periodEnd: until,
      paidAt: now,
    },
  });
}

it.each([false, true])("a free cancel ends now, once, and they can join again (production %p)", async production => {
  const { clock, service } = setUp(production);
  const userId = "free-" + production,
    db = database.prisma;
  await db.user.create({ data: { id: userId, email: userId + "@test.ruken.invalid", name: "Dana" } });
  expect(await service.mine(userId)).toEqual({ state: "none", before: false });
  // Someone who never joined has nothing to cancel or keep.
  for (const press of ["cancel", "keep"] as const)
    expect(await service.press(userId, press)).toEqual({ result: { state: "none", before: false } });
  await service.joinBeta(userId, { idempotencyKey: "first" });
  expect(await service.mine(userId)).toEqual({ state: "free" });
  // Keep has nothing to do for a member who hasn't cancelled.
  expect(await service.press(userId, "keep")).toEqual({ result: { state: "free" } });

  expect(await Promise.all([service.press(userId, "cancel"), service.press(userId, "cancel")])).toEqual([
    { result: gone },
    { result: gone },
  ]);
  const ended = await read(userId);
  expect(ended).toMatchObject({ state: "ended", cancelAt: now });
  clock.advance(DAY);
  for (const press of ["cancel", "keep"] as const) expect(await service.press(userId, press)).toEqual({ result: gone });
  expect(await read(userId)).toEqual(ended);

  // Two tabs join again: one start, one membership.
  await Promise.all(["second", "third"].map(idempotencyKey => service.joinBeta(userId, { idempotencyKey })));
  expect(await service.mine(userId)).toEqual({ state: "free" });
  expect(await read(userId)).toMatchObject({ id: ended.id, state: "active", isBetaFree: true, cancelAt: null });
  expect(await db.membershipStart.count({ where: { userId } })).toBe(2);
});

it("a paid cancel keeps every day they have, and Keep puts it back", async () => {
  const { clock, service } = setUp(),
    userId = "payer";
  await member(userId);
  const before = await read(userId);
  expect(await service.mine(userId)).toEqual(paid);
  expect(await Promise.all([service.press(userId, "cancel"), service.press(userId, "cancel")])).toEqual([
    { result: canceling },
    { result: canceling },
  ]);
  const cancelled = await read(userId);
  expect(cancelled).toMatchObject({ state: "canceling", currentPeriodEnd: until, cancelAt: until });
  clock.advance(DAY);
  expect(await service.press(userId, "cancel")).toEqual({ result: canceling });
  expect(await read(userId)).toEqual(cancelled);

  expect(await Promise.all([service.press(userId, "keep"), service.press(userId, "keep")])).toEqual([
    { result: paid },
    { result: paid },
  ]);
  const kept = await read(userId);
  expect(kept).toEqual({ ...before, updatedAt: kept.updatedAt });
  expect(await service.press(userId, "keep")).toEqual({ result: paid });
  expect(await read(userId)).toEqual(kept);
  // No payment is made, changed or given back by any of it.
  expect(await database.prisma.membershipCharge.findMany({ where: { userId } })).toMatchObject([
    { cents: 999, periodEnd: until },
  ]);
  expect(await database.prisma.membershipRefund.count()).toBe(0);
});

it("Keep works in the last millisecond and not after it", async () => {
  const { clock, service } = setUp();
  for (const id of ["in-time", "too-late"]) {
    await member(id);
    await service.press(id, "cancel");
  }
  clock.set(new Date(+until - 1).toISOString());
  expect(await service.press("in-time", "keep")).toEqual({ result: paid });
  clock.advance(1);
  const row = await read("too-late");
  for (const press of ["keep", "cancel"] as const)
    expect(await service.press("too-late", press)).toEqual({ result: gone });
  expect(await read("too-late")).toEqual(row);
});

it("Cancel and Keep at once leave one whole answer", async () => {
  const { service } = setUp(),
    userId = "both";
  await member(userId);
  await service.press(userId, "cancel");
  await Promise.all([service.press(userId, "keep"), service.press(userId, "cancel")]);
  const { state, cancelAt, currentPeriodEnd } = await read(userId);
  expect(currentPeriodEnd).toEqual(until);
  expect(cancelAt).toEqual(state === "canceling" ? until : null);
  expect(["active", "canceling"]).toContain(state);
});

it("a press waits for whoever holds the account, and then reads what they left", async () => {
  const { service } = setUp(),
    userId = "held",
    db = database.prisma;
  await member(userId);
  const { promise: free, resolve } = Promise.withResolvers<void>(),
    { promise: locked, resolve: has } = Promise.withResolvers<void>();
  const holder = db.$transaction(
    async tx => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR NO KEY UPDATE`;
      has();
      await free;
      await tx.premiumMembership.update({ where: { userId }, data: { state: "ended", cancelAt: now } });
    },
    { timeout: 20_000 },
  );
  await locked;
  const pressed = service.press(userId, "cancel");
  expect(await Promise.race([pressed.then(() => "answered"), Bun.sleep(300).then(() => "waiting")])).toBe("waiting");
  resolve();
  await holder;
  expect(await pressed).toEqual({ result: gone });
  expect(await read(userId)).toMatchObject({ state: "ended", cancelAt: now });
}, 30_000);

it("a cancel after a failed payment ends on the day they already had, and Keep remembers that it failed", async () => {
  const { clock, service } = setUp(),
    userId = "failing";
  await member(userId, { state: "past_due", pastDueSince: now });
  const pauses = new Date(+now + PAST_DUE_GRACE_MS);
  const failing: Mine = { state: "paid", cents: 999, until: pauses.toISOString(), renews: false, back: 999 };
  expect(await service.mine(userId)).toEqual(failing);
  expect(await service.press(userId, "cancel")).toEqual({
    result: { state: "canceling", until: pauses.toISOString() },
  });
  // Keep gives the same days back and forgets no failed payment, so it promises no next one.
  expect(await service.press(userId, "keep")).toEqual({ result: failing });
  expect(await read(userId)).toMatchObject({ state: "past_due", pastDueSince: now, cancelAt: null });
  expect(await service.press(userId, "cancel")).toEqual({
    result: { state: "canceling", until: pauses.toISOString() },
  });
  clock.set(new Date(+pauses - 1).toISOString());
  expect(await service.mine(userId)).toMatchObject({ state: "canceling" });
  clock.advance(1);
  expect(await service.mine(userId)).toEqual(gone);
});

it.each(["active", "canceling", "past_due"] as const)(
  "a %s membership past its last day joins again, once",
  async state => {
    const { service } = setUp(),
      userId = "lapsed-" + state;
    await member(userId, {
      state,
      currentPeriodEnd: now,
      pastDueSince: state === "past_due" ? new Date(+now - DAY) : null,
    });
    expect(await service.mine(userId)).toEqual(gone);
    const results = await Promise.all(
      ["one", "two"].map(idempotencyKey => service.joinBeta(userId, { idempotencyKey })),
    );
    expect(results).toEqual(Array(2).fill({ ok: true, location: "/join/done?next=%2Ffeed" }));
    expect(await read(userId)).toMatchObject({
      state: "active",
      isBetaFree: true,
      provider: "beta",
      cancelAt: null,
      pastDueSince: null,
    });
    expect(await database.prisma.membershipStart.count({ where: { userId } })).toBe(1);
    expect(await service.mine(userId)).toEqual({ state: "free" });
  },
);

it("an account that is leaving changes nothing, and neither does the eleventh press in an hour", async () => {
  const { service } = setUp();
  await member("leaving");
  await database.prisma.user.update({ where: { id: "leaving" }, data: { status: "pending_deletion" } });
  const row = await read("leaving");
  expect(await service.press("leaving", "cancel")).toBe(404);
  expect(await read("leaving")).toEqual(row);

  // A press that breaks on our side is not one of the ten.
  await member("eager");
  await database.prisma
    .$executeRaw`ALTER TABLE "PremiumMembership" ADD CONSTRAINT no_more CHECK (state <> 'canceling') NOT VALID`;
  try {
    await expect(service.press("eager", "cancel")).rejects.toThrow();
  } finally {
    await database.prisma.$executeRaw`ALTER TABLE "PremiumMembership" DROP CONSTRAINT no_more`;
  }
  for (let i = 0; i < 10; i++) expect(await service.press("eager", "keep")).toEqual({ result: paid });
  expect(await service.press("eager", "cancel")).toEqual({ limited: expect.any(Number) });
  expect(await service.mine("eager")).toEqual(paid);
});
