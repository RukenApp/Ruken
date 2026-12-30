import { addDays, addMonths, toMonth } from "../../src/features/money/calendar.ts";
import type { Takings } from "../../src/features/money/ports.ts";
import type { MoneyDay } from "../../src/features/money/store/incoming.ts";
import { inLedger, postEntry } from "../../src/features/money/store/ledger.ts";
import { chicagoDayOf } from "../../src/lib/clock.ts";
import { databasePerRequest, type PrismaClient } from "../../src/lib/server/db.ts";
import type { PlayBasis } from "../../src/lib/server/generated/prisma/client.ts";
import { empty } from "./empty.ts";

// What the money tests share: the rows the store and the membership write, and what the books say afterwards.

const DAY = 864e5,
  PRICE = 499;

/** Runs as one request of its own, as each run of a job is. */
export async function asRequest<T>(db: PrismaClient, work: () => Promise<T>): Promise<T> {
  let result!: T;
  const handle = databasePerRequest(
    () => db,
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

/** The database, but the nth row a transaction adds never gets there, as when the run stops right before it. `times` is how many in a row don't. */
export function stoppingAt(db: PrismaClient, nth: number, times = 1): PrismaClient {
  let added = 0;
  const over = <T extends object>(whole: T, get: (name: string, value: unknown) => unknown): T =>
    new Proxy({} as T, {
      get(_, name) {
        const value: unknown = Reflect.get(whole, name),
          own = typeof value === "function" ? value.bind(whole) : value;
        return typeof name === "string" ? get(name, own) : own;
      },
    });
  const stop = () => ++added >= nth && added < nth + times;
  const stops = (tx: object) =>
    over(tx, (name, table) => {
      if (name === "$executeRaw" && typeof table === "function")
        return (sql: TemplateStringsArray, ...args: unknown[]) =>
          /^\s*INSERT INTO\b/i.test(sql[0] ?? "") && stop()
            ? Promise.reject(new Error("stopped"))
            : table(sql, ...args);
      return typeof table !== "object" || !table
        ? table
        : over(table, (asks, ask) =>
            /^create/.test(asks) && typeof ask === "function"
              ? (...input: unknown[]) => (stop() ? Promise.reject(new Error("stopped")) : ask(...input))
              : ask,
          );
    });
  return over(db, (name, value) =>
    name !== "$transaction"
      ? value
      : (work: (tx: object) => Promise<unknown>, options?: { maxWait?: number; timeout?: number }) =>
          db.$transaction(tx => work(stops(tx)), options),
  );
}

export function booksIn(db: PrismaClient) {
  let made = 0;
  const email = (id: string) => id + "@test.ruken.invalid";
  return {
    clear: () =>
      empty(
        db,
        "StudioLine",
        "MoneyIn",
        "LedgerPeriod",
        "ExtraCheckout",
        "MembershipCharge",
        "MoneyLeaving",
        "MoneyHold",
        "PlayPass",
        "PlayDay",
        "PlayDayRun",
        "MonthCheck",
        "ShareAsk",
        "PayRun",
      ),
    async person(id = "person" + ++made) {
      await db.user.upsert({ where: { id }, create: { id, name: id, email: email(id) }, update: {} });
      return id;
    },
    /** A game with one extra, at $4.99. Both have the same id. Books that were cleared and begun again find the game of before, and its maker is this one. */
    async game(makerUserId: string) {
      const n = ++made,
        id = "game" + n,
        publicId = "books" + [...String(n).padStart(5, "0")].map(digit => "abcdefghij"[Number(digit)]).join("");
      await db.game.upsert({
        where: { id },
        create: { id, publicId, slug: id, makerUserId, name: "A game" },
        update: { makerUserId },
      });
      await db.gameExtra.createMany({
        data: {
          id,
          gameId: id,
          code: "hat",
          kind: "keep",
          name: "Hat",
          says: "A hat.",
          priceCents: PRICE,
          version: 1,
          position: 0,
          acceptedAt: new Date(0),
        },
        skipDuplicates: true,
      });
      return id;
    },
    /** Someone new buys a game's extra, or another of its extras. */
    async sale(gameId: string, makerUserId: string, at: string, id = "sale" + ++made, extraId = gameId) {
      const userId = await this.person(),
        when = new Date(at);
      const checkout = await db.extraCheckout.create({
        data: {
          userId,
          extraId,
          extraVersion: 1,
          priceCents: PRICE,
          provider: "fake",
          providerSessionId: "s-" + id,
          state: "paid",
          openedAt: when,
          paidAt: when,
        },
      });
      await db.extraPurchase.create({
        data: {
          id,
          userId,
          extraId,
          gameId,
          makerUserId,
          checkoutId: checkout.id,
          provider: "fake",
          providerPaymentId: "pay-" + id,
          priceCents: PRICE,
          boughtAt: when,
        },
      });
      return id;
    },
    /** A membership payment, for 30 days unless `until` says otherwise. */
    async charge(
      at: string,
      {
        id = "charge" + ++made,
        userId,
        until,
        cents = 999,
        paymentId = "pay-" + id,
      }: { id?: string; userId?: string; until?: string; cents?: number; paymentId?: string } = {},
    ) {
      const paidAt = new Date(at);
      await db.membershipCharge.create({
        data: {
          id,
          userId: await this.person(userId),
          provider: "fake",
          providerPaymentId: paymentId,
          cents,
          paidAt,
          periodStart: paidAt,
          periodEnd: until ? new Date(until) : new Date(+paidAt + 30 * DAY),
        },
      });
      return id;
    },
    async refund(chargeId: string, at: string) {
      const { userId, cents } = await db.membershipCharge.findUniqueOrThrow({ where: { id: chargeId } });
      await db.membershipRefund.create({
        data: { id: "refund-" + chargeId, chargeId, userId, cents, at: new Date(at) },
      });
    },
    /** A maker brings a member, whose first membership starts then. */
    async brought(userId: string, broughtByUserId: string, at: string) {
      const startedAt = new Date(at);
      await db.membershipStart.create({
        data: {
          checkoutIntentId: "intent-" + userId,
          userId,
          provider: "fake",
          providerSubscriptionId: userId,
          plan: "monthly",
          startedAt,
          broughtByUserId,
          arrivalPath: "/join",
          arrivedAt: startedAt,
        },
      });
    },
    /** Someone leaves a game open, and it says so every 30 seconds, or only at these seconds, each with whether they were looking. */
    async plays(
      userId: string,
      gameId: string,
      at: string,
      beats: number | [seconds: number, attentive: boolean][],
      basis: PlayBasis = "member",
    ) {
      const id = String(++made).padStart(22, "0"),
        pullId = "pull-" + gameId,
        startedAt = new Date(at);
      await db.gamePull.createMany({
        data: {
          id: pullId,
          gameId,
          commitSha: "a".repeat(40),
          fileCount: 1,
          totalBytes: 1,
          connectHosts: [],
          pulledAt: new Date(0),
        },
        skipDuplicates: true,
      });
      await db.playPass.create({
        data: { id, gameId, pullId, userId, madeAt: startedAt, expiresAt: new Date(+startedAt + DAY) },
      });
      await db.playSession.create({
        data: { id, gameId, pullId, passId: id, userId, basis, tokenHash: "a".repeat(64), startedAt },
      });
      const all =
        typeof beats === "number" ? Array.from({ length: beats / 30 }, (_, n) => [30 * n + 30, true] as const) : beats;
      await db.playBeat.createMany({
        data: all.map(([seconds, attentive]) => ({
          sessionId: id,
          receivedAt: new Date(+startedAt + seconds * 1000),
          attentive,
        })),
      });
    },
    /** What a finished day has for a member and a game, as adding it up writes it. */
    async played(userId: string, gameId: string, day: string, seconds: number) {
      await db.playDay.create({ data: { userId, gameId, day: new Date(day), seconds } });
    },
    /** Every day of these months is added up, from the first payment on, but for the ones in `but`. */
    async addedUp(months: string[], but: string[] = []) {
      const first = await db.membershipCharge.aggregate({ _min: { paidAt: true } }),
        from = chicagoDayOf(+first._min.paidAt!),
        days: string[] = [];
      for (const month of months)
        for (let day = `${month}-01`; day < `${addMonths(toMonth(month), 1)}-01`; day = addDays(day, 1))
          if (day >= from && !but.includes(day)) days.push(day);
      await db.playDayRun.createMany({ data: days.map(day => ({ day: new Date(day), rolledAt: new Date(0) })) });
    },
    /** An entry V1 could have left: one by another key, or with an invoice. */
    async stranger(period: string, more: { idempotencyKey: string; stripeInvoiceId?: string }) {
      await db.ledgerPeriod.createMany({ data: { period }, skipDuplicates: true });
      await db.journalEntry.create({
        data: {
          period,
          kind: "payment",
          linesHash: "v1",
          ...more,
          lines: {
            create: [
              { account: "stripe:balance", amount: 5n },
              { account: "platform:costs", amount: -5n },
            ],
          },
        },
      });
    },
    async close(...months: string[]) {
      for (const period of months)
        await db.ledgerPeriod.upsert({
          where: { period },
          create: { period, state: "closed" },
          update: { state: "closed" },
        });
    },
    /** A month that is final, with what each studio's share-out gave someone. One person can get more than one. */
    async final(period: string, ...got: [userId: string, cents: number][]) {
      await asRequest(db, () =>
        inLedger(async tx => {
          await tx.ledgerPeriod.createMany({ data: { period }, skipDuplicates: true });
          for (const [at, [userId, cents]] of got.entries())
            await postEntry(tx, {
              key: `release:${period}:studio${at}`,
              period: toMonth(period),
              kind: "release",
              lines: [
                [`studios:${period}`, BigInt(cents)],
                [`maker:${userId}:payable`, -BigInt(cents)],
              ],
            });
        }),
      );
      await this.close(period);
      await db.ledgerPeriod.update({ where: { period }, data: { state: "final", finalAt: new Date(0) } });
    },
    /** What each account holds, in cents, but for those at 0. Of one entry, or of all. */
    async accounts(key?: string) {
      const rows = await db.journalLine.groupBy({
        by: ["account"],
        where: key ? { entry: { idempotencyKey: key } } : {},
        _sum: { amount: true },
      });
      const cents = rows.map(row => [row.account, Number(row._sum.amount)] as const).filter(([, sum]) => sum);
      return Object.fromEntries(cents) as Record<string, number>;
    },
    /** Every entry's key, with the month it is in. */
    async entries() {
      const rows = await db.journalEntry.findMany({ select: { idempotencyKey: true, period: true } });
      return Object.fromEntries(rows.map(row => [row.idempotencyKey, row.period]));
    },
  };
}

/** One run of the daily job, with all the time it needs. */
export const moneyDay = (takings: Takings, now: Date): MoneyDay => ({
  takings,
  now,
  hasTime: () => true,
  answered: new Map(),
  refundFees: new Map(),
});

/** The fake's fee, 2.9% and 30 cents, unless a test says something else of a payment. */
export const takingsSaying = (
  costs: Record<string, Awaited<ReturnType<Takings["costs"]>>> = {},
  asked?: () => Promise<void>,
): Takings => ({
  name: "fake",
  costs: async ({ id, cents }) => {
    await asked?.();
    return costs[id] ?? { feeCents: Math.round((cents * 29) / 1000) + 30, taxCents: 0, refundFeeCents: 0 };
  },
  disputes: async () => [],
  answer: async () => "done",
  report: async () => [],
});
