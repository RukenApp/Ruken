// The money's part of the preview seed (spec slice 10, section 9.4): four studios with two final months and a closed one, and
// someone for everything that can stand between a person and their pay. The people and the games are in seed-preview.ts, which
// runs this. Only made-up money is in here: every payment, bank and wallet is the fake one's.
//
// The payday of August has one payout nobody can find. September's was stopped half way: one was paid, one was refused and one came
// back, and whoever wasn't sent anything yet waits for a new list. Someone asked about a line, and nobody has answered. Ruken cashed
// out some of its own share once, and some of the rest is ready.
//
// It never goes stale. Its months are August to October 2026, and whatever has to stay ahead of today is in 2099. The books are
// made by the app's own code, one month after the other as it would have happened, so they add up or the seed fails.
//
// Plain Node runs this, so nothing it imports may need Svelte or a build: tests/scripts/seed.test.ts looks.
import { createHash } from "node:crypto";
import { Temporal } from "@js-temporal/polyfill";
import { takingsOf } from "../src/features/money/adapters.ts";
import { CASH_ASK, RUKEN, WAY_ASK } from "../src/features/money/cash-out.ts";
import {
  addDays,
  closesOn,
  finalFrom,
  paydayOf,
  startOf,
  toMonth,
  type Month,
} from "../src/features/money/calendar.ts";
import { FRESH_A_DAY } from "../src/features/money/shares.ts";
import { changePlace, keepBack } from "../src/features/money/store/cash-out.ts";
import { addFix, FIX_ASK, PAYDAY_ASK } from "../src/features/money/store/fixes.ts";
import { postPayments, postRefunds, type Counted, type MoneyDay } from "../src/features/money/store/incoming.ts";
import { inLedger, lockLedger, openMonth, postEntry, type LedgerTx } from "../src/features/money/store/ledger.ts";
import { closeMonths, type compareMonth } from "../src/features/money/store/months.ts";
import { answerShares, askForShares } from "../src/features/money/store/shares.ts";
import {
  approveCashOut,
  approvePayday,
  buildCashOut,
  buildPayday,
  movePayout,
  noteCall,
  setAside,
  settlePayout,
  stopPayday,
} from "../src/features/money/store/payday.ts";
import { askAboutLine } from "../src/features/money/store/questions.ts";
import { makeFinal } from "../src/features/money/store/statements.ts";
import { markWay } from "../src/features/money/store/ways.ts";
import { shareOut } from "../src/features/money/sums.ts";
import type { Clock } from "../src/lib/clock.ts";
import { databasePerRequest, type PrismaClient as AppClient } from "../src/lib/server/db.ts";
import type { Prisma, PrismaClient } from "../tests/support/generated/prisma/client.ts";

/** An address takes only an id of a real row's shape: 24 small letters and digits. */
export const moneyId = (name: string) => ("seedmoney" + name).padEnd(24, "x");

const LATE = new Date("2099-01-01T00:00:00Z");
/** Noon in Chicago on a day of 2026, before the clocks change in November. */
const on = (month: number, day: number) => new Date(Date.UTC(2026, month - 1, day, 17));
const AUGUST = toMonth("2026-08"),
  SEPTEMBER = toMonth("2026-09"),
  OCTOBER = toMonth("2026-10");

/**
 * Whose money it is. The first six can sign in, and each of them reads another Money page. The nine after them share Harbor's money, and for
 * each of them something else is in the way of being paid. The last three share the orchard's, and September's payday reached them. Two
 * names are as long as a page takes.
 */
export const MONEY_NAMES: readonly { code: string; name: string; adultOn?: string }[] = [
  { code: "lantern", name: "Test Lantern Workshop" },
  { code: "wilhelmina", name: "Test Wilhelmina Vandenberghe-Okonkwo-Lee" },
  { code: "kite", name: "Test Kite Loft" },
  { code: "harbor", name: "Test Harbor Collective" },
  { code: "acorn", name: "Test Acorn Street" },
  { code: "pebble", name: "Test Pebble" },
  { code: "ansel", name: "Test Ansel" },
  { code: "bartholomew", name: "Test Bartholomew Featherstonehaugh-Quinn" },
  { code: "cleo", name: "Test Cleo" },
  { code: "dorian", name: "Test Dorian" },
  { code: "esme", name: "Test Esme" },
  { code: "florian", name: "Test Florian" },
  { code: "greta", name: "Test Greta" },
  { code: "hugo", name: "Test Hugo", adultOn: "2099-01-01" },
  { code: "ines", name: "Test Ines" },
  { code: "juniper", name: "Test Juniper" },
  { code: "koa", name: "Test Koa" },
  { code: "linnea", name: "Test Linnea" },
];
export const MONEY_LOGINS = 6;
const handleOf = (code: string) => "test-money-" + code;

