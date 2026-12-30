import { afterAll, beforeAll, describe, expect, it, spyOn } from "bun:test";
import pg from "pg";
import type { Viewer } from "../../../src/features/accounts/accounts.ts";
import { purgeDueAccounts, requestDeletion } from "../../../src/features/accounts/deletion.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import type { BuyAsk, PaidEvent, StorePayments } from "../../../src/features/store/ports.ts";
import { checksRepository, createChecks } from "../../../src/features/checks/checks.ts";
import { buy, settle } from "../../../src/features/store/buying.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { POST } from "../../../src/routes/api/extras/[extra=id]/buy/+server.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { played, pressBy } from "../../support/press.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Every way a purchase can go (store spec, section 3.4): one payment, one sale, whatever the provider answers and in which order.

const clock = new TestClock("2026-12-20T12:00:00Z"),
  at = new Date(clock.epochMs()),
  DAY_MS = 86_400_000;
let database: TestDatabase,
  db: TestDatabase["prisma"],
  sql: pg.Client,
  made = 0;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  sql = new pg.Client({ connectionString: database.url });
  await sql.connect();
  await db.user.create({ data: { id: "ruken-custodian", name: "Ruken", email: "custodian@test.ruken.invalid" } });
}, 60_000);
afterAll(async () => {
  await sql?.end();
  await database?.stop();
});

/** The database, with `work` done just before a press's second transaction: after it opened its checkout, before it starts it. */
function stoppedBefore(work: () => Promise<unknown>) {
  const client = database.prisma;
  let begun = 0;
  return new Proxy({} as typeof client, {
    get(_, name) {
      if (name === "$transaction")
        return async (run: Parameters<typeof client.$transaction>[0]) => {
          if (++begun === 2) await work();
          return client.$transaction(run);
        };
      const value: unknown = Reflect.get(client, name);
      return typeof value === "function" ? value.bind(client) : value;
    },
  });
}
/** Runs as one request of its own, as each tab's press is. */
async function request<T>(work: () => Promise<T>, between?: () => Promise<unknown>): Promise<T> {
  let result!: T;
  const handle = databasePerRequest(
    () => (between ? stoppedBefore(between) : database.prisma),
    () => {},
  );
  await handle({
    event: {} as never,
    resolve: async () => {
      result = await work();
      return new Response();
    },
  });
  return result;
}

async function person(more: Partial<Viewer> = {}): Promise<Viewer> {
  const userId = "person" + ++made;
  await db.user.create({
    data: {
      id: userId,
      name: userId,
      email: userId + "@test.ruken.invalid",
      phoneNumber: `+1312555${String(made).padStart(4, "0")}`,
    },
  });
  return {
    userId,
    sessionId: "test",
    name: userId,
    handle: null,
    ageBand: "adult",
    ageVerified: true,
    isMember: true,
    isStaff: false,
    ...more,
  };
}

/** A live game with one extra, at $2.99 and version 1. */
async function selling(makerUserId?: string) {
  makerUserId ??= (await person()).userId;
  const publicId = "store" + [...String(++made).padStart(5, "0")].map(digit => "abcdefghij"[Number(digit)]).join("");
  const { id: gameId } = await db.game.create({
    data: {
      publicId,
      slug: publicId,
      makerUserId,
      name: "A game",
      oneLine: "A game about a thing.",
      playsOn: "phone_and_computer",
      repoFullName: "acme/game",
      ageRating: "age_12",
    },
  });
  const pull = await db.gamePull.create({
    data: {
      id: crypto.randomUUID(),
      gameId,
      commitSha: "a".repeat(40),
      fileCount: 1,
      totalBytes: 10n,
      connectHosts: [],
      pulledAt: at,
    },
  });
  await db.game.update({ where: { id: gameId }, data: { state: "live", livePullId: pull.id } });
  const { id } = await db.gameExtra.create({
    data: {
      gameId,
      code: "red-hat",
      kind: "keep",
      name: "Red hat",
      says: "A hat.",
      priceCents: 299,
      version: 1,
      position: 0,
      acceptedAt: at,
    },
  });
  return { id, gameId, makerUserId };
}
const raise = (id: string) => db.gameExtra.update({ where: { id }, data: { version: 2, priceCents: 399 } });

