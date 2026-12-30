import { expect, it } from "bun:test";
import { toMonth } from "../../../src/features/money/calendar.ts";
import { HOLD_REASONS } from "../../../src/features/money/holds.ts";
import type { MoneyPage, OwnPay, SharesWaiting, StatementPage } from "../../../src/features/money/month.ts";
import { moneyTold, sharesTold, statementTold } from "../../../src/features/studio/money/told.ts";
import { moneyFormat } from "../../../src/features/studio/money/written.ts";
import { pickMoneyPageWords } from "../../../src/lib/words/moneypages/index.ts";

// What the terminal says about money, in the pages' own words.

const w = pickMoneyPageWords(),
  f = moneyFormat("en"),
  [SEPTEMBER, OCTOBER] = [toMonth("2026-09"), toMonth("2026-10")];
const pay: OwnPay = {
  state: "ready",
  cents: 8225,
  way: { kind: "bank", last4: "6789" },
  coming: "2026-11-16",
  overdue: false,
  days: { next: "2026-11-16", after: "2026-12-15" },
  last: null,
  refusedOn: null,
  onlyWay: true,
  unchecked: false,
  fixTax: false,
  taxDone: true,
  held: [],
  fake: [],
};
const studio: MoneyPage["studios"][number] = {
  name: "Fern",
  yours: true,
  open: [{ month: OCTOBER, cents: 6223, final: "2026-11-10" }],
  year: { cents: 14_160, upTo: SEPTEMBER },
  shares: null,
  waits: [],
  statements: [
    { id: "one", month: SEPTEMBER, cents: 6684, mine: "part", paidOn: null },
    { id: "two", month: toMonth("2026-08"), cents: -500, mine: "paid", paidOn: "2026-09-15" },
  ],
};
const page: MoneyPage = {
  asks: [],
  studios: [studio],
  pay,
  under18: false,
  leastCents: 2500,
  paused: false,
  late: null,
  missing: [],
};
const lede =
  "Statements are final from the 10th. We pay from the 15th, once you're owed $25. Only you, people with a share and the people at Ruken who need it see this.";
const ask = { id: "ask", asker: "Moss", handle: "moss", answer: null };

it("says what comes and when, what each studio made and its statements", () => {
  expect(moneyTold(page, w, f)).toEqual({
    says: [lede, "Banks are closed on the 15th, so we pay from November 16."],
    yours: "Coming from November 16 · $82.25 · Cash to your bank, ending 6789",
    studios: [
      {
        name: "Fern",
        made: [
          "October so far · $62.23 · Final from November 10",
          "The makers' pool is added from the 10th.",
          "Fern this year · $141.60 · Up to September",
        ],
        statements: [
          { id: "one", says: "September 2026 · part of your share waits · $66.84" },
          { id: "two", says: "August 2026 · paid September 15 · −$5.00" },
        ],
      },
    ],
  });
});

it("says first what waits for an answer, and then what is in the way", () => {
  const held = {
      id: "held",
      cents: 271,
      says: "plays" as const,
      ask: {
        statement: "one",
        mayAsk: true,
        questions: [{ line: "held:held", says: "Which plays?", answer: null, answeredOn: null }],
      },
    },
    fake = { id: "fake", cents: 500, month: toMonth("2026-08") };
  expect(
    moneyTold(
      {
        ...page,
        asks: [ask, { ...ask, answer: "yes" }],
        paused: true,
        late: SEPTEMBER,
        pay: { ...pay, state: "small", coming: null, cents: 1000, held: [held], fake: [fake] },
      },
      w,
      f,
    ),
  ).toMatchObject({
    says: [
      "Moss wants to change shares · @moss · Everyone has to say yes",
      lede,
      "Payday is paused. Your money is safe.",
      "September's statement is late. Your money is safe, and we'll tell you when it's final.",
      "Paid once you're owed $25",
      "You're owed $10.00 so far. It waits here until then.",
      "$2.71 waits while we look",
      "Why: We're checking this month's plays.",
      "If it's fine, it goes back to what you're owed. If the plays were fake, it goes back to the makers' pool.",
      "You asked: Which plays?",
      "Asked · waiting for an answer",
      "August 2026 · We looked, and the plays weren't real. $5.00 went back to the makers' pool.",
    ],
    yours: "Waiting · $10.00",
  });
});