export const MONEY_GAME_LIST = [
  {
    code: "lantern",
    maker: "lantern",
    publicId: "testlanter",
    name: "Test Lantern Night",
    oneLine: "Light the way home.",
  },
  {
    code: "comet",
    maker: "lantern",
    publicId: "testcomett",
    name: "Test Comet Trail",
    oneLine: "Chase a comet's tail.",
  },
  {
    code: "kite",
    maker: "kite",
    publicId: "testkitees",
    name: "Test Kite Field",
    oneLine: "Keep six kites in the air.",
  },
  {
    code: "harbor",
    maker: "harbor",
    publicId: "testharbor",
    name: "Test Harbor Lights",
    oneLine: "Bring every boat in.",
  },
  {
    code: "acorn",
    maker: "acorn",
    publicId: "testacorns",
    name: "Test Acorn Run",
    oneLine: "Hide more than you find.",
  },
  {
    code: "pebble",
    maker: "pebble",
    publicId: "testpebble",
    name: "Test Pebble Pond",
    oneLine: "Skip a stone to the far side.",
  },
  {
    code: "orchard",
    maker: "juniper",
    publicId: "testorchar",
    name: "Test Orchard Swing",
    oneLine: "Swing from tree to tree.",
  },
] as const;
export const moneyGame = (code: string) => "seed-money-" + code;

const extra = (game: string, code: string, name: string, says: string, priceCents: number) => ({
  id: moneyId("e" + code.replaceAll("-", "")),
  gameId: moneyGame(game),
  code,
  name,
  says,
  priceCents,
  maker: MONEY_GAME_LIST.find(one => one.code === game)!.maker,
});
const OIL = extra("lantern", "lantern-oil", "Lantern oil", "Three more nights to walk through.", 999);
const TRAIL = extra("comet", "comet-trail", "Comet trail", "A long blue tail for your comet.", 1999);
const TAILS = extra("kite", "kite-tails", "Kite tails", "Twelve tails to tie on.", 1999);
const LIGHTS = extra(
  "harbor",
  "harbor-lights",
  "Harbor lights",
  "Twenty more boats, each with a lamp of its own.",
  1999,
);
const HATS = extra("acorn", "acorn-hats", "Acorn hats", "A hat for every acorn.", 499);
const ROPE = extra("orchard", "orchard-rope", "Orchard rope", "A longer rope for the tallest tree.", 1999);
export const MONEY_EXTRAS = [OIL, TRAIL, TAILS, LIGHTS, HATS, ROPE];

/** Who bought what in each month, by the player's number. Someone buys an extra once. */
const SALES: readonly (readonly [month: number, day: number, extra: typeof OIL, buyers: readonly number[]])[] = [
  [8, 6, OIL, [1, 2, 3]],
  [8, 9, TRAIL, [4, 5, 6]],
  [8, 11, TAILS, [1, 2, 3]],
  [8, 14, LIGHTS, [1, 2, 3, 4, 5]],
  [8, 22, HATS, [7, 8]],
  [8, 24, ROPE, [7, 8, 9]],
  [9, 5, OIL, [4, 5, 6]],
  [9, 8, TRAIL, [7, 8, 9]],
  [9, 12, TAILS, [4, 5]],
  [9, 21, LIGHTS, [6, 7, 8, 9]],
  [9, 23, ROPE, [10, 11, 12]],
  [10, 4, OIL, [7, 8, 9]],
  [10, 6, TAILS, [6]],
  [10, 9, TRAIL, [10, 11, 12]],
  [10, 15, LIGHTS, [10, 11, 12]],
];

/** The day of the month each member pays on. Lantern brought the first two, and the second got their only payment back. */
const PAYS_ON = [
    [1, 3],
    [2, 20],
    [3, 4],
    [4, 5],
    [5, 6],
    [6, 7],
  ] as const,
  FANS: readonly number[] = [1, 2],
  LEFT = 2,
  LEFT_AT = on(9, 12);
/** What each member plays on three days of each month, in seconds. Nobody plays the games of Acorn, Pebble and Juniper. */
const PLAYS = [
  [1, "lantern", 3600],
  [1, "kite", 1800],
  [2, "comet", 3600],
  [3, "comet", 5400],
  [3, "harbor", 1800],
  [4, "harbor", 7200],
  [5, "kite", 2700],
  [5, "lantern", 900],
  [6, "harbor", 3600],
  [6, "comet", 1800],
] as const;
const PLAYED_ON = [22, 25, 28];

/** How Harbor's money is shared. Harbor's own part comes first, and the first five others were asked a day before the rest. */
const HARBOR = [
  ["harbor", 20],
  ["ansel", 10],
  ["bartholomew", 10],
  ["cleo", 10],
  ["dorian", 10],
  ["esme", 10],
  ["florian", 10],
  ["greta", 8],
  ["hugo", 8],
  ["ines", 4],
] as const;
/** How the orchard's is shared. August alone leaves each of them under the least that is paid, and September takes all three over it. */
const ORCHARD = [
  ["juniper", 34],
  ["koa", 33],
  ["linnea", 33],
] as const;

interface SeededWay {
  code: string;
  kind: "bank" | "usdc";
  token?: string;
  country?: string;
  address?: string;
  network?: string;
  last4: string;
  addedAt?: Date;
  refusedAt?: Date;
  confirmAskedAt?: Date;
  confirmedAt?: Date;
}
const bank = (token: string, last4: string) => ({
  kind: "bank" as const,
  token: "fake-bank:" + token,
  last4,
  country: "US",
});
const wallet = (address: string) => ({ kind: "usdc" as const, address, network: "Base", last4: address.slice(-4) });
/**
 * How each of them is paid. Each stops at another step, in the order `payState` asks: Harbor has no way, and
 * Pebble was never owed anything. Kite's bank is the one whose payout nobody can find, so it stays on its way.
 */