type Answer = Awaited<ReturnType<StorePayments["pay"]>>;
/** A provider that remembers each key and counts what it took. `open` and `pay` run while it thinks. */
function bank(
  hooks: {
    open?: () => Promise<unknown>;
    pay?: (event: PaidEvent) => Promise<unknown>;
    answer?: (first: Answer) => Answer | Promise<Answer>;
  } = {},
) {
  const first = new Map<string, Answer>(),
    taken: { key: string; cents: number }[] = [],
    asked: string[] = [];
  const payments: StorePayments = {
    name: "fake",
    async open({ id, cents }) {
      await hooks.open?.();
      return { sessionId: `session:${id}:${cents}` };
    },
    async pay(sessionId, { token }, key) {
      asked.push(key);
      const cents = Number(sessionId.split(":")[2]),
        event = { deliveryId: "event:" + key, sessionId, paymentId: "payment:" + key, cents };
      await hooks.pay?.(event);
      if (!first.has(key)) {
        first.set(key, token === "no" ? { refused: "declined" } : { paid: event });
        if (token !== "no") taken.push({ key, cents });
      }
      return hooks.answer ? hooks.answer(first.get(key)!) : first.get(key)!;
    },
  };
  return { payments, taken, asked, hooks };
}
type Bank = ReturnType<typeof bank>;

const press = async (
  who: Viewer,
  extraId: string,
  { payments }: Pick<Bank, "payments">,
  ask: Partial<BuyAsk> = {},
  more: Partial<Parameters<typeof buy>[3]> = {},
  between?: () => Promise<unknown>,
) => {
  const answer = await request(
    () =>
      buy(
        who,
        extraId,
        { method: "card", token: "yes", version: 1, ...ask },
        { payments, paused: async () => false, clock, ...more },
      ),
    between,
  );
  return typeof answer === "object" && "result" in answer ? answer.result : answer;
};
const land = (event: PaidEvent) => request(() => settle(event, "fake", at));
const checkouts = (userId: string) =>
  db.extraCheckout.findMany({ where: { userId }, orderBy: [{ openedAt: "asc" }, { extraVersion: "asc" }] });
const sales = (userId: string) => db.extraPurchase.findMany({ where: { userId } });
const why = async (deliveryId: string) => (await db.webhookInbox.findUniqueOrThrow({ where: { deliveryId } })).error;
const lost = () => {
  throw new Error("The answer was lost");
};
/** A checkout whose payment was asked for and never answered, and the event that would say it was paid. */
async function asking(who: Viewer, extraId: string) {
  expect(await press(who, extraId, bank({ pay: lost }))).toMatchObject({ state: "unsure" });
  const [checkout] = await checkouts(who.userId);
  const event = (name = checkout!.id): PaidEvent => ({
    deliveryId: "event:" + name,
    sessionId: checkout!.providerSessionId!,
    paymentId: "payment:" + name,
    cents: 299,
  });
  return { id: checkout!.id, event };
}

/** Until this many wait for a lock. */
async function waits(count: number) {
  for (const end = Date.now() + 5000; ; await Bun.sleep(5)) {
    const {
      rows: [row],
    } = await sql.query<{ n: number }>(
      "SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'",
    );
    if (row!.n >= count) return;
    if (Date.now() > end) throw new Error(`${row!.n} wait, not ${count}`);
  }
}

it("sells an extra once, at its version's price, and names the game's maker", async () => {
  const buyer = await person(),
    extra = await selling(),
    { payments, taken } = bank();
  expect(await press(buyer, extra.id, { payments })).toEqual({ state: "yours" });
  expect(await press(buyer, extra.id, { payments })).toEqual({ state: "yours" });
  const [checkout, ...others] = await checkouts(buyer.userId);
  expect(others).toEqual([]);
  expect(checkout).toMatchObject({
    extraId: extra.id,
    extraVersion: 1,
    priceCents: 299,
    provider: "fake",
    state: "paid",
    attempt: 1,
    paidAt: at,
  });
  const key = checkout!.id + ":1";
  expect(taken).toEqual([{ key, cents: 299 }]);
  expect(await sales(buyer.userId)).toMatchObject([
    {
      extraId: extra.id,
      gameId: extra.gameId,
      makerUserId: extra.makerUserId,
      checkoutId: checkout!.id,
      providerPaymentId: "payment:" + key,
      priceCents: 299,
      boughtAt: at,
    },
  ]);
  expect(await db.webhookInbox.findUnique({ where: { deliveryId: "event:" + key } })).toMatchObject({
    provider: "fake",
    processedAt: at,
    error: null,
  });
});

it("writes nothing and asks nobody while buying is off or paused", async () => {
  const buyer = await person(),
    extra = await selling(),
    { payments, asked } = bank({ open: lost });
  const counts = async () => [
    await db.extraCheckout.count(),
    await db.extraPurchase.count(),
    await db.webhookInbox.count(),
    await db.rateLimit.count(),
  ];
  const before = await counts();
  expect(await press(buyer, extra.id, { payments: { ...payments, name: "off" } })).toBe(404);
  expect(await press(buyer, extra.id, { payments }, {}, { paused: async () => true })).toEqual({ state: "paused" });
  expect([await counts(), asked]).toEqual([before, []]);
});