it("says that a payday is late, with the next day when there is one", () => {
  const late = "Payday is late. Your money is safe, and we'll tell you when it's sent.",
    told = (coming: string | null) => moneyTold({ ...page, pay: { ...pay, overdue: true, coming } }, w, f);
  expect(told(null)).toMatchObject({ says: [lede, late], yours: "Waiting · $82.25" });
  expect(told("2026-12-15")).toMatchObject({
    says: [lede, late],
    yours: "Coming from December 15 · $82.25 · Cash to your bank, ending 6789",
  });
});

it("gives each reason money is held in words, and never the key it is kept as", () => {
  for (const says of HOLD_REASONS) {
    const [title, why] = moneyTold(
      { ...page, asks: [], studios: [], pay: { ...pay, held: [{ id: "held", cents: 271, says }] } },
      w,
      f,
    ).says.slice(-3);
    expect([title, why]).toEqual(["$2.71 waits while we look", "Why: " + w.held.reasons[says]]);
    expect(why).toMatch(/^Why: [A-Z].+ .+\.$/);
  }
});

it("says no amount while nobody can be paid, and to someone only an ask names", () => {
  const off = moneyTold({ ...page, pay: { ...pay, state: "off", coming: null } }, w, f);
  expect(off).toMatchObject({ yours: null, studios: [] });
  expect(off.says.slice(1)).toEqual([
    "No money yet",
    "From launch, you earn when members buy your extras or play your games.",
  ]);
  expect(moneyTold({ ...page, studios: [], pay: null, asks: [ask] }, w, f)).toEqual({
    says: ["Moss wants to change shares · @moss · Everyone has to say yes"],
    yours: null,
    studios: [],
  });
});

it("reads a statement out, with a fix's reason, what each person got, and what the reader asked", () => {
  const statement: StatementPage = {
    id: "one",
    month: SEPTEMBER,
    studio: "Fern",
    finalOn: "2026-10-10",
    paid: null,
    coming: "2026-11-16",
    overdue: false,
    cents: 399,
    fake: 0,
    lines: [
      { key: "sales:moss", cents: 499, sales: 1, gameId: "moss", game: "Moss Run" },
      { key: "fix:one", cents: -100, says: "Counted twice", aboutPeriod: toMonth("2026-08") },
    ],
    mayAsk: true,
    questions: [
      { line: "fix:one", says: "Counted when?", answer: "On August 12.", answeredOn: "2026-10-14" },
      { line: "person:1", says: "Is this right?", answer: null, answeredOn: null },
    ],
    people: [
      {
        key: "person:0",
        name: "Fern",
        you: true,
        percent: 60,
        cents: 239,
        way: { kind: "usdc", last4: "a1b2" },
        mine: "part",
        waits: null,
      },
      { key: "person:1", name: "Mia", you: false, percent: 40, cents: 160, way: null, mine: null, waits: "no-way" },
    ],
  };
  expect(statementTold(statement, w, f)).toEqual({
    title: "September 2026 · Fern",
    says: "Final on October 10. Coming from November 16.",
    made: "What Fern made",
    lines: [
      { says: "Extras sold · 1 sale · Moss Run · $4.99", why: null, asked: [] },
      {
        says: "A fix to August 2026 · −$1.00",
        why: "Counted twice",
        asked: ["You asked: Counted when?", "Ruken answered · October 14", "On August 12."],
      },
    ],
    total: "Fern's money · $3.99",
    shared: "Shared out",
    below: null,
    fake: null,
    held: null,
    mayAsk: true,
    people: [
      { says: "You (Fern) · 60% · $2.39 · USDC to your wallet, ending a1b2 · part of your share waits", asked: [] },
      {
        says: "Mia · 40% · $1.60 · waits until Mia adds a bank or wallet",
        asked: ["You asked: Is this right?", "Asked · waiting for an answer"],
      },
    ],
  });
  expect(statementTold({ ...statement, coming: null, overdue: true }, w, f).says).toBe(
    "Final on October 10. Payday is late. Your money is safe, and we'll tell you when it's sent.",
  );
  // What was asked about money that isn't held any more is on no line, so it comes after everyone.
  expect(
    statementTold(
      {
        ...statement,
        questions: [
          ...statement.questions,
          { line: "held:one", says: "Which plays?", answer: "Those of October 3.", answeredOn: "2026-10-15" },
        ],
      },
      w,
      f,
    ).held,
  ).toEqual({
    title: "Held money",
    asked: ["You asked: Which plays?", "Ruken answered · October 15", "Those of October 3."],
  });
  expect(statementTold({ ...statement, fake: 100 }, w, f).fake).toBe(
    "We looked, and the plays weren't real. $1.00 went back to the makers' pool.",
  );
  // Nothing goes to anyone from a month below zero, and nothing is said of the pay of someone who left.
  const [you, mia] = statement.people,
    below: StatementPage = {
      ...statement,
      coming: null,
      cents: -5,
      people: [
        { ...you!, cents: -3, way: null, mine: null },
        { ...mia!, name: null, cents: -2, waits: null },
      ],
    };
  expect(statementTold(below, w, f)).toMatchObject({
    says: "Final on October 10.",
    total: "Fern's money · −$0.05",
    below: "This month is below zero, so it comes off what comes in later. Nobody has to send us money.",
    people: [{ says: "You (Fern) · 60% · −$0.03" }, { says: "Someone who left · 40% · −$0.02" }],
  });
});