const WAYS: readonly SeededWay[] = [
  { code: "lantern", ...bank("lantern", "6789") },
  {
    code: "wilhelmina",
    ...wallet("0x5eed00000000000000000000000000000000a1b2"),
    confirmAskedAt: on(9, 20),
    confirmedAt: on(9, 21),
  },
  { code: "kite", ...bank("seen", "4321"), addedAt: on(9, 1) },
  { code: "acorn", ...bank("acorn", "1177") },
  { code: "ansel", ...bank("ansel", "2020"), refusedAt: on(9, 25) },
  { code: "bartholomew", ...wallet("0x5eed00000000000000000000000000000000c3d4"), confirmAskedAt: on(10, 2) },
  { code: "cleo", ...bank("cleo", "3131") },
  { code: "dorian", ...bank("dorian", "4242") },
  { code: "esme", ...bank("esme", "5353") },
  // Always saved after the next 10th.
  { code: "florian", ...bank("florian", "6464"), addedAt: LATE },
  { code: "greta", ...bank("greta", "7575") },
  { code: "hugo", ...bank("hugo", "8686") },
  { code: "ines", ...bank("ines", "9797") },
  // The end of a fake bank says what becomes of a payout to it.
  { code: "juniper", ...bank("juniper", "1212") },
  { code: "koa", ...bank("koa:refused", "2323") },
  { code: "linnea", ...bank("linnea:back-early", "3434") },
];

/** What the ID check and the tax form said, of those who haven't passed both. */
const CHECKS: Partial<Record<string, { check?: "waiting" | "failed"; tax?: "fix" }>> = {
  cleo: { check: "waiting" },
  dorian: { check: "failed" },
  esme: { tax: "fix" },
};

const MONEY = "seed-staff-money",
  OWNER = "seed-staff-owner";
const chargeId = (month: number, player: number) => moneyId(`paid${month}n${player}`);
/** The one payment someone's card company was asked about. It has an answer to give until 2099. */
export const MONEY_DISPUTE = {
  id: "fake:dispute:seed-money",
  cents: TAILS.priceCents,
  feeCents: 1500,
  reason: "fraudulent",
  openedAt: on(10, 20),
  respondBy: LATE,
};
const DISPUTED = saleOf(TAILS, 6).payment;

function saleOf({ code }: typeof OIL, player: number) {
  const name = code.replaceAll("-", "") + player,
    checkout = moneyId("b" + name);
  return { id: moneyId("o" + name), checkout, payment: `fake:payment:${checkout}:1` };
}

/** The app's own code, run on one transaction of the seed's: what it would do in one of its own is part of that one too. */
async function asTheApp(tx: LedgerTx, work: () => Promise<void>) {
  const client = new Proxy({} as AppClient, {
    get(_, name) {
      if (name === "$transaction") return (inner: (tx: LedgerTx) => Promise<unknown>) => inner(tx);
      const value: unknown = Reflect.get(tx, name);
      return typeof value === "function" ? value.bind(tx) : value;
    },
  });
  await databasePerRequest(
    () => client,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      await work();
      return new Response();
    },
  });
}

const clockAt = (at: Date): Clock => ({
  now: () => Temporal.Instant.from(at.toISOString()),
  epochMs: () => at.getTime(),
});
/** Nine in the morning of a day in Chicago. */
const morningOf = (day: string) => new Date(startOf(day).getTime() + 9 * 3_600_000);

/** One run of the daily job's steps. The fake's fees, but only for what is in here: the store's own payments are for the preview's job. */
function runOn(now: Date): MoneyDay {
  const fake = takingsOf({ auth: { production: false } } as Parameters<typeof takingsOf>[0]);
  const takings = {
    ...fake,
    costs: async (paid: { id: string; cents: number }) =>
      paid.id.includes("seedmoney") ? fake.costs(paid) : { wait: true as const },
  };
  return { takings, now, hasTime: () => true, answered: new Map(), refundFees: new Map() };
}

/** Stops the seed, and keeps none of it, when a step did anything but what it should. */
function did(what: string, { posted, odd, failed, left }: Counted, expected: number) {
  if (posted !== expected || odd.length || failed || left)
    throw new Error(`The money seed's ${what}: ${JSON.stringify({ posted, expected, odd, failed, left })}`);
}