it("starts no payment once buying goes off after the press, and takes one when it is back", async () => {
  const buyer = await person(),
    extra = await selling(),
    { payments, asked, taken } = bank();
  // It is still on when the press comes in, and off when the payment would start.
  expect(await press(buyer, extra.id, { payments }, {}, { paused: async tx => !!tx })).toEqual({ state: "paused" });
  expect([asked, (await checkouts(buyer.userId)).map(({ state }) => state)]).toEqual([[], ["open"]]);
  expect(await press(buyer, extra.id, { payments })).toEqual({ state: "yours" });
  expect([taken.length, (await sales(buyer.userId)).length]).toEqual([1, 1]);
});

it("keeps a payment nobody knows about while buying is off, and finishes that one when it is back", async () => {
  const buyer = await person(),
    extra = await selling(),
    { id } = await asking(buyer, extra.id),
    { payments, asked, taken } = bank();
  expect(await press(buyer, extra.id, { payments }, {}, { paused: async () => true })).toEqual({ state: "paused" });
  expect(await press(buyer, extra.id, { payments }, {}, { paused: async tx => !!tx })).toEqual({
    state: "unsure",
    version: 1,
    priceCents: 299,
  });
  expect([asked, await checkouts(buyer.userId)]).toMatchObject([[], [{ id, state: "paying", attempt: 1 }]]);
  expect(await press(buyer, extra.id, { payments })).toEqual({ state: "yours" });
  expect(taken).toEqual([{ key: id + ":1", cents: 299 }]);
});

it("tells someone whose payment has landed that it is theirs while buying is off", async () => {
  const buyer = await person(),
    extra = await selling(),
    { event } = await asking(buyer, extra.id),
    { payments, asked } = bank();
  await land(event());
  for (const paused of [async () => true, async (tx?: unknown) => !!tx])
    expect(await press(buyer, extra.id, { payments }, {}, { paused })).toEqual({ state: "yours" });
  expect([asked, (await sales(buyer.userId)).length]).toEqual([[], 1]);
});

it("takes nothing when the switch can't be read, before the checkout or as the payment would start", async () => {
  const buyer = await person(),
    extra = await selling(),
    { payments, asked, taken } = bank(),
    broken = async () => {
      throw new Error("The switch gave no answer");
    };
  await expect(press(buyer, extra.id, { payments }, {}, { paused: broken })).rejects.toThrow(
    "The switch gave no answer",
  );
  expect([asked, await checkouts(buyer.userId)]).toEqual([[], []]);
  expect(await press(buyer, extra.id, { payments }, {}, { paused: async tx => (tx ? broken() : false) })).toEqual({
    state: "unsure",
    version: 1,
    priceCents: 299,
  });
  expect([asked, await checkouts(buyer.userId)]).toMatchObject([[], [{ state: "open" }]]);
  expect(await press(buyer, extra.id, { payments })).toEqual({ state: "yours" });
  expect([taken.length, (await sales(buyer.userId)).length]).toEqual([1, 1]);
});

it("starts nothing for someone who may not buy, or for what isn't on sale", async () => {
  const extra = await selling(),
    maker = await person(),
    own = await selling(maker.userId),
    out = await selling(),
    soon = await selling(),
    held = bank();
  await db.gameExtra.update({ where: { id: out.id }, data: { offAt: at } });
  await db.game.update({ where: { id: soon.gameId }, data: { releasedAt: new Date(+at + DAY_MS) } });
  const guest = await person({ isMember: false }),
    leaving = await person();
  await db.user.update({ where: { id: leaving.userId }, data: { status: "pending_deletion" } });
  for (const [who, id, state] of [
    [guest, extra.id, "join"],
    [leaving, extra.id, "sign-in"],
    [maker, own.id, "gone"],
    [guest, out.id, "gone"],
    [guest, soon.id, "gone"],
    [guest, "missing", "gone"],
  ] as const) {
    expect(await press(who, id, held)).toEqual({ state });
    expect(await checkouts(who.userId)).toEqual([]);
  }
  await db.game.update({ where: { id: extra.gameId }, data: { ageRating: "age_18", contentMarks: ["gore"] } });
  expect(await press(await person({ ageVerified: false }), extra.id, held)).toEqual({ state: "age-check" });
  expect(held.asked).toEqual([]);
});