it("says who shares, what changes, what waits and why, and no amount", () => {
  const you = { name: "Fern", you: true, percent: 100, next: 100, asked: null },
    mia = { name: "Mia", you: false, percent: 0, next: 0, asked: 40 };
  const one: SharesWaiting["studios"][number] = {
    name: "Fern",
    handle: "fern",
    yours: true,
    page: null,
    friends: false,
    people: [you],
    from: null,
    ask: null,
    ended: true,
    waits: [null],
  };
  const told = (more: Partial<typeof one>) =>
    sharesTold({ asks: [], studios: [{ ...one, ...more }] }, w, f).studios[0]!;
  expect(told({})).toEqual({ name: "Fern", people: ["You · 100%"], says: ["Just you for now.", w.shares.ended] });
  expect(told({ people: [{ ...you, asked: 60 }, mia], ask: { id: "ask", waitsFor: ["Mia"], stuck: true } })).toEqual({
    name: "Fern",
    people: ["You · 100% → 60%", "Mia · new · 40%"],
    says: ["Asked · waiting for Mia", w.answer.stuck, "Until everyone says yes, the old shares stay."],
  });
  expect(
    told({
      people: [
        { ...you, next: 60 },
        { ...mia, next: 40, asked: null },
      ],
      from: OCTOBER,
      ended: false,
    }),
  ).toEqual({
    name: "Fern",
    people: ["You · 100% → 60%", "Mia · new · 40%"],
    says: ["Everyone said yes. These shares start on October 1. Until then, the old ones stay."],
  });
  const both = [
    { ...you, percent: 60, next: 60 },
    { ...mia, percent: 40, next: 40, asked: null },
  ];
  expect([
    told({ people: both, waits: [null, "no-way"] }).people[1],
    told({ people: both, waits: [null, "waits"] }).people[1],
  ]).toEqual(["Mia · 40% · waits until Mia adds a bank or wallet", "Mia · 40% · Mia's share waits"]);
  expect(sharesTold({ asks: [{ ...ask, answer: "no" }], studios: [] }, w, f)).toEqual({
    asks: ["Moss wants to change shares · @moss · You said no"],
    studios: [],
  });
});
