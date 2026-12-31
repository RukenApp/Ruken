import { afterAll, beforeAll, expect, it, spyOn } from "bun:test";
import { seed, STORE_PEOPLE } from "../../../scripts/seed-preview.ts";
import { inboxNew, inboxPage } from "../../../src/features/inbox/inbox.ts";
import { fakeRefunds } from "../../../src/features/membership/fake-refunds.ts";
import {
  finishRefund,
  finishRefunds,
  membershipOf,
  refundsOf,
  startRefund,
  type Refunds,
} from "../../../src/features/membership/membership.ts";
import { membershipRepository } from "../../../src/features/membership/repository.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { POST as cancel } from "../../../src/routes/api/membership/cancel/+server.ts";
import { POST as keep } from "../../../src/routes/api/membership/keep/+server.ts";
import { POST as refund } from "../../../src/routes/api/membership/refund/+server.ts";
import { POST as hourly } from "../../../src/routes/jobs/sweep-commands/+server.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

const START = "2026-12-18T00:00:00Z",
  DAY = 864e5;
const now = new Date(START),
  until = new Date(+now + 20 * DAY);
const root = {
  auth: { production: false, baseURL: "http://localhost", secret: "" },
  payments: { webhookSecret: "", apiKey: "", merchantId: "", environment: "" },
};
const paid = { state: "paid" as const, cents: 999, until: until.toISOString(), renews: true, back: 999 };
const refunded = { result: { state: "refunded" as const, cents: 999 } };
type Answer = Awaited<ReturnType<Refunds["refund"]>>;

let database: TestDatabase, db: TestDatabase["prisma"];
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as PrismaClient);
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

/** The service with the fake provider. `answers` are what the provider says before it is itself again. */
function setUp(...answers: ((key: string) => Promise<Answer>)[]) {
  const clock = new TestClock(START),
    rows = membershipRepository(db),
    fake = fakeRefunds(rows),
    keys: string[] = [];
  const port: Refunds = {
    ...fake,
    refund: (paymentId, key) => {
      keys.push(key);
      return answers.shift()?.(key) ?? fake.refund(paymentId, key);
    },
  };
  return { clock, rows, port, keys, service: membershipOf(root, rows, clock, undefined, port) };
}
const lost = () => Promise.reject(new Error("no answer"));

const charge = (userId: string, id = "charge-" + userId, periodStart = now, periodEnd = until) =>
  db.membershipCharge.create({
    data: {
      id,
      userId,
      provider: "fake",
      providerPaymentId: "pay:" + id,
      cents: 999,
      periodStart,
      periodEnd,
      paidAt: periodStart,
    },
  });
/** Someone who pays, with one payment for the days they are in: 20 of them, from `start`. */
async function member(userId: string, row: object = {}, start = now) {
  const end = new Date(+start + 20 * DAY);
  await db.user.create({ data: { id: userId, email: userId + "@test.ruken.invalid", name: "Dana" } });
  await db.premiumMembership.create({
    data: {
      userId,
      provider: "fake",
      providerSubscriptionId: "sub:" + userId,
      plan: "monthly",
      state: "active",
      currentPeriodEnd: end,
      ...row,
    },
  });
  await charge(userId, undefined, start, end);
}
/** A payment of theirs that went back at that moment. */
async function before(userId: string, at: Date) {
  const { id } = await charge(userId, "old-" + userId, new Date(+at - DAY), at);
  await db.membershipRefund.create({ data: { id: "refund-" + userId, chargeId: id, userId, cents: 999, at } });
}
/** Staff send one payment back. */
async function sendBack({ port, rows, clock }: ReturnType<typeof setUp>, userId: string, chargeId: string) {
  expect(
    await db.$transaction(tx =>
      startRefund(tx, {
        userId,
        chargeId,
        line: {
          at: now,
          actor: "system",
          action: "refund.done",
          room: "find",
          subjectKind: "account",
          subjectId: userId,
        },
      }),
    ),
  ).toBeNull();
  expect(await finishRefund(port, chargeId, rows, clock)).toBe("refunded");
  return (await kept(userId)).membership;
}
const kept = async (userId: string) => ({
  started: await db.membershipRefundIntent.findMany({ where: { charge: { userId } } }),
  refunds: await db.membershipRefund.findMany({ where: { userId } }),
  lines: await db.staffRecord.findMany({ where: { subjectId: userId } }),
  membership: await db.premiumMembership.findUniqueOrThrow({ where: { userId } }),
});