it("holds no lock while the provider is asked", async () => {
  const buyer = await person(),
    extra = await selling();
  let looked = 0;
  const free = async () => {
    for (const [table, column, value] of [
      ["User", "id", buyer.userId],
      ["User", "id", extra.makerUserId],
      ["Game", "id", extra.gameId],
      ["GameExtra", "id", extra.id],
      ["ExtraCheckout", "userId", buyer.userId],
    ])
      expect(
        (await sql.query(`SELECT id FROM "${table}" WHERE "${column}" = $1 FOR UPDATE NOWAIT`, [value])).rowCount,
      ).toBe(1);
    looked++;
  };
  expect(await press(buyer, extra.id, bank({ open: free, pay: free }))).toEqual({ state: "yours" });
  expect(looked).toBe(2);
});

it("takes one payment from two tabs at once", async () => {
  const buyer = await person(),
    extra = await selling();
  let arrived = 0,
    both!: () => void;
  const together = new Promise<void>(resolve => {
    both = resolve;
  });
  const shared = bank({
    pay: () => {
      if (++arrived === 2) both();
      return together;
    },
  });
  expect(await Promise.all([press(buyer, extra.id, shared), press(buyer, extra.id, shared)])).toEqual([
    { state: "yours" },
    { state: "yours" },
  ]);
  expect([
    shared.asked.length,
    shared.taken.length,
    (await checkouts(buyer.userId)).length,
    (await sales(buyer.userId)).length,
  ]).toEqual([2, 1, 1, 1]);
});

it("finishes a payment whose answer was lost at the price it was started for", async () => {
  const buyer = await person(),
    extra = await selling(),
    shared = bank({ answer: lost });
  const unsure = { state: "unsure", version: 1, priceCents: 299 };
  expect(await press(buyer, extra.id, shared)).toEqual(unsure);
  // The price goes up and the extra leaves the store. A card that shows the new price is told the old one, and nobody is asked.
  await raise(extra.id);
  await db.gameExtra.update({ where: { id: extra.id }, data: { offAt: at } });
  expect(await press(buyer, extra.id, shared, { version: 2 })).toEqual(unsure);
  expect(shared.asked).toHaveLength(1);
  shared.hooks.answer = undefined;
  expect(await press({ ...buyer, isMember: false }, extra.id, shared)).toEqual({ state: "yours" });
  expect(shared.taken).toEqual([{ key: shared.asked[0]!, cents: 299 }]);
  expect(await sales(buyer.userId)).toMatchObject([{ priceCents: 299 }]);
});

it("goes on after a stop between starting and paying, with the same key", async () => {
  const buyer = await person(),
    extra = await selling(),
    shared = bank({ pay: lost });
  expect(await press(buyer, extra.id, shared)).toMatchObject({ state: "unsure" });
  expect(await checkouts(buyer.userId)).toMatchObject([{ state: "paying", attempt: 1 }]);
  shared.hooks.pay = undefined;
  expect(await press(buyer, extra.id, shared)).toEqual({ state: "yours" });
  expect([shared.taken.length, new Set(shared.asked).size]).toEqual([1, 1]);
});

it("finishes a payment that had started when its game's store was turned off, and starts no other", async () => {
  const buyer = await person(),
    extra = await selling(),
    shared = bank({ pay: lost });
  expect(await press(buyer, extra.id, shared)).toMatchObject({ state: "unsure" });
  await db.gameStoreOff.create({ data: { gameId: extra.gameId, why: "Reports", byId: extra.makerUserId, at } });
  shared.hooks.pay = undefined;
  expect(await press(await person(), extra.id, shared)).toEqual({ state: "store-off" });
  expect(await press(buyer, extra.id, shared)).toEqual({ state: "yours" });
  expect([shared.taken.length, new Set(shared.asked).size, (await sales(buyer.userId)).length]).toEqual([1, 1, 1]);
});

it("is unsure when the provider says so, or says nothing in time", async () => {
  const buyer = await person(),
    extra = await selling(),
    unsure = { state: "unsure", version: 1, priceCents: 299 };
  expect(await press(buyer, extra.id, bank({ answer: () => ({ unsure: true }) }))).toEqual(unsure);
  const silent = bank({ pay: () => new Promise(() => {}) });
  expect(
    await press(
      buyer,
      extra.id,
      silent,
      {},
      { timers: { setTimeout: run => setTimeout(run, 0), clearTimeout: id => clearTimeout(id as Timer) } },
    ),
  ).toEqual(unsure);
  expect(await checkouts(buyer.userId)).toMatchObject([{ state: "paying", attempt: 1 }]);
});