/** What was bought, paid and played in one month. Its rows are there before anything of it is posted. */
async function addMonth(tx: LedgerTx, month: 8 | 9 | 10, players: readonly { id: string }[]) {
  const idOf = (player: number) => players[player - 1]!.id;
  const sales = SALES.filter(([of]) => of === month).flatMap(([, day, extra, buyers]) =>
    buyers.map(player => ({ player, extra, at: on(month, day), ...saleOf(extra, player) })),
  );
  await tx.extraCheckout.createMany({
    data: sales.map(({ player, extra, at, checkout }) => ({
      id: checkout,
      userId: idOf(player),
      extraId: extra.id,
      extraVersion: 1,
      priceCents: extra.priceCents,
      provider: "fake",
      providerSessionId: `fake:${checkout}:${extra.priceCents}`,
      state: "paid" as const,
      openedAt: at,
      paidAt: at,
    })),
  });
  await tx.extraPurchase.createMany({
    data: sales.map(({ id, player, extra, at, checkout, payment }) => ({
      id,
      userId: idOf(player),
      extraId: extra.id,
      gameId: extra.gameId,
      makerUserId: moneyId(extra.maker),
      checkoutId: checkout,
      provider: "fake",
      providerPaymentId: payment,
      priceCents: extra.priceCents,
      boughtAt: at,
    })),
  });

  const paid = PAYS_ON.filter(([player]) => month === 8 || player !== LEFT);
  await tx.membershipCharge.createMany({
    data: paid.map(([player, day]) => ({
      id: chargeId(month, player),
      userId: idOf(player),
      provider: "fake",
      providerPaymentId: "fake:payment:" + chargeId(month, player),
      cents: 999,
      periodStart: on(month, day),
      periodEnd: on(month + 1, day),
      paidAt: on(month, day),
    })),
  });

  const day = (n: number) => new Date(Date.UTC(2026, month - 1, n));
  await tx.playDay.createMany({
    data: PLAYS.filter(([player]) => paid.some(([one]) => one === player)).flatMap(([player, game, seconds]) =>
      PLAYED_ON.map(n => ({ day: day(n), userId: idOf(player), gameId: moneyGame(game), seconds })),
    ),
  });
  // Play is added up from the day of the first payment on.
  const from = month === 8 ? PAYS_ON[0][1] : 1,
    last = new Date(Date.UTC(2026, month, 0)).getUTCDate();
  await tx.playDayRun.createMany({
    data: Array.from({ length: last - from + 1 }, (_, i) => ({
      day: day(from + i),
      rolledAt: new Date(day(from + i + 1).getTime() + 9 * 3_600_000),
    })),
  });
  return sales.length + paid.length;
}

/** What the provider holds, as the books say it. */
async function heldNow(tx: LedgerTx) {
  const { _sum } = await tx.journalLine.aggregate({ where: { account: "coinflow:held" }, _sum: { amount: true } });
  return _sum.amount ?? 0n;
}

const close = async (month: Month) =>
  did(`closing of ${month}`, await closeMonths(runOn(morningOf(closesOn(month)))), 1);

const BY_MONEY = { id: MONEY, job: "money" } as const,
  BY_OWNER = { id: OWNER, job: "owner" } as const;
type OnStaff = typeof BY_MONEY | typeof BY_OWNER;
/**
 * An ask of the Money person's that the Owner agreed to, or the other way round, with the two lines the staff's rooms keep of it. `done` is the
 * action of the second line, and `asked` what the first one keeps.
 */
async function agreedTo(
  tx: LedgerTx,
  ask: {
    id: string;
    kind: string;
    why: string;
    payload: Prisma.InputJsonObject;
    about?: { kind: string; id: string };
    at: Date;
  },
  done: string,
  detail?: Prisma.InputJsonObject,
  asked?: Prisma.InputJsonObject,
  [first, second]: readonly [OnStaff, OnStaff] = [BY_MONEY, BY_OWNER],
) {
  const { id, kind, why, payload, about, at } = ask,
    subject = about && { subjectKind: about.kind, subjectId: about.id };
  await tx.staffAsk.create({
    data: {
      id,
      kind,
      ...subject,
      why,
      payload,
      askedById: first.id,
      askedAt: at,
      answer: "yes",
      answeredById: second.id,
      answeredAt: at,
    },
  });
  const line = { actor: "person" as const, room: "money", ...subject };
  await tx.staffRecord.createMany({
    data: [
      {
        ...line,
        id: `${id.slice(0, 23)}1`,
        at,
        actorId: first.id,
        job: first.job,
        action: "ask.make",
        why,
        ...(asked && { detail: asked }),
      },
      // A moment later, so the record has the two in their order.
      {
        ...line,
        id: `${id.slice(0, 23)}2`,
        at: new Date(at.getTime() + 1),
        actorId: second.id,
        job: second.job,
        action: done,
        ...(detail && { detail }),
      },
    ],
  });
}

/** What a check answers when it could say something. The ask to make its month final keeps it, so both people saw the same. `first` is empty: a month is nobody's own money. */
type Checked = Extract<Awaited<ReturnType<typeof compareMonth>>, { agrees: boolean }>;
/** Checks a month and makes it final, on its 10th, asked by one person and agreed by another. What the fake holds is what the books say, so they always agree. */
const finish = (month: Month) =>
  inLedger(async tx => {
    const now = morningOf(finalFrom(month)),
      held = await heldNow(tx),
      entries = await tx.journalEntry.count({ where: { period: month } });
    const { id } = await tx.monthCheck.create({
      select: { id: true },
      data: {
        period: month,
        oursCents: held,
        theirsCents: held,
        waitingCents: 0n,
        waitingBackCents: 0n,
        goneCents: 0n,
        backCents: 0n,
        entries,
        differences: [],
        agrees: true,
        byId: MONEY,
        at: now,
      },
    });
    const checked: Checked = {
      id,
      agrees: true,
      differences: [],
      oursCents: Number(held),
      theirsCents: Number(held),
      waitingCents: 0,
      waitingBackCents: 0,
      goneCents: 0,
      backCents: 0,
      waitingPayments: [],
      waitingRefunds: [],
      gone: [],
      back: [],
    };
    await agreedTo(
      tx,
      {
        id: moneyId("askfinal" + month.replace("-", "")),
        kind: "money_final",
        why: "It agrees with Coinflow.",
        payload: { ...checked, first: [] },
        about: { kind: "month", id: month },
        at: now,
      },
      "month.final",
      { check: id },
    );
    await makeFinal(tx, month, now);
  });