it("gives this month's payment back once, ends the membership and tells the member once", async () => {
  const { clock, service, keys } = setUp(),
    userId = "payer";
  await member(userId);
  expect(await service.mine(userId)).toEqual(paid);
  expect(await Promise.all([service.refund(userId), service.refund(userId)])).toEqual([refunded, refunded]);
  const after = await kept(userId);
  expect(after).toMatchObject({
    started: [],
    refunds: [{ chargeId: "charge-" + userId, cents: 999, at: now }],
    membership: { state: "ended", cancelAt: now },
    lines: [{ actor: "system", actorId: null, action: "refund.done", room: "find", at: now, detail: { cents: 999 } }],
  });
  // However often it was asked, the provider got one key, and the refund keeps it.
  expect(new Set(keys)).toEqual(new Set([after.refunds[0]!.id]));

  // A press whose answer was lost is sent again later, and finds it.
  clock.advance(DAY);
  expect(await service.refund(userId)).toEqual(refunded);
  expect(await service.mine(userId)).toEqual({ state: "none", before: true });
  expect(await kept(userId)).toEqual(after);
  await databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      const reader = { userId, ageBand: "adult" as const },
        options = { clock, opensAt: null };
      expect((await inboxPage(reader, options)).rows).toMatchObject([
        { kind: "refund", at: now.toISOString(), extra: { cents: 999 } },
      ]);
      expect(await inboxNew(reader, options)).toBe(1);
      return new Response();
    },
  });
});

it("lets a member have one back 12 months after the last, to the day", async () => {
  const { service, keys } = setUp(),
    year = new Date("2025-12-18T00:00:00Z");
  for (const [userId, at, back] of [
    ["on-the-day", year, 999],
    ["too-soon", new Date(+year + 1), 0],
  ] as const) {
    await member(userId);
    await before(userId, at);
    expect(await service.mine(userId)).toEqual({ ...paid, back });
  }
  const was = await kept("too-soon");
  expect(await service.refund("too-soon")).toEqual({ result: { ...paid, back: 0 } });
  expect([await kept("too-soon"), keys]).toEqual([was, []]);
  expect(await service.refund("on-the-day")).toEqual(refunded);
});

it("asks nobody for a member who cancelled, a free one, an older payment, or one with another refund on its way", async () => {
  const { service, keys } = setUp(),
    canceling = { state: "canceling", until: until.toISOString() };
  await member("cancelled", { state: "canceling", cancelAt: until });
  await member("free", { isBetaFree: true, provider: "beta" });
  await member("renewed", { currentPeriodEnd: new Date(+until + DAY) });
  await charge("renewed", "next-renewed", new Date(+now + DAY), new Date(+until + DAY));
  await member("busy");
  const { id: chargeId } = await charge("busy", "old-busy", new Date(+now - 30 * DAY), now);
  await db.membershipRefundIntent.create({ data: { chargeId, line: {}, askedAt: now } });
  for (const [userId, result] of [
    ["cancelled", canceling],
    ["free", { state: "free" }],
    ["renewed", { ...paid, until: new Date(+until + DAY).toISOString(), back: 0 }],
    ["busy", { ...paid, back: 0 }],
  ] as const) {
    const was = await kept(userId);
    expect(await service.refund(userId), userId).toEqual({ result } as never);
    expect(await kept(userId)).toEqual(was);
  }
  expect(keys).toEqual([]);
  await db.membershipRefundIntent.deleteMany({ where: { chargeId } });
});

it("leaves a free membership alone when staff send back a payment from before it", async () => {
  const { clock, rows, port } = setUp();
  await member("rejoined", { isBetaFree: true, provider: "beta" });
  await charge("rejoined", "old-rejoined", new Date(+now - 30 * DAY), now);
  const { membership } = await kept("rejoined");
  for (const chargeId of ["old-rejoined", "charge-rejoined"]) {
    expect(
      await db.$transaction(tx =>
        startRefund(tx, {
          userId: "rejoined",
          chargeId,
          line: { at: now, actor: "system", action: "refund.done", room: "find" },
        }),
      ),
    ).toBeNull();
    expect(await finishRefund(port, chargeId, rows, clock)).toBe("refunded");
  }
  expect((await kept("rejoined")).membership).toEqual(membership);
  // A payment goes back once, and only to the one who paid it.
  for (const [userId, no] of [
    ["rejoined", "already"],
    ["payer", "missing"],
  ] as const)
    expect(
      await db.$transaction(tx =>
        startRefund(tx, {
          userId,
          chargeId: "old-rejoined",
          line: { at: now, actor: "system", action: "refund.done", room: "find" },
        }),
      ),
    ).toBe(no);
});