it("sells nothing at the old price once a checker accepted a new one", async () => {
  const buyer = await person(),
    { userId } = await person(),
    { id: extraId, gameId } = await selling(),
    one = bank();
  await db.staffAssignment.create({ data: { userId, role: "curator" } });
  const { id } = await db.extraDraft.create({
    data: {
      gameId,
      extraId,
      code: "red-hat",
      kind: "keep",
      name: "Red hat",
      says: "A hat.",
      priceCents: 399,
      state: "waiting",
      version: 2,
      sentAt: at,
    },
  });
  const checks = createChecks({ play: {} as never, files: new MemoryFileStore() }, clock, checksRepository(clock, db));
  await played(db, { kind: "extra", id }, [userId], at);
  await checks.decideListing(pressBy(userId), id, { version: 2, decision: "accepted" });
  expect(await db.gameExtra.findUnique({ where: { id: extraId } })).toMatchObject({ version: 2, priceCents: 399 });
  expect(await press(buyer, extraId, one)).toEqual({ state: "changed", version: 2, priceCents: 399 });
  expect([one.asked, await sales(buyer.userId)]).toEqual([[], []]);
  expect(await press(buyer, extraId, one, { version: 2 })).toEqual({ state: "yours" });
  expect(await sales(buyer.userId)).toMatchObject([{ extraId, priceCents: 399 }]);
});

it("never pays a checkout that another tab closed for a new price", async () => {
  const buyer = await person(),
    extra = await selling(),
    other = bank();
  const first = bank({
    open: async () => {
      await raise(extra.id);
      expect(await press(buyer, extra.id, other, { version: 2, token: "no" })).toEqual({ state: "declined" });
    },
  });
  expect(await press(buyer, extra.id, first)).toEqual({ state: "changed", version: 2, priceCents: 399 });
  expect([first.asked, other.taken]).toEqual([[], []]);
  expect(await checkouts(buyer.userId)).toMatchObject([
    { extraVersion: 1, priceCents: 299, state: "closed" },
    { extraVersion: 2, priceCents: 399, state: "open", attempt: 2 },
  ]);
});

it("never pays a checkout that a purge deleted", async () => {
  const buyer = await person(),
    extra = await selling();
  const late = bank({
    open: async () => {
      await db.extraCheckout.deleteMany({ where: { userId: buyer.userId } });
      await db.user.update({ where: { id: buyer.userId }, data: { status: "deleted" } });
    },
  });
  expect(await press(buyer, extra.id, late)).toEqual({ state: "sign-in" });
  expect([late.asked, await checkouts(buyer.userId)]).toEqual([[], []]);
});

it("asks for no second payment when the first one's event lands on a closed checkout", async () => {
  const buyer = await person(),
    extra = await selling(),
    first = bank();
  expect(await press(buyer, extra.id, first, { token: "no" })).toEqual({ state: "declined" });
  const [closed] = await checkouts(buyer.userId);
  await raise(extra.id);
  const second = bank({
    open: () =>
      land({
        deliveryId: "late:" + closed!.id,
        sessionId: closed!.providerSessionId!,
        paymentId: "late:" + closed!.id,
        cents: 299,
      }),
  });
  expect(await press(buyer, extra.id, second, { version: 2 })).toEqual({ state: "yours" });
  expect(second.asked).toEqual([]);
  expect(await sales(buyer.userId)).toMatchObject([{ checkoutId: closed!.id, priceCents: 299 }]);
});

it("counts one decline that two tabs saw once, and then pays with a new key", async () => {
  const buyer = await person(),
    extra = await selling();
  let arrived = 0,
    both!: () => void;
  const together = new Promise<void>(resolve => {
    both = resolve;
  });
  const shared = bank({
    pay: () => {
      if (++arrived === 2) both();
      return together;
    },
  });
  const no = { token: "no" };
  expect(await Promise.all([press(buyer, extra.id, shared, no), press(buyer, extra.id, shared, no)])).toEqual([
    { state: "declined" },
    { state: "declined" },
  ]);
  const [checkout] = await checkouts(buyer.userId);
  expect(checkout).toMatchObject({ state: "open", attempt: 2 });
  expect(await press(buyer, extra.id, shared)).toEqual({ state: "yours" });
  expect(shared.taken).toEqual([{ key: checkout!.id + ":2", cents: 299 }]);
  expect(
    await press(await person(), extra.id, bank({ answer: () => ({ refused: "wallet_no" }) }), { method: "crypto" }),
  ).toEqual({ state: "wallet-no" });
});