/** Two people agree on new shares, or more. The asker says yes by asking, and whoever is in `yes` after them. */
async function share(
  maker: string,
  parts: readonly (readonly [code: string, percent: number])[],
  at: Date,
  yes: readonly string[],
) {
  const ask = await askForShares(
    moneyId(maker),
    parts.map(([code, percent]) => ({ handle: code === maker ? null : handleOf(code), percent })),
    clockAt(at),
  );
  if ("problem" in ask) throw new Error(`The money seed's shares of ${maker}: ${ask.problem}`);
  for (const code of yes) await answerShares(ask.asked, moneyId(code), "yes", clockAt(at));
}

/** August's payday, as `buildPayday` in store/payday.ts lists it and the hourly run sets it aside. The provider said it had seen the key of Kite's payout before, and nobody can find it. */
async function payKite(tx: LedgerTx) {
  const day = paydayOf(AUGUST),
    userId = moneyId("kite"),
    wayId = moneyId("waykite"),
    askId = moneyId("askpayday"),
    payable = `maker:${userId}:payable` as const;
  const { _sum } = await tx.journalLine.aggregate({ where: { account: payable }, _sum: { amount: true } });
  const cents = -Number(_sum.amount),
    approvedAt = morningOf(addDays(finalFrom(AUGUST), 1)),
    sendingAt = morningOf(day);
  await agreedTo(
    tx,
    {
      id: askId,
      kind: PAYDAY_ASK,
      why: "August's pay.",
      payload: { first: [] },
      about: { kind: "payday", id: day },
      at: approvedAt,
    },
    "payday.approve",
  );
  await tx.payRun.create({
    data: {
      id: moneyId("runaugust"),
      kind: "makers",
      period: AUGUST,
      state: "approved",
      askId,
      count: 1,
      totalCents: BigInt(cents),
      listHash: createHash("sha256")
        .update([AUGUST, JSON.stringify([userId, cents, wayId])].join("\n"))
        .digest("hex"),
      startsOn: new Date(day),
      createdById: MONEY,
      createdAt: approvedAt,
      approvedAt,
    },
  });
  const id = moneyId("payoutkite");
  await tx.payout.create({
    data: {
      id,
      runId: moneyId("runaugust"),
      userId,
      wayId,
      cents,
      sentCents: cents,
      state: "sending",
      sendingAt,
      createdAt: approvedAt,
    },
  });
  await tx.payoutCall.createMany({
    data: ["asking", "seen"].map((answer, i) => ({
      id: moneyId("call" + answer),
      payoutId: id,
      what: "send" as const,
      answer,
      at: new Date(sendingAt.getTime() + i * 1000),
    })),
  });
  await postEntry(tx, {
    key: `payout:${id}:start`,
    period: await openMonth(tx, SEPTEMBER),
    kind: "transfer",
    lines: [
      [payable, BigInt(cents)],
      ["payouts:sending", -BigInt(cents)],
    ],
  });
}

/**
 * What the provider said of a payout days after it was sent, and what that one cost. The rows are the ones `keepLook` in store/looks.ts writes,
 * which plain Node can't load.
 */
async function hearOf(tx: LedgerTx, id: string, came: "paid" | "returned", now: Date) {
  await noteCall(tx, id, "find", came, now);
  await postEntry(tx, {
    key: `payout:${id}:cost`,
    period: await openMonth(tx, OCTOBER),
    kind: "payout_cost",
    lines: [
      ["platform:costs", 25n],
      ["coinflow:held", -25n],
    ],
  });
  await movePayout(tx, await tx.payout.findUniqueOrThrow({ where: { id } }), [came], {
    providerId: sentAs(id),
    reason: "bank",
    now,
  });
}
/** The fake provider's number for a payout. */
const sentAs = (id: string) => "fake:payout:" + id;

/** Who September's payday reached before it was stopped, in the order they were sent, and what became of each. */
const REACHED = [
  ["juniper", "paid"],
  ["koa", "failed"],
  ["linnea", "returned"],
] as const;
/**
 * September's payday, by the app's own code. Two people agreed to it, and the Money person stopped it after three payouts. Everyone else on it is
 * still owed theirs, so the month can have a new list, which leaves out the two whose bank said no. Kite isn't on it: August's payout is still on its way.
 */