it.each(["the next press", "the hourly run"])(
  "finishes a refund whose answer was lost, with the same key: %s",
  async who => {
    const { clock, rows, port, service, keys } = setUp(lost),
      userId = who.replaceAll(" ", "-");
    await member(userId);
    await expect(service.refund(userId)).rejects.toThrow("no answer");
    const { started, refunds, lines, membership } = await kept(userId);
    expect([started.length, refunds, lines, membership.state]).toEqual([1, [], [], "active"]);
    // They read that it started, and can still press: it is the same refund.
    expect(await service.mine(userId)).toEqual({ ...paid, started: true });
    if (who === "the next press") expect(await service.refund(userId)).toEqual(refunded);
    else await finishRefunds(port, rows, clock);
    expect(await kept(userId)).toMatchObject({
      started: [],
      refunds: [{ id: started[0]!.id }],
      lines: [{ action: "refund.done" }],
      membership: { state: "ended" },
    });
    expect(keys).toEqual([started[0]!.id, started[0]!.id]);
  },
);

it("the hourly job's own address finishes a refund that was started, also when it can't forget who was asked for shares", async () => {
  const { service } = setUp(lost),
    userId = "by-the-hour",
    report = spyOn(console, "error").mockImplementation(() => {});
  await member(userId);
  await expect(service.refund(userId)).rejects.toThrow("no answer");
  const {
    started: [started],
  } = await kept(userId);
  const request = new Request("http://localhost/jobs/sweep-commands", {
    method: "POST",
    headers: { authorization: "Bearer a-secret-for-the-jobs" },
  });
  const locals = { root: { ...root, jobs: { secret: "a-secret-for-the-jobs" }, files: new MemoryFileStore() } };
  await db.$executeRaw`ALTER TABLE "SharePart" RENAME TO "SharePartAway"`;
  try {
    const said = await databasePerRequest(
      () => db,
      () => {},
    )({ event: {} as never, resolve: async () => hourly({ request, locals } as never) });
    expect([said.status, report.mock.calls.map(([what]) => what as string)]).toEqual([
      200,
      ["shares:forget PrismaClientKnownRequestError"],
    ]);
  } finally {
    await db.$executeRaw`ALTER TABLE "SharePartAway" RENAME TO "SharePart"`;
    report.mockRestore();
  }
  expect(await kept(userId)).toMatchObject({
    started: [],
    refunds: [{ id: started!.id, chargeId: "charge-" + userId, cents: 999 }],
    lines: [{ action: "refund.done" }],
  });
});

it("one of two payments for the same days goes back and they stay a member, until the other does", async () => {
  const again = async (userId: string) => {
    await member(userId);
    await charge(userId, "again-" + userId, new Date(+now - 36e5), until);
  };
  const set = setUp(),
    { service } = set,
    stays = { result: { ...refunded.result, stays: true as const } };
  await again("twice");
  expect(await service.mine("twice")).toEqual({ ...paid, stays: true });
  // A press whose answer was lost is sent again, and finds it.
  for (let i = 0; i < 2; i++) expect(await service.refund("twice")).toEqual(stays);
  expect(await service.mine("twice")).toEqual({ ...paid, back: 0 });
  expect((await kept("twice")).refunds).toHaveLength(1);
  expect(await sendBack(set, "twice", "again-twice")).toMatchObject({ state: "ended" });

  await again("twice-by-staff");
  expect(await sendBack(set, "twice-by-staff", "charge-twice-by-staff")).toMatchObject({
    state: "active",
    currentPeriodEnd: until,
  });
  expect(await sendBack(set, "twice-by-staff", "again-twice-by-staff")).toMatchObject({ state: "ended" });
});

it.each([
  ["a renewal paid early", until],
  ["a payment that ran longer", new Date(+now - 36e5)],
] as const)("the days of %s go back with it, and the days still paid for stay", async (what, periodStart) => {
  const set = setUp(),
    later = new Date(+until + 30 * DAY);
  for (const state of ["active", "canceling"] as const) {
    const userId = [what.replaceAll(" ", "-"), state].join("-"),
      cancelAt = state === "canceling" ? later : null;
    await member(userId, { state, currentPeriodEnd: later, cancelAt });
    await charge(userId, "more-" + userId, periodStart, later);
    expect(await sendBack(set, userId, "more-" + userId)).toMatchObject({
      state,
      currentPeriodEnd: until,
      cancelAt: cancelAt && until,
    });
    expect(await set.service.mine(userId)).toMatchObject({
      state: state === "active" ? "paid" : state,
      until: until.toISOString(),
    });
  }
});