it("keeps when Pay was last pressed for a purchase that was started before", async () => {
  const buyer = await person(),
    extra = await selling(),
    shared = bank(),
    later = new TestClock(at.toISOString());
  const pressed = async (state: string, ask: Partial<BuyAsk> = {}) => {
    later.advance(5 * 60_000);
    expect(await press(buyer, extra.id, shared, ask, { clock: later })).toMatchObject({ state });
    const [checkout, ...others] = await checkouts(buyer.userId);
    expect(others).toEqual([]);
    expect(checkout!.openedAt).toEqual(new Date(later.epochMs()));
    return [checkout!.state, checkout!.attempt];
  };
  expect(await pressed("declined", { token: "no" })).toEqual(["open", 2]);
  expect(await pressed("declined", { token: "no" })).toEqual(["open", 3]);
  shared.hooks.pay = lost;
  expect(await pressed("unsure")).toEqual(["paying", 3]);
  expect(await pressed("unsure")).toEqual(["paying", 3]);
});

it("believes a payment that landed over an older refusal", async () => {
  const buyer = await person(),
    extra = await selling();
  expect(await press(buyer, extra.id, bank({ pay: land, answer: () => ({ refused: "declined" }) }))).toEqual({
    state: "yours",
  });
  expect(await checkouts(buyer.userId)).toMatchObject([{ state: "paid", attempt: 1 }]);
});

it("handles one event once, and one payment told in two events", async () => {
  const buyer = await person(),
    extra = await selling(),
    { id, event } = await asking(buyer, extra.id);
  expect(await Promise.all([land(event()), land(event())])).toEqual([null, null]);
  expect(await land(event())).toBeNull();
  expect(await land({ ...event(), deliveryId: "again:" + id })).toBeNull();
  expect(await sales(buyer.userId)).toHaveLength(1);
});

it("keeps the reason of a second payment for one person and extra", async () => {
  const buyer = await person(),
    extra = await selling(),
    { id, event } = await asking(buyer, extra.id);
  const left = await Promise.all([land(event("one" + id)), land(event("two" + id))]);
  expect(left.toSorted()).toEqual(["Paid for what was already sold", null]);
  expect([await why("event:one" + id), await why("event:two" + id)]).toEqual(left);
  expect(await sales(buyer.userId)).toHaveLength(1);
  // The same answer again, and still one sale.
  expect(await land(event("two" + id))).toBe(left[1]!);
});

it("sells nothing for a wrong amount, and its retry takes nothing more", async () => {
  const buyer = await person(),
    extra = await selling();
  const wrong = bank({ answer: first => ("paid" in first ? { paid: { ...first.paid, cents: 298 } } : first) });
  for (let i = 0; i < 2; i++) expect(await press(buyer, extra.id, wrong)).toEqual({ state: "ask-help" });
  expect(wrong.taken).toHaveLength(1);
  expect([await sales(buyer.userId), await why("event:" + wrong.asked[0]!)]).toEqual([
    [],
    "The amount isn't the checkout's price",
  ]);
  expect(await checkouts(buyer.userId)).toMatchObject([{ state: "paying", attempt: 1 }]);
});

it("keeps an event whose session nobody knows", async () => {
  const before = await db.extraPurchase.count();
  expect(await land({ deliveryId: "stray", sessionId: "stray", paymentId: "stray", cents: 299 })).toBe(
    "No checkout has this session",
  );
  expect([await why("stray"), await db.extraPurchase.count()]).toEqual(["No checkout has this session", before]);
});

it("sells what was taken out of the store while it was being paid for, and starts nothing after that", async () => {
  const buyer = await person(),
    other = await person(),
    extra = await selling();
  const out = () => db.gameExtra.update({ where: { id: extra.id }, data: { offAt: at } });
  expect(await press(buyer, extra.id, bank({ pay: out }))).toEqual({ state: "yours" });
  await db.gameExtra.update({ where: { id: extra.id }, data: { offAt: null } });
  expect(await press(other, extra.id, bank({ pay: out }), { token: "no" })).toEqual({ state: "declined" });
  expect(await press(other, extra.id, bank())).toEqual({ state: "gone" });
});