async function paySeptember(tx: LedgerTx) {
  const day = paydayOf(SEPTEMBER),
    askId = moneyId("askpayseptember"),
    subject = { kind: "payday", id: day },
    askedAt = morningOf(addDays(finalFrom(SEPTEMBER), 1)),
    sendsAt = morningOf(day);
  await agreedTo(
    tx,
    { id: askId, kind: PAYDAY_ASK, why: "September's pay.", payload: { first: [] }, about: subject, at: askedAt },
    "payday.approve",
  );
  const list = await buildPayday(
    tx,
    askId,
    MONEY,
    { readyCents: Number(await heldNow(tx)), heardAt: askedAt },
    clockAt(askedAt),
  );
  const others = ["lantern", "wilhelmina"],
    listed = [...others, ...REACHED.map(([code]) => code)].map(moneyId).sort();
  const payouts = await tx.payout.findMany({
    where: { runId: list.runId },
    select: { id: true, userId: true, wayId: true },
  });
  if (
    payouts
      .map(({ userId }) => userId)
      .sort()
      .join() !== listed.join()
  )
    throw new Error("The money seed's payday of September has other people on it");
  await approvePayday(tx, askId, list, { userId: OWNER, alone: false }, clockAt(askedAt));

  for (const [i, [code, came]] of REACHED.entries()) {
    const { id, wayId } = payouts.find(({ userId }) => userId === moneyId(code))!,
      after = (seconds: number) => clockAt(new Date(sendsAt.getTime() + (i * 10 + seconds) * 1000));
    await setAside(id, after(0));
    await settlePayout(id, came === "failed" ? { refused: "bank" } : { sent: sentAs(id) }, after(1));
    if (came === "failed") continue;
    const now = morningOf(addDays(day, 1 + i * 2));
    await hearOf(tx, id, came, now);
    if (came === "returned") await markWay(tx, wayId, { refusedAt: now });
  }
  // As `keepStop` in the staff's store/asks.ts does it, twenty minutes after the first one went.
  const at = new Date(sendsAt.getTime() + 20 * 60_000),
    why = "One bank said no. We look at that first.";
  const detail = await stopPayday(tx, { id: list.runId }, why, MONEY, clockAt(at));
  await tx.staffRecord.create({
    data: {
      id: moneyId("stopseptember"),
      actor: "person",
      actorId: MONEY,
      job: "money",
      at,
      action: "payday.stop",
      room: "money",
      subjectKind: subject.kind,
      subjectId: subject.id,
      why,
      detail,
    },
  });
}

/** What Ruken cashed out, and what it keeps back, in cents. */
const CASHED_OUT = 10_000,
  KEPT = { costsCents: 3000n, backCents: 2000n };
/**
 * Ruken's own money, by the app's own code. The owner chose the bank the provider has for Ruken, which Money agreed to, and what to keep back, which takes one person. A
 * day later Money asked for some of what was ready, and the owner agreed. It went out that day and arrived. It goes before October closes, so it makes no month of its own.
 */
async function cashOut(tx: LedgerTx) {
  const chosenAt = on(10, 22),
    keptAt = new Date(chosenAt.getTime() + 5 * 60_000),
    at = morningOf("2026-10-23"),
    askId = moneyId("askcashout"),
    end = { last4: "7781" };
  await agreedTo(
    tx,
    {
      id: moneyId("askrukenway"),
      kind: WAY_ASK,
      why: "Where Ruken's money goes.",
      payload: { ...end, first: [] },
      about: { kind: "ruken_way", id: "bank" },
      at: chosenAt,
    },
    "cash_out.way",
    undefined,
    undefined,
    [BY_OWNER, BY_MONEY],
  );
  await changePlace(tx, { bank: "fake-bank:ruken", ...end }, OWNER, chosenAt);
  await keepBack(tx, KEPT, OWNER, keptAt);
  await tx.staffRecord.create({
    data: {
      id: moneyId("keepruken"),
      actor: "person",
      actorId: OWNER,
      job: "owner",
      at: keptAt,
      action: "cash_out.keep",
      room: "money",
      subjectKind: "ruken_reserve",
      subjectId: RUKEN,
      detail: { costs: Number(KEPT.costsCents), back: Number(KEPT.backCents) },
    },
  });

  await agreedTo(
    tx,
    {
      id: askId,
      kind: CASH_ASK,
      why: "Ruken's own share.",
      payload: { cents: CASHED_OUT, first: [] },
      about: { kind: "cash_out", id: RUKEN },
      at,
    },
    "cash_out.approve",
    { cents: CASHED_OUT },
    { cents: CASHED_OUT },
  );
  const { id: wayId } = await tx.rukenWay.findFirstOrThrow({ select: { id: true } }),
    heard = { readyCents: Number(await heldNow(tx)), heardAt: at };
  await buildCashOut(tx, askId, MONEY, { cents: CASHED_OUT, wayId }, heard, clockAt(at));
  await approveCashOut(tx, askId, { userId: OWNER, alone: false }, clockAt(at));
  const { id } = await tx.payout.findFirstOrThrow({ where: { run: { askId } }, select: { id: true } });
  const went = await setAside(id, clockAt(at), heard);
  if (typeof went === "string") throw new Error(`The money seed's cash-out: ${went}`);
  await settlePayout(id, { sent: sentAs(id) }, clockAt(new Date(at.getTime() + 1000)));
  await hearOf(tx, id, "paid", morningOf("2026-10-26"));
}

/** Harbor asks about a line of September's statement, and nobody has answered. */
async function askAboutPool(tx: LedgerTx) {
  const userId = moneyId("harbor"),
    { id: statement } = await tx.statement.findFirstOrThrow({
      where: { makerUserId: userId, period: SEPTEMBER },
      select: { id: true },
    });
  const asked = await askAboutLine(
    userId,
    { statement, line: "pool:" + moneyGame("harbor"), says: "Does this count plays by people without Premium?" },
    clockAt(new Date("2026-11-12T19:00:00Z")),
  );
  if (asked !== "sent") throw new Error(`The money seed's question: ${asked}`);
}