it.each(["active", "canceling"] as const)(
  "a later payment keeps a member whose payment for today goes back, until it goes back too: %s",
  async state => {
    const set = setUp(),
      userId = "paid-ahead-" + state,
      later = new Date(+until + 30 * DAY),
      cancelAt = state === "canceling" ? later : null;
    await member(userId, { state, currentPeriodEnd: later, cancelAt });
    await charge(userId, "next-" + userId, until, later);
    expect(await sendBack(set, userId, "charge-" + userId)).toMatchObject({ state, currentPeriodEnd: later, cancelAt });
    expect(await set.service.mine(userId)).toMatchObject({
      state: state === "active" ? "paid" : state,
      until: later.toISOString(),
    });
    expect(await sendBack(set, userId, "next-" + userId)).toMatchObject({ state: "ended", cancelAt: now });
  },
);

it("a refund gives nobody more days than they had", async () => {
  const set = setUp(),
    userId = "shorter",
    soon = new Date(+now + DAY);
  // A cancel after a failed payment can end sooner than the days that were paid for.
  await member(userId, { state: "canceling", currentPeriodEnd: soon, cancelAt: soon });
  await charge(userId, "more-" + userId, new Date(+now - 36e5), until);
  expect(await sendBack(set, userId, "more-" + userId)).toMatchObject({
    state: "canceling",
    currentPeriodEnd: soon,
    cancelAt: soon,
  });
});

it("finishes a refund that was started when it kept one line and not a list", async () => {
  const { clock, rows, port } = setUp(),
    userId = "one-line",
    chargeId = "charge-" + userId;
  await member(userId);
  const line = {
    at: now.toISOString(),
    actor: "system",
    action: "refund.done",
    room: "find",
    subjectKind: "account",
    subjectId: userId,
    detail: { cents: 999 },
  };
  const { id } = await db.membershipRefundIntent.create({ data: { chargeId, line, askedAt: now } });
  expect(await finishRefund(port, chargeId, rows, clock)).toBe("refunded");
  expect(await kept(userId)).toMatchObject({
    started: [],
    refunds: [{ id, chargeId, cents: 999 }],
    lines: [{ actor: "system", action: "refund.done", at: now, detail: { cents: 999 } }],
    membership: { state: "ended" },
  });
});

it("the hourly run tries every refund, says when one still has no answer, and forgets none while refunds are off", async () => {
  const { clock, rows, port, service } = setUp(lost, lost, lost);
  for (const id of ["first", "second"]) {
    await member(id);
    await expect(service.refund(id)).rejects.toThrow("no answer");
    clock.advance(1);
  }
  await finishRefunds(refundsOf({ auth: { ...root.auth, production: true } }, rows), rows, clock);
  expect([(await kept("first")).started.length, (await kept("second")).started.length]).toEqual([1, 1]);
  // The account can be deleted before its refund is finished. The money still goes back.
  await db.user.update({ where: { id: "second" }, data: { status: "deleted" } });
  await expect(finishRefunds(port, rows, clock)).rejects.toThrow("Refunds with no answer");
  expect([(await kept("first")).started.length, (await kept("second")).refunds.length]).toEqual([1, 1]);
  await finishRefunds(port, rows, clock);
  expect((await kept("first")).refunds).toHaveLength(1);
});

it("a no changes nothing, and the next try has a key of its own", async () => {
  const { service, keys } = setUp(async () => "refused"),
    userId = "refused";
  await member(userId);
  const was = await kept(userId);
  expect(await service.refund(userId)).toBe(409);
  expect([await kept(userId), await service.mine(userId)]).toEqual([was, paid]);
  expect(await service.refund(userId)).toEqual(refunded);
  expect(new Set(keys).size).toBe(2);
});

/** An answer that waits until the test gives it, and a promise that it was asked for. */
function waits() {
  const answer = Promise.withResolvers<Answer>(),
    asked = Promise.withResolvers<void>();
  return {
    ask: () => {
      asked.resolve();
      return answer.promise;
    },
    asked: asked.promise,
    give: answer.resolve,
  };
}

it("a first try whose no comes late leaves a newer refund alone and writes nothing", async () => {
  const late = waits(),
    { service, keys } = setUp(late.ask, async () => "refused", lost),
    userId = "late-no";
  await member(userId);
  const first = service.refund(userId);
  await late.asked;
  expect(await service.refund(userId)).toBe(409);
  await expect(service.refund(userId)).rejects.toThrow("no answer");
  const newer = await kept(userId);
  expect(newer.started).toMatchObject([{ id: keys[2]! }]);
  expect(keys[2]).not.toBe(keys[0]);
  late.give("refused");
  expect(await first).toBe(409);
  expect(await kept(userId)).toEqual(newer);
});

