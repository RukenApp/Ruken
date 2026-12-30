import { afterAll, beforeAll, beforeEach, expect, it } from "bun:test";
import { hasMoney } from "../../../src/features/accounts/repository.ts";
import { empty } from "../../support/empty.ts";
import { booksIn } from "../../support/books.ts";
import { startTestDatabase, type TestDatabase } from "./database.ts";

// What keeps a texted code from opening an account whose number may have a new owner: each kind of money, with nothing else beside it.

const at = new Date("2027-03-05T12:00:00Z"),
  period = "2027-03";
let database: TestDatabase, db: TestDatabase["prisma"], books: ReturnType<typeof booksIn>;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  books = booksIn(db);
}, 60_000);
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  await empty(db, "User", "LedgerPeriod", "PayRun");
  await db.ledgerPeriod.create({ data: { period } });
  for (const id of ["one", "other"]) await books.person(id);
});

async function payout(state: "ready" | "sending" | "sent" | "paid" | "returned") {
  const run = await db.payRun.create({
    data: {
      kind: "makers",
      period,
      state: "approved",
      askId: "ask",
      count: 1,
      totalCents: 4200n,
      listHash: "h",
      startsOn: at,
      createdById: "staff",
      createdAt: at,
    },
  });
  await db.payout.create({
    data: {
      runId: run.id,
      userId: "one",
      wayId: "gone",
      cents: 4200,
      sentCents: state === "ready" ? null : 4200,
      state,
      providerId: state === "ready" || state === "sending" ? null : "sent",
      createdAt: at,
    },
  });
}
async function split(studioUserId: string, shares: Record<string, number>) {
  const ask = await db.shareAsk.create({ data: { studioUserId, state: "agreed", askedAt: at, endedAt: at } });
  await db.splitVersion.create({
    data: {
      studioUserId,
      fromPeriod: period,
      askId: ask.id,
      at,
      shares: { create: Object.entries(shares).map(([userId, percent]) => ({ userId, percent })) },
    },
  });
}

it.each<[string, () => Promise<unknown>]>([
  [
    "a payment of theirs",
    () => db.billingCustomer.create({ data: { userId: "one", provider: "fake", providerCustomerId: "fake-one" } }),
  ],
  [
    "what they are owed in the books",
    () =>
      db.journalEntry.create({
        data: {
          idempotencyKey: "owed",
          period,
          kind: "release",
          linesHash: "h",
          lines: {
            create: [
              { account: "maker:one:payable", makerUserId: "one", amount: -4200n },
              { account: "platform:costs", amount: 4200n },
            ],
          },
        },
      }),
  ],
  [
    "a sale that isn't on a statement yet",
    async () =>
      db.moneyIn.create({
        data: {
          kind: "extra",
          sourceId: "sale",
          paymentId: "pay",
          gameId: await books.game("one"),
          makerUserId: "one",
          period,
          cents: 499,
          taxCents: 0,
          feeCents: 44,
          makersCents: 319,
          rukenCents: 136,
          rules: 1,
          at,
        },
      }),
  ],
  [
    "a line for a fan they brought",
    () => db.studioLine.create({ data: { makerUserId: "one", period, kind: "fan", refId: "in", cents: 250, at } }),
  ],
  [
    "money that is held",
    () =>
      db.moneyHold.create({
        data: {
          studioUserId: "other",
          period,
          cents: 900,
          says: "We are looking.",
          byId: "staff",
          at,
          parts: { create: { userId: "one", cents: 900 } },
        },
      }),
  ],
  ["a pay that is listed", () => payout("ready")],
  ["a pay that is on its way", () => payout("sending")],
  ["a pay the provider has", () => payout("sent")],
  ["a pay they got", () => payout("paid")],
  ["a pay that came back", () => payout("returned")],
  [
    "a bank they saved",
    () =>
      db.payoutWay.create({ data: { userId: "one", kind: "bank", token: "fake-bank", last4: "4417", addedAt: at } }),
  ],
  [
    "a wallet they saved",
    () =>
      db.payoutWay.create({
        data: { userId: "one", kind: "usdc", address: "wallet", network: "Base", last4: "beef", addedAt: at },
      }),
  ],
  ["a share in someone's studio, which nobody has paid yet", () => split("other", { one: 40, other: 60 })],
])(
  "counts %s",
  async (_, make) => {
    expect(await hasMoney(db, "one")).toBe(false);
    await make();
    expect(await hasMoney(db, "one")).toBe(true);
  },
  60_000,
);

it("counts nothing of someone else's, no split of their own studio, and no game that sold nothing", async () => {
  await books.game("one");
  await split("one", { other: 40, one: 60 });
  await db.payoutWay.create({
    data: { userId: "other", kind: "bank", token: "fake-bank", last4: "4417", addedAt: at },
  });
  expect(await Promise.all(["one", "other", "nobody"].map(id => hasMoney(db, id)))).toEqual([false, true, false]);
}, 60_000);

it("asks the database twice at most, as before there was any of this", async () => {
  let asked = 0;
  const counted = db.$extends({
    query: {
      $allOperations: ({ args, query }) => {
        asked++;
        return query(args);
      },
    },
  }) as unknown as typeof db;
  expect([await hasMoney(counted, "one"), asked]).toEqual([false, 2]);
}, 60_000);