const changes: [string, (extra: Awaited<ReturnType<typeof selling>>, time: TestClock) => unknown, object][] = [
  ["a pass ends", (_, time) => time.advance(DAY_MS), { state: "gone" }],
  [
    "the extra leaves the store",
    ({ id }) => db.gameExtra.update({ where: { id }, data: { offAt: at } }),
    { state: "gone" },
  ],
  [
    "the game is taken down",
    ({ gameId }) => db.game.update({ where: { id: gameId }, data: { state: "taken_down", livePullId: null } }),
    { state: "gone" },
  ],
  [
    "the store is switched off",
    ({ gameId }) => db.gameStoreOff.create({ data: { gameId, why: "test", byId: "ruken-custodian", at } }),
    { state: "store-off" },
  ],
  ["the price goes up", ({ id }) => raise(id), { state: "changed", version: 2, priceCents: 399 }],
];
describe.each(changes)("when %s before a payment starts", (_, change, state) => {
  it.each(["opened now", "reopened by another tab's refusal"])(
    "asks for nothing on a checkout that was %s",
    async how => {
      const buyer = await person(),
        extra = await selling(),
        time = new TestClock(at.toISOString()),
        held = bank();
      await db.gameExtra.update({
        where: { id: extra.id },
        data: { kind: "pass", lastDay: new Date("2026-12-20T00:00:00Z") },
      });
      if (how !== "opened now") await asking(buyer, extra.id);
      expect(
        await press(buyer, extra.id, held, {}, { clock: time }, async () => {
          if (how !== "opened now")
            expect(await press(buyer, extra.id, bank(), { token: "no" })).toEqual({ state: "declined" });
          await change(extra, time);
        }),
      ).toEqual(state as never);
      expect(held.asked).toEqual([]);
      expect(await checkouts(buyer.userId)).toMatchObject([{ state: "open", extraVersion: 1 }]);
    },
  );
});

it("finishes a started payment without a membership, and starts none once another tab's was refused", async () => {
  const buyer = await person(),
    extra = await selling(),
    held = bank();
  await asking(buyer, extra.id);
  const refused = async () => {
    expect(await press(buyer, extra.id, bank(), { token: "no" })).toEqual({ state: "declined" });
  };
  expect(await press({ ...buyer, isMember: false }, extra.id, held, {}, {}, refused)).toEqual({ state: "join" });
  expect(held.asked).toEqual([]);
  const other = await person();
  await asking(other, extra.id);
  expect(await press({ ...other, isMember: false }, extra.id, held)).toEqual({ state: "yours" });
});

it("sells one person two extras at once, each with its own payment", async () => {
  const buyer = await person(),
    one = await selling(),
    at99 = await db.gameExtra.create({
      data: {
        gameId: one.gameId,
        code: "blue-hat",
        kind: "keep",
        name: "Blue hat",
        says: "A hat.",
        priceCents: 99,
        version: 1,
        position: 1,
        acceptedAt: at,
      },
    });
  let arrived = 0,
    both!: () => void;
  const together = new Promise<void>(resolve => {
    both = resolve;
  });
  const shared = bank({
    pay: () => {
      if (++arrived === 2) both();
      return together;
    },
  });
  expect(await Promise.all([press(buyer, one.id, shared), press(buyer, at99.id, shared)])).toEqual([
    { state: "yours" },
    { state: "yours" },
  ]);
  expect(shared.taken.map(({ cents }) => cents).toSorted((a, b) => a - b)).toEqual([99, 299]);
  expect((await sales(buyer.userId)).map(({ extraId, priceCents }) => [extraId, priceCents]).toSorted()).toEqual(
    [
      [one.id, 299],
      [at99.id, 99],
    ].toSorted(),
  );
});

it.each(["pending_deletion", "deleted"] as const)("settles a payment that lands once its buyer is %s", async status => {
  const buyer = await person(),
    extra = await selling(),
    { event } = await asking(buyer, extra.id);
  await db.user.update({ where: { id: buyer.userId }, data: { status } });
  expect(await press(buyer, extra.id, bank())).toEqual({ state: "sign-in" });
  expect(await land(event())).toBeNull();
  expect(await sales(buyer.userId)).toHaveLength(1);
});

it.each([
  ["pending_deletion", ["open"]],
  ["deleted", []],
] as const)("leaves the right checkout when a payment is refused once its buyer is %s", async (status, left) => {
  const buyer = await person(),
    extra = await selling();
  const leave = () => db.user.update({ where: { id: buyer.userId }, data: { status } });
  expect(await press(buyer, extra.id, bank({ pay: leave }), { token: "no" })).toEqual({ state: "declined" });
  expect((await checkouts(buyer.userId)).map(({ state }) => state)).toEqual([...left]);
});

it("names the maker the game has when the payment settles, and keeps that name", async () => {
  const buyer = await person(),
    extra = await selling(),
    next = await person();
  const hand = (makerUserId: string) => db.game.update({ where: { id: extra.gameId }, data: { makerUserId } });
  expect(await press(buyer, extra.id, bank({ pay: () => hand(next.userId) }))).toEqual({ state: "yours" });
  await hand("ruken-custodian");
  expect(await sales(buyer.userId)).toMatchObject([{ makerUserId: next.userId }]);
});