/** What one game's plays earned in September waits, from each of the two who share it. I4 posts the same entry, with this key and this kind. */
async function holdComet(tx: LedgerTx) {
  const gameId = moneyGame("comet"),
    id = moneyId("holdcomet");
  const { amountCents } = await tx.poolShare.findFirstOrThrow({
    where: { period: SEPTEMBER, kind: "play", gameId },
    select: { amountCents: true },
  });
  const parts = [
    ...shareOut(
      amountCents,
      new Map([
        [moneyId("lantern"), 60n],
        [moneyId("wilhelmina"), 40n],
      ]),
    ),
  ];
  await tx.moneyHold.create({
    data: {
      id,
      studioUserId: moneyId("lantern"),
      period: SEPTEMBER,
      gameId,
      cents: Number(amountCents),
      says: "plays",
      byId: MONEY,
      at: on(10, 12),
      parts: { create: parts.map(([userId, cents]) => ({ userId, cents: Number(cents) })) },
      cover: { create: { cents: Number(amountCents) } },
    },
  });
  await postEntry(tx, {
    key: `hold:${id}`,
    period: await openMonth(tx, OCTOBER),
    kind: "correction",
    lines: [
      ...parts.map(([userId, cents]) => [`maker:${userId}:payable`, cents] as const),
      [`held:${id}`, -amountCents],
    ],
  });
}

/**
 * The Money person asks to give the dispute's payment back, and nobody has said yes. The rows are the ones `answerDispute` in the staff's rooms/disputes.ts writes.
 * `first` is whose money it is: who paid, and the studio, which shares with nobody yet.
 */
async function askToGiveBack(tx: LedgerTx) {
  const { userId } = await tx.extraPurchase.findFirstOrThrow({
    where: { providerPaymentId: DISPUTED },
    select: { userId: true },
  });
  const id = moneyId("askgiveback"),
    why = "The card's owner never made this payment.",
    at = on(10, 21),
    { cents } = MONEY_DISPUTE,
    subject = { subjectKind: "dispute", subjectId: moneyId("dispute") };
  await tx.staffAsk.create({
    data: {
      id,
      kind: "money_give_back",
      ...subject,
      why,
      payload: { cents, first: [...(userId ? [userId] : []), moneyId("kite")] },
      askedById: MONEY,
      askedAt: at,
    },
  });
  await tx.staffRecord.create({
    data: {
      id: `${id.slice(0, 23)}1`,
      actor: "person",
      actorId: MONEY,
      job: "money",
      at,
      action: "ask.make",
      room: "money",
      ...subject,
      why,
      detail: { cents },
    },
  });
}

/** The same rows as `openDispute` in store/disputes.ts writes, which plain Node can't load. tests/scripts/seed.pg.ts holds one to the other. */
async function openDispute(tx: LedgerTx) {
  const { id: providerDisputeId, ...facts } = MONEY_DISPUTE,
    id = moneyId("dispute"),
    cents = BigInt(facts.cents),
    feeCents = BigInt(facts.feeCents);
  const paid = await tx.moneyIn.findUniqueOrThrow({
    where: { paymentId: DISPUTED },
    select: { id: true, gameId: true },
  });
  await tx.moneyDispute.create({ data: { id, providerDisputeId, moneyInId: paid.id, ...facts } });
  const entry = { period: await openMonth(tx, OCTOBER), kind: "chargeback", gameId: paid.gameId } as const;
  await postEntry(tx, {
    ...entry,
    key: `dispute:${id}:opened`,
    lines: [
      ["bank:disputed", cents],
      ["coinflow:held", -cents],
    ],
  });
  await postEntry(tx, {
    ...entry,
    key: `dispute:${id}:fee`,
    lines: [
      ["platform:costs", feeCents],
      ["coinflow:held", -feeCents],
    ],
  });
}

/**
 * Written once, all in one transaction, as the store's rows are. The first payment says that it is all in, because nothing can delete
 * that row. A preview whose books have begun without these is left as it is: nothing may go into a month from before its first.
 */