it.each(["already", "refused"] as const)(
  "money that went back is kept though the same key had a no first, and a newer try that hears %s adds nothing",
  async answer => {
    const late = waits(),
      newer = waits(),
      { service, keys } = setUp(late.ask, async () => "refused", newer.ask),
      userId = "late-" + answer;
    await member(userId);
    const first = service.refund(userId);
    await late.asked;
    expect(await service.refund(userId)).toBe(409);
    const last = service.refund(userId);
    await newer.asked;
    late.give("refunded");
    expect(await first).toEqual(refunded);
    const after = await kept(userId);
    expect(after).toMatchObject({
      started: [],
      refunds: [{ id: keys[0]!, chargeId: "charge-" + userId, cents: 999 }],
      lines: [{ action: "refund.done" }],
      membership: { state: "ended" },
    });
    newer.give(answer);
    expect(await last).toEqual(refunded);
    expect(await kept(userId)).toEqual(after);
  },
);

it("holds nothing locked while the provider is asked", async () => {
  const userId = "unlocked";
  const { service } = setUp(async key => {
    await db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE NOWAIT`;
      await tx.$queryRaw`SELECT id FROM "PremiumMembership" WHERE "userId" = ${userId} FOR UPDATE NOWAIT`;
      await tx.$queryRaw`SELECT id FROM "MembershipRefundIntent" WHERE id = ${key} FOR UPDATE NOWAIT`;
    });
    return "refunded";
  });
  await member(userId);
  expect(await service.refund(userId)).toEqual(refunded);
});

it("offers nothing in production, to an account that is leaving, or after ten presses in an hour", async () => {
  const rows = membershipRepository(db),
    off = membershipOf({ ...root, auth: { ...root.auth, production: true } }, rows, new TestClock(START)),
    { service, keys } = setUp();
  await member("live");
  expect(await off.mine("live")).toEqual({ ...paid, back: 0 });
  expect(await off.refund("live")).toEqual({ result: { ...paid, back: 0 } });
  await member("leaver");
  await db.user.update({ where: { id: "leaver" }, data: { status: "pending_deletion" } });
  expect(await service.refund("leaver")).toBe(404);
  for (let i = 0; i < 10; i++) await service.press("live", "keep");
  expect(await service.refund("live")).toEqual({ limited: expect.any(Number) });
  expect([(await kept("live")).started, (await kept("leaver")).started, keys]).toEqual([[], [], []]);
});

it.each([false, true])(
  "Cancel, Keep and Refund ask nobody outside at their own addresses (production %p)",
  async production => {
    // The addresses read the real time, so this payment is for the days around it.
    const userId = "at-the-address-" + production,
      start = new Date(),
      until = new Date(+start + 20 * DAY).toISOString();
    await member(userId, {}, start);
    const locals = { viewer: { userId }, root: { ...root, auth: { ...root.auth, production } } },
      still = { ...paid, until, back: production ? 0 : 999 };
    const sent = spyOn(globalThis, "fetch").mockImplementation((() => {
      throw new Error("no request may leave");
    }) as never);
    try {
      for (const [name, POST, said] of [
        ["cancel", cancel, { state: "canceling", until }],
        ["keep", keep, still],
        ["refund", refund, production ? still : refunded.result],
      ] as const) {
        const url = new URL("/api/membership/" + name, "https://test.ruken.invalid");
        const headers = {
          origin: url.origin,
          "content-type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        };
        const request = new Request(url, { method: "POST", headers, body: "{}" });
        const response = await databasePerRequest(
          () => db,
          () => {},
        )({ event: {} as never, resolve: async () => POST({ request, url, locals } as never) });
        expect([name, response.status, await response.json()]).toEqual([name, 200, said]);
      }
      expect(sent).not.toHaveBeenCalled();
    } finally {
      sent.mockRestore();
    }
    expect((await kept(userId)).refunds).toHaveLength(production ? 0 : 1);
  },
);

it("leaves every extra with the member who had their money back", async () => {
  const userId = STORE_PEOPLE[1]!.id,
    extras = await db.extraPurchase.findMany({ where: { userId }, orderBy: { id: "asc" } });
  expect(extras.length).toBeGreaterThan(0);
  expect(await membershipOf(root, membershipRepository(db)).refund(userId)).toEqual(refunded);
  expect(await db.extraPurchase.findMany({ where: { userId }, orderBy: { id: "asc" } })).toEqual(extras);
});