it.each(["payment", "deletion"] as const)(
  "finishes both a payment and its maker's deletion, the %s first",
  async first => {
    const buyer = await person(),
      extra = await selling(),
      { id, event } = await asking(buyer, extra.id),
      leaving = new TestClock(at.toISOString());
    const { id: signalId } = await db.gameSignal.create({
      data: { gameId: extra.gameId, kind: "stat", code: "best-time", name: "Best time" },
    });
    await requestDeletion({ prisma: db, clock: leaving }, extra.makerUserId);
    leaving.advance(15 * DAY_MS);
    const work = [
      () => land(event()),
      () =>
        purgeDueAccounts({
          prisma: db,
          clock: leaving,
          files: new MemoryFileStore(),
          secret: "test-secret-that-is-long-enough",
          money: leavers(false, leaving, db),
        }),
    ];
    let both!: Promise<unknown[]>;
    await db.$transaction(
      async tx => {
        // Each needs this row once it holds its own locks, so the first is stopped with them held.
        if (first === "payment") await tx.$queryRaw`SELECT id FROM "ExtraCheckout" WHERE id = ${id} FOR SHARE`;
        else await tx.$queryRaw`SELECT id FROM "GameSignal" WHERE id = ${signalId} FOR UPDATE`;
        const one = work[first === "payment" ? 0 : 1]!();
        void one.catch(() => {});
        await waits(1);
        both = Promise.all([one, work[first === "payment" ? 1 : 0]!()]);
        void both.catch(() => {});
        await waits(2);
      },
      { timeout: 30_000 },
    );
    expect(await both).toEqual(first === "payment" ? [null, 1] : [1, null]);
    expect(await sales(buyer.userId)).toMatchObject([
      { makerUserId: first === "payment" ? extra.makerUserId : "ruken-custodian" },
    ]);
  },
  60_000,
);

it("lets two makers buy from each other at once", async () => {
  const one = await person(),
    two = await person(),
    ones = await selling(one.userId),
    twos = await selling(two.userId);
  const paying = [await asking(one, twos.id), await asking(two, ones.id)];
  let both!: Promise<unknown[]>;
  await db.$transaction(
    async tx => {
      await tx.$queryRaw`SELECT id FROM "ExtraCheckout" WHERE id IN (${paying[0]!.id}, ${paying[1]!.id}) FOR SHARE`;
      both = Promise.all(paying.map(({ event }) => land(event())));
      void both.catch(() => {});
      await waits(2);
    },
    { timeout: 30_000 },
  );
  expect(await both).toEqual([null, null]);
  expect([await sales(one.userId), await sales(two.userId)]).toMatchObject([
    [{ makerUserId: two.userId }],
    [{ makerUserId: one.userId }],
  ]);
}, 60_000);

it("takes ten presses a minute", async () => {
  const buyer = await person({ isMember: false }),
    extra = await selling(),
    { payments } = bank();
  for (let i = 0; i < 10; i++) expect(await press(buyer, extra.id, { payments })).toEqual({ state: "join" });
  expect(await press(buyer, extra.id, { payments })).toEqual({ limited: expect.any(Number) });
});

it("answers a real buy at its address, asks nobody outside, and says when to try again after too many", async () => {
  const buyer = await person(),
    extra = await selling(),
    url = new URL(`/api/extras/${extra.id}/buy`, "https://test.ruken.invalid");
  const send = () =>
    request(async () =>
      POST({
        url,
        params: { extra: extra.id },
        locals: { viewer: buyer, root: { auth: { production: false } } },
        request: new Request(url, {
          method: "POST",
          headers: { origin: url.origin, "content-type": "application/json" },
          body: JSON.stringify({ method: "card", token: "fake-card", version: 1 }),
        }),
      } as unknown as Parameters<typeof POST>[0]),
    );
  const sent = spyOn(globalThis, "fetch").mockImplementation((() => {
    throw new Error("no request may leave");
  }) as never);
  try {
    for (let i = 0; i < 10; i++) {
      const response = await send();
      expect([response.status, await response.json()]).toEqual([200, { state: "yours" }]);
    }
    expect(sent).not.toHaveBeenCalled();
  } finally {
    sent.mockRestore();
  }
  expect(await sales(buyer.userId)).toHaveLength(1);
  const limited = await send(),
    wait = Number(limited.headers.get("retry-after"));
  expect([limited.status, limited.headers.get("cache-control")]).toEqual([429, "private, no-store"]);
  expect(wait).toBeGreaterThan(0);
  expect(wait).toBeLessThanOrEqual(60);
});