export async function seedMoney(db: PrismaClient, players: readonly { id: string }[]) {
  await db.$transaction(
    async own => {
      // Both clients use the same schema, with different generated runtimes.
      const tx = own as unknown as LedgerTx;
      // The preview's own job may be posting right now.
      await lockLedger(tx);
      if (await tx.membershipCharge.count({ where: { id: chargeId(8, 1) } })) return;
      if (await tx.ledgerPeriod.count()) {
        console.log("::warning::This preview's books began without the seed's money, so none was put in.");
        return;
      }
      await asTheApp(tx, async () => {
        // In July, so the shares count from August on.
        await share(
          "lantern",
          [
            ["lantern", 60],
            ["wilhelmina", 40],
          ],
          on(7, 20),
          ["wilhelmina"],
        );
        // One maker can ask five new people a day. Hugo is under 18, so only a friend can ask them.
        await tx.makerFollow.createMany({
          data: [
            ["harbor", "hugo"],
            ["hugo", "harbor"],
          ].map(([follower, maker]) => ({
            id: moneyId("follow" + follower),
            followerId: moneyId(follower!),
            makerId: moneyId(maker!),
            followedAt: on(7, 19),
          })),
        });
        const five = HARBOR.slice(1, 1 + FRESH_A_DAY);
        await share(
          "harbor",
          [["harbor", 50], ...five],
          on(7, 21),
          five.map(([code]) => code),
        );
        await share(
          "harbor",
          HARBOR,
          on(7, 22),
          HARBOR.slice(1).map(([code]) => code),
        );
        await share("juniper", ORCHARD, on(7, 23), ["koa", "linnea"]);
        await tx.gameExtra.createMany({
          data: MONEY_EXTRAS.map(({ id, gameId, code, name, says, priceCents }) => ({
            id,
            gameId,
            code,
            name,
            says,
            priceCents,
            kind: "keep" as const,
            position: 0,
            version: 1,
            acceptedAt: on(7, 25),
          })),
        });
        await tx.membershipStart.createMany({
          data: PAYS_ON.map(([player, day]) => {
            const { id: userId } = players[player - 1]!,
              startedAt = on(8, day),
              arrivedAt = new Date(startedAt.getTime() - 86_400_000);
            return {
              id: moneyId("start" + player),
              checkoutIntentId: `seed-checkout-${userId}`,
              userId,
              provider: "fake",
              providerSubscriptionId: `seed-sub-${userId}`,
              plan: "monthly" as const,
              startedAt,
              ...(FANS.includes(player) && {
                broughtByUserId: moneyId("lantern"),
                arrivalPath: `/join/@${handleOf("lantern")}`,
                arrivedAt,
              }),
            };
          }),
        });
        // Their payments end in November and nobody renews them, so they all stopped by then. One stopped when the money went back.
        // Whoever has a membership already, because a tester joined as them, keeps that one.
        await tx.premiumMembership.createMany({
          skipDuplicates: true,
          data: PAYS_ON.map(([player, day]) => {
            const { id: userId } = players[player - 1]!,
              currentPeriodEnd = player === LEFT ? on(9, day) : on(11, day);
            return {
              id: moneyId("member" + player),
              userId,
              provider: "fake",
              providerSubscriptionId: `seed-sub-${userId}`,
              plan: "monthly" as const,
              state: "ended" as const,
              currentPeriodEnd,
              cancelAt: player === LEFT ? LEFT_AT : currentPeriodEnd,
            };
          }),
        });
        const checked = on(9, 14);
        await tx.payoutWay.createMany({
          data: WAYS.map(({ code, ...way }) => ({
            id: moneyId("way" + code),
            userId: moneyId(code),
            addedAt: checked,
            ...way,
          })),
        });
        await tx.payoutPerson.createMany({
          data: WAYS.map(({ code }) => ({
            userId: moneyId(code),
            check: CHECKS[code]?.check ?? "passed",
            checkAt: checked,
            taxWhere: "us" as const,
            tax: CHECKS[code]?.tax ?? "done",
            taxAt: checked,
          })),
        });

        const august = await addMonth(tx, 8, players);
        did("payments of August", await postPayments(runOn(on(8, 31))), august);
        await close(AUGUST);
        await finish(AUGUST);

        const september = await addMonth(tx, 9, players),
          refunded = chargeId(8, LEFT);
        await tx.membershipRefund.create({
          data: { id: moneyId("refund"), chargeId: refunded, userId: players[LEFT - 1]!.id, cents: 999, at: LEFT_AT },
        });
        await payKite(tx);
        did("payments of September", await postPayments(runOn(on(9, 30))), september);
        did("refund", await postRefunds(runOn(on(9, 30))), 1);
        const askId = moneyId("askfix"),
          fix = {
            makerUserId: moneyId("acorn"),
            cents: -1000,
            about: AUGUST,
            says: "We paid you for a sale in August that was only a test.",
          },
          at = on(9, 20);
        await agreedTo(
          tx,
          {
            id: askId,
            kind: FIX_ASK,
            why: "A test sale was paid.",
            payload: { ...fix, first: [fix.makerUserId] },
            about: { kind: FIX_ASK, id: "fix-" + fix.makerUserId },
            at,
          },
          "money.fix",
          { cents: fix.cents },
          { cents: fix.cents },
        );
        await inLedger(ledger => addFix(ledger, askId, fix, at));
        await close(SEPTEMBER);
        await finish(SEPTEMBER);
        await paySeptember(tx);

        const october = await addMonth(tx, 10, players);
        did("payments of October", await postPayments(runOn(on(10, 31))), october);
        await holdComet(tx);
        await openDispute(tx);
        await askToGiveBack(tx);
        await cashOut(tx);
        await tx.accountHold.create({
          data: {
            id: moneyId("holdgreta"),
            userId: moneyId("greta"),
            kind: "for_good",
            reason: "fraud",
            fromAt: on(10, 14),
            madeById: OWNER,
          },
        });
        await close(OCTOBER);

        // Nobody has answered this one. It names the one maker who was never paid.
        await share(
          "kite",
          [
            ["kite", 70],
            ["pebble", 30],
          ],
          new Date("2026-11-12T18:00:00Z"),
          [],
        );
        await askAboutPool(tx);
      });
    },
    { timeout: 300_000, maxWait: 10_000 },
  );
}
