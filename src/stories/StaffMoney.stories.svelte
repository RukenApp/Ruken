<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import {
    Desk,
    DisputeCase,
    Disputes,
    FixForm,
    HeldMoney,
    HeldPlays,
    MoneyQuestions,
    MonthClose,
    Payday,
    PaymentPage,
    RukenMoney,
    WhoCanBePaid,
    type AskSeat,
    type CloseRow,
    type CloseView,
    type ClosingMonth,
    type DisputeRow,
    type DisputesView,
    type DisputeView,
    type FixAsk,
    type FixSeen,
    type FixView,
    type GiveBackAsk,
    type Losing,
    type MoneySpan,
    type MoneyView,
    type MonthSeen,
    type PaydayAsk,
    type PaydayRow,
    type PaydayState,
    type PaydayView,
    type PayRow,
    type HoldAsk,
    type HeldMoneyRow,
    type HoldsView,
    type LostPay,
    type SaidAsk,
    type PlaysAccount,
    type PlaysGame,
    type PlaysView,
    type PaydayLookRow,
    type PaymentView,
    type WhoRow,
    type WhoView,
    type QuestionsView,
  } from "../features/staff/staff.browser.ts";
  const { Story } = defineMeta({ title: "Staff" });
  const onback = () => {};
  const november: MoneySpan = {
    month: "2026-11",
    state: "final",
    finalOn: "2026-12-10",
    paidOn: "2026-12-15",
    percent: 30,
    in: 3_397_788,
    memberships: 1_998_000,
    extras: 1_399_788,
    sold: 2_812,
    back: 8_991,
    turned: 0,
    disputed: 499,
    earlier: 0,
    aside: 0,
    split: 0,
    freed: 0,
    makers: 1_809_000,
    owed: 1_809_000,
    onward: 0,
    brought: 0,
    ruken: 1_329_177,
    fees: 245_620,
    costs: 5_000,
    again: 0,
    fixed: 0,
    paid: 0,
  };
  const december: MoneySpan = {
    ...november,
    month: "2026-12",
    state: "open",
    finalOn: null,
    paidOn: "2027-01-15",
    in: 120_000,
    memberships: 100_000,
    extras: 20_000,
    sold: 40,
    back: 0,
    disputed: 0,
    makers: 60_000,
    owed: 60_000,
    ruken: 50_000,
    fees: 10_000,
    costs: 0,
  };
  const none = { turned: 0, earlier: 0, aside: 0, split: 0, freed: 0, onward: 0, brought: 0, again: 0, fixed: 0 };
  const year: MoneySpan = {
    ...none,
    from: "2026-01",
    to: "2026-12",
    percent: 30,
    in: 21_460_000,
    memberships: 12_160_000,
    extras: 9_300_000,
    sold: 18_600,
    back: 60_000,
    disputed: 499,
    makers: 11_500_000,
    owed: 11_500_000,
    ruken: 8_300_000,
    fees: 1_580_000,
    costs: 20_000,
    paid: 9_631_000,
    still: 1_869_000,
  };
  const view: MoneyView = { spans: [november, december, year] };
  const only = (span: MoneySpan): MoneyView => ({ spans: [span] });
  const row = (state: CloseRow["state"], day: string | null = null): CloseRow => ({ month: "2026-11", state, day });

  const onagain = async () => {},
    now = Date.parse("2026-12-10T18:00:00Z");
  const matches: MonthSeen = {
    oursCents: 1_809_000,
    theirsCents: 1_809_000,
    waitingCents: 0,
    waitingBackCents: 0,
    goneCents: 0,
    backCents: 0,
    payouts: [],
  };
  /** Two payouts nobody can explain, and money that waits. */
  const unsure: MonthSeen = {
    ...matches,
    theirsCents: 1_627_274,
    waitingCents: 2_997,
    waitingBackCents: 999,
    goneCents: 186_225,
    backCents: 4_500,
    payouts: [
      { id: "payout1", name: "Pixel Fern", own: false, cents: 186_200, did: "gone" },
      { id: "payout2", name: null, own: true, cents: 4_500, did: "back" },
    ],
  };
  const checked = (
    seen: MonthSeen,
    differences: NonNullable<ClosingMonth["check"]>["differences"] = [],
  ): NonNullable<ClosingMonth["check"]> => ({ ...seen, id: "check", at: "2026-12-10T17:48:00Z", differences });
  const closing: ClosingMonth = {
    month: "2026-11",
    state: "closed",
    books: { in: 3_397_788, owed: 1_809_000, keeps: 1_329_177, fees: 245_620 },
    from: "2026-12-10",
    finalOn: null,
    statements: 0,
    stop: "unchecked",
    check: null,
    ask: null,
    by: null,
  };
  const past: CloseView["past"] = [
    { month: "2026-10", finalOn: "2026-11-10", by: { asked: "Noor", yes: "Ava", alone: false } },
    { month: "2026-09", finalOn: "2026-10-12", by: { asked: "Ava", yes: "Ava", alone: true } },
  ];
  const close = (month: Partial<ClosingMonth> | null, more: Partial<CloseView> = {}): CloseView => ({
    now,
    month: month && { ...closing, ...month },
    can: true,
    alone: false,
    past,
    ...more,
  });
  const closed = close({
    state: "final",
    stop: null,
    check: checked(matches),
    finalOn: "2026-12-10",
    statements: 212,
    by: { asked: "Noor", yes: "Ava", alone: false },
  });
  const ready = close({ stop: null, check: checked(matches) });
  const waits = (seat: AskSeat, seen = matches): Partial<ClosingMonth> => ({
    stop: null,
    check: checked(seen),
    ask: {
      kind: "money_final",
      id: "ask",
      about: { id: "", name: null },
      by: seat === "own" || seat === "alone" ? "Ava" : "Noor",
      mine: seat === "own" || seat === "alone",
      why: "It agrees with Coinflow.",
      at: "2026-12-10T17:50:00Z",
      seat,
      month: "2026-11",
      seen,
      books: closing.books,
    },
  });

  const hat: DisputeRow = {
    id: "one",
    name: "tomtom",
    cents: 499,
    thing: "Swamp Pass",
    state: "open",
    by: "2026-12-20T18:00:00Z",
    ask: null,
    giving: false,
    endedAt: null,
  };
  const noRefunds: DisputesView["refunds"] = [
    { month: "2026-12", n: 0, cents: 0, by: [] },
    { month: "2026-11", n: 9, cents: 8_991, by: ["Kai", "Noor"] },
  ];
  const disputes = (rows: DisputeRow[], more: Partial<DisputesView> = {}): DisputesView => ({
    rows,
    coming: [],
    sure: true,
    refunds: noRefunds,
    asks: [],
    ...more,
  });
  const ofExtra: Losing = {
    month: "2026-12",
    maker: { name: "Marsh Co.", cents: 319 },
    pool: 0,
    later: 0,
    tax: 0,
    ruken: 136,
    costs: 44,
    again: false,
  };
  const ofMembership: Losing = {
    month: "2026-12",
    maker: { name: "Pixel Fern", cents: 100 },
    pool: 370,
    later: 0,
    tax: 0,
    ruken: 470,
    costs: 59,
    again: false,
  };
  const dispute = (more: Partial<DisputeView> = {}): DisputeView => ({
    now,
    id: "one",
    payment: "paid",
    name: "tomtom",
    cents: 499,
    thing: "Swamp Pass",
    game: "Bog Bash",
    state: "open",
    by: "2026-12-20T18:00:00Z",
    reason: "I didn't get what I paid for",
    paidAt: "2026-12-09T18:00:00Z",
    played: 21_600,
    answer: null,
    answered: null,
    losing: ofExtra,
    fee: 0,
    turned: false,
    can: true,
    own: false,
    alone: false,
    ask: null,
    ...more,
  });
  const fought = {
    state: "answered",
    answer: "fight",
    answered: {
      at: "2026-12-10T17:00:00Z",
      who: "Ava",
      words:
        "The member bought Swamp Pass on 9 December. It unlocked at once and they have played 6 hours with it since.",
    },
  } as const;
  const giveBack = (seat: AskSeat): GiveBackAsk => ({
    kind: "money_give_back",
    id: "ask",
    about: { id: "", name: "tomtom" },
    by: seat === "own" || seat === "alone" ? "Ava" : "Noor",
    mine: seat === "own" || seat === "alone",
    why: "They never opened the game.",
    at: "2026-12-10T17:50:00Z",
    seat,
    code: true,
    dispute: "one",
    cents: 499,
    losing: ofExtra,
  });

  const why = "Two sales of Swamp Pass were missing in November.";
  const line: FixSeen = {
      cents: 638,
      maker: { name: "Marsh Co." },
      month: "2026-12",
      about: "2026-11",
      says: why,
      settles: null,
    },
    ofBooks: FixSeen = { cents: -1_240, maker: null, month: "2026-12", about: null, says: null, settles: null };
  const twice = { what: "payment", why: "clash", cents: 999, number: "RK-87112" } as const;
  const fixes = (more: Partial<FixView> = {}): FixView => ({
    now,
    can: true,
    early: false,
    months: ["2026-11", "2026-10"],
    odd: [],
    sure: true,
    last: null,
    asks: [],
    ...more,
  });
  const fixAsk = (seat: AskSeat, fix = line): FixAsk => ({
    kind: "money_fix",
    id: "ask",
    about: { id: "", name: fix.maker?.name ?? null },
    by: seat === "own" || seat === "alone" ? "Ava" : "Noor",
    mine: seat === "own" || seat === "alone",
    why: fix.says ?? "Coinflow took a fee twice.",
    at: "2026-12-10T17:50:00Z",
    seat,
    code: true,
    cents: fix.cents,
    fix,
  });
  const payRow = (name: string | null, cents: number, more: Partial<PayRow> = {}): PayRow => ({
      name,
      cents,
      state: "ready",
      reason: null,
      way: { kind: "bank", last4: "4417" },
      twice: false,
      ...more,
    }),
    usdc = { kind: "usdc", last4: "9f3A" } as const;
  const toPay = [
      payRow("Pixel Fern", 186_200),
      payRow("Marsh Co.", 94_120, { way: usdc }),
      payRow("Dana Marsh", 4_100),
    ],
    seenList = { count: 3, cents: 284_420, hash: "a".repeat(64) };
  const owed: PaydayView["owed"] = {
    all: 312_000,
    least: 2_500,
    held: 12_000,
    small: { n: 9, cents: 9_480 },
    cant: { n: 2, cents: 6_100 },
  };
  const payRun = (more: Partial<NonNullable<PaydayView["run"]>> = {}): NonNullable<PaydayView["run"]> => ({
    id: "run",
    by: "Noor",
    mine: false,
    at: "2026-12-10T17:00:00Z",
    went: { n: 0, cents: 0 },
    onWay: 0,
    yes: { by: "Ava", mine: true, at: "2026-12-10T17:40:00Z", alone: false },
    ended: null,
    ...more,
  });
  const payday = (state: PaydayState, more: Partial<PaydayView> = {}): PaydayView => ({
    now,
    can: true,
    alone: false,
    state,
    day: "2026-12-15",
    month: "2026-11",
    finalOn: "2026-12-10",
    waitsFor: null,
    off: false,
    owed,
    look: null,
    opens: true,
    holds: true,
    next: null,
    run: null,
    people: toPay,
    ask: null,
    lost: [],
    before: [],
    ...more,
  });
  const lostOne = (more: Partial<LostPay> = {}): LostPay => ({
    id: "payout",
    name: "Marsh Co.",
    cents: 94_120,
    since: "2026-12-15T17:00:00Z",
    state: "asking-coinflow",
    reason: null,
    can: ["arrived", "not_sent", "came_back"],
    alone: false,
    ask: null,
    search: "none",
    held: false,
    ...more,
  });
  const saidAsk = (seat: AskSeat, more: Partial<SaidAsk> = {}): SaidAsk => ({
    kind: "money_said",
    id: "said",
    about: { id: "", name: "Marsh Co." },
    by: seat === "own" || seat === "alone" ? "Ava" : "Noor",
    mine: seat === "own" || seat === "alone",
    why: "It answered our letter on Monday.",
    at: "2026-12-10T17:00:00Z",
    seat,
    code: true,
    payout: "payout",
    said: "arrived",
    number: "co-4417-77",
    cents: 94_120,
    search: "none",
    held: false,
    ...more,
  });
  const withLost = (more: Partial<LostPay> = {}) =>
    payday("done", {
      run: payRun({ went: { n: 3, cents: 284_420 } }),
      waitsFor: "2026-12",
      people: toPay.map(one => ({ ...one, state: "paid" as const, paid: "payout" })),
      lost: [lostOne(more)],
    });
  const typedIt = {
    asking: true,
    said: "arrived",
    number: "co-4417-77",
    why: "It answered our letter on Monday.",
    code: "123456",
  } as const;
  const payAsk = (seat: AskSeat): PaydayAsk => ({
    kind: "money_payday",
    id: "ask",
    about: { id: "", name: null },
    by: seat === "own" || seat === "alone" ? "Ava" : "Noor",
    mine: seat === "own" || seat === "alone",
    why: "November 2026's pay.",
    at: "2026-12-10T17:00:00Z",
    seat,
    code: true,
    day: "2026-12-15",
    n: 3,
    cents: 284_420,
    hash: seenList.hash,
  });
  const canStart = payday("ready", { next: { ...seenList, refused: 0 } });
  const creatorPayday: PaydayView = {
    ...canStart,
    creators: { listed: 1, sent: 0 },
    look: [
      { kind: "few", id: "dana", open: true, name: null, people: 1, games: 3 },
      { kind: "players", id: "dana", open: true, name: null, young: true, refunded: true },
    ],
  };
  const wentOut = [
    payRow("Pixel Fern", 186_200, { state: "paid" }),
    payRow("Marsh Co.", 94_120, { state: "sent", way: usdc }),
    payRow("Dana Marsh", 4_100),
  ];
  const wentWrong = [
    payRow("Pixel Fern", 186_200, { state: "paid" }),
    payRow("Marsh Co.", 94_120, { state: "failed", reason: "wallet", way: usdc }),
    payRow("Dana Marsh", 4_100, { state: "returned", reason: "bank" }),
    payRow(null, 3_000, { state: "left_out", reason: "no-way", way: null }),
    payRow("Reed", 2_900, { state: "left_out", reason: "tax" }),
  ];
  const stoppedBy = { by: "Sam", person: true, why: "The bank is closed today." },
    lists: PaydayView["before"] = [
      { id: "run", day: "2026-12-15", state: "stopped", went: { n: 1, cents: 186_200 } },
      { id: "older", day: "2026-11-16", state: "done", went: { n: 412, cents: 1_702_300 } },
    ];
  const paydayRowOf = (more: Partial<PaydayRow>): PaydayRow => ({
    day: "2026-12-15",
    month: "2026-11",
    state: "ready",
    ask: null,
    n: 0,
    all: 0,
    ...more,
  });
  const typed = { against: "maker", studio: "marsh-co", about: "2026-11", way: "more", amount: "6.38", why };

  const ticked = Array.from({ length: 14 }, (_, n) => ({
    made: `2026-11-${String((n % 3) + 2).padStart(2, "0")}T18:00:00Z`,
    seconds: 86_400 - n * 1_800,
    cents: 2_290 - n,
  }));
  const cloud: HeldMoneyRow = {
    id: "one",
    game: "Cloud Jump",
    studio: "Pixel Fern",
    month: "2026-11",
    cents: 32_000,
    says: "plays",
    note: "Fourteen new accounts that only play at night.",
    accounts: [],
    stays: 0,
    own: false,
    by: "Ava",
    at: "2026-12-10T17:00:00Z",
    until: null,
    ask: null,
    asked: false,
    alone: false,
  };
  const holds = (rows: HeldMoneyRow[] = [cloud], more: Partial<HoldsView> = {}): HoldsView => ({
    now,
    rows,
    can: true,
    two: true,
    pool: "2026-12",
    ...more,
  });
  const letGo = (
    seat: AskSeat,
    kind: HoldAsk["kind"] = "money_hold_paid",
    more: Partial<HoldAsk["held"]> = {},
  ): HoldAsk => ({
    kind,
    id: "ask",
    about: { id: "", name: "Cloud Jump" },
    by: seat === "own" || seat === "alone" ? "Ava" : "Noor",
    mine: seat === "own" || seat === "alone",
    why: "Those accounts are a school's computer club.",
    at: "2026-12-10T17:50:00Z",
    seat,
    code: true,
    hold: "one",
    cents: 32_000,
    held: {
      studio: cloud.studio,
      month: cloud.month,
      plays: "/staff/money-held/plays?month=2026-11&game=jump",
      moved: false,
      stays: 0,
      says: cloud.says,
      note: cloud.note,
      accounts: ticked,
      own: false,
      ...more,
    },
  });
  const club = "Those accounts are a school's computer club.",
    alone = holds([{ ...cloud, alone: true }], { two: false });

  const onvisit = async () => {};
  const plays: PlaysView = {
    law: false,
    months: ["2026-11", "2026-10", "2026-09"],
    month: "2026-11",
    at: "",
    missing: false,
    studio: null,
    game: null,
    two: true,
    own: false,
    games: [
      { id: "jump", name: "Cloud Jump", studio: "Pixel Fern", cents: 48_600 },
      { id: "bog", name: "Bog Bash", studio: "Marsh Co.", cents: 21_250 },
      { id: "old", name: null, studio: null, cents: 320 },
    ],
  };
  const fern: PlaysView = {
    ...plays,
    at: "pixel-fern",
    games: plays.games.slice(0, 1),
    studio: {
      id: "fern",
      name: "Pixel Fern",
      owed: 48_600,
      people: [
        { percent: 70, owed: 34_020 },
        { percent: 30, owed: 14_580 },
      ],
    },
  };
  const long = (id: string) => id.padEnd(24, "0");
  /** An account that brought this many cents. */
  const account = (id: string, cents: number, hours: number, held: number | null = null): PlaysAccount => ({
    id: long(id),
    gone: false,
    held,
    made: "2026-11-02T18:00:00Z",
    seconds: hours * 3600,
    weight: cents + "0".repeat(9),
  });
  const crowd = Array.from({ length: 101 }, (_, n) => account("p" + String(n).padStart(3, "0"), 470, 20));
  const jump = (more: Partial<PlaysGame> = {}): PlaysView => ({
    ...fern,
    game: {
      id: "jump",
      name: "Cloud Jump",
      cents: 48_600,
      weight: 48_600 + "0".repeat(9),
      left: 48_600,
      more: false,
      accounts: [account("a", 18_000, 412.5), account("b", 14_000, 390), account("c", 470, 1), account("d", 95, 0.2)],
      ...more,
    },
  });
  const asks: QuestionsView = {
    now,
    can: true,
    most: 1000,
    n: 2,
    missing: 0,
    rows: [
      {
        id: "q1",
        name: "Mia",
        studio: "Pixel Fern",
        month: "November 2026",
        about: "Tax and payment fees · Moss Garden",
        says: "Why is this so much?\nIt was half of that in October.",
        askedAt: "2026-12-10T17:00:00Z",
        held: null,
        own: false,
        statement: {
          studio: "Pixel Fern",
          total: { says: "Pixel Fern's money", cents: "$588.40" },
          lines: [
            { says: "Extras sold · 64 sales · Moss Garden", cents: "$640.00" },
            { says: "Tax and payment fees · Moss Garden", cents: "−$40.00", asked: true },
            {
              says: "Ruken keeps 30% · Moss Garden",
              more: "This is counted after tax and payment fees.",
              cents: "−$180.00",
            },
            { says: "Tax and payment fees · Pond", cents: "−$3.10" },
          ],
          people: [
            { says: "Mia · 60%", cents: "$353.04" },
            { says: "Leo · 40%", cents: "$235.36" },
          ],
        },
      },
      {
        id: "q2",
        name: null,
        studio: "The Wonderfully Long Pixel Fern Workshop",
        month: "October 2026",
        about: "Someone who left · 10%",
        says: "W".repeat(120),
        askedAt: "2026-12-10T17:30:00Z",
        held: null,
        own: false,
        statement: {
          studio: "The Wonderfully Long Pixel Fern Workshop",
          lines: [],
          total: { says: "The Wonderfully Long Pixel Fern Workshop's money", cents: "$117,680,000.00" },
          people: [{ says: "Someone who left · 10%", cents: "$11,768,000.00", asked: true }],
        },
      },
    ],
  };

  const looks: PaydayLookRow[] = [
    { kind: "young", id: "jump", name: "Cloud Jump", cents: 48_600 },
    {
      kind: "wallet",
      id: "marsh",
      name: "Marsh Co.",
      at: "2026-12-08T18:00:00Z",
      first: false,
      ask: true,
      not: null,
      handle: "marsh-co",
    },
    {
      kind: "wallet",
      id: "dana",
      name: "Dana Marsh",
      at: "2026-12-02T18:00:00Z",
      first: true,
      ask: true,
      not: null,
      handle: null,
    },
    { kind: "big", id: "fern", name: "Pixel Fern", cents: 186_200 },
  ];
  const lookFirst: PaydayView = { ...canStart, look: looks };
  const newWallet = (
    id: string,
    name: string,
    not: Extract<PaydayLookRow, { kind: "wallet" }>["not"],
    handle: string | null = null,
  ): PaydayLookRow => ({ kind: "wallet", id, name, at: "2026-12-08T18:00:00Z", first: false, ask: false, not, handle });
  const cantAsk = [
    { kind: "own", id: "own", name: null, n: 1 },
    newWallet("reed", "Reed", "newer", "reed-games"),
    newWallet("tom", "Tom Bell", "leaving"),
    newWallet("ava", "Ava", "own"),
    newWallet("ivy", "Ivy", "confirm"),
  ] satisfies PaydayLookRow[];
  const owedTo = (
    id: string,
    name: string | null,
    cents: number,
    why: WhoRow["why"],
    more: Partial<WhoRow> = {},
  ): WhoRow => ({ id, name, cents, why, unchecked: false, ask: false, not: null, ...more });
  const cant = [
    owedTo("reed", "Reed", 4_200, "tax"),
    owedTo("marsh", "Marsh Co.", 3_900, "confirm"),
    owedTo("tom", "Tom Bell", 3_100, "no-way"),
    owedTo("ivy", "Ivy", 2_900, "check-no", { unchecked: true }),
  ];
  const canBePaid = [
    owedTo("fern", "Pixel Fern", 186_200, "ready"),
    owedTo("dana", "Dana Marsh", 94_120, "ready", { ask: true }),
  ];
  const who = (tabs: Partial<WhoView["tabs"]> = {}, more: Partial<WhoView> = {}): WhoView => ({
    month: "2026-11",
    next: "2026-12",
    least: 2_500,
    opens: true,
    holds: true,
    owes: [],
    ...more,
    tabs: {
      cant,
      small: [owedTo("kit", "Kit", 940, "small")],
      held: [owedTo("fern", "Pixel Fern", 32_000, "ready")],
      ready: canBePaid,
      gone: [owedTo("left", null, 1_250, "no-way")],
      ...tabs,
    },
  });
  const crowded = who({
    ready: Array.from({ length: 60 }, (_, n) => owedTo("r" + n, "Maker " + (n + 1), 60_000 - n * 100, "ready")),
  });
  const payment = (more: Partial<PaymentView> = {}): PaymentView => ({
    id: "seedpaid0000000000000001",
    number: "pay_7Hq2mXc90",
    at: "2026-12-09T18:00:00Z",
    thing: "Swamp Pass",
    game: "Bog Bash",
    cents: 499,
    tax: 0,
    fee: 44,
    ruken: 136,
    studio: { id: long("marsh"), name: "Marsh Co.", cents: 319, month: "2026-12" },
    pool: null,
    aside: false,
    back: null,
    dispute: null,
    buyer: more.dispute ? { id: long("tomtom"), name: "tomtom" } : { id: null, name: null },
    opens: true,
    law: false,
    ...more,
  });
  const ofMember = {
    thing: null,
    game: null,
    cents: 999,
    fee: 59,
    ruken: 470,
    pool: 370,
    studio: { id: long("fern"), name: "Pixel Fern", cents: 100, month: "2026-12" },
  };
</script>

<Story asChild name="RukenMoney last month"><RukenMoney {onback} {view} /></Story>
<Story asChild name="RukenMoney this month"><RukenMoney {onback} {view} sample={1} /></Story>
<Story asChild name="RukenMoney year"><RukenMoney {onback} {view} sample={2} /></Story>
<Story asChild name="RukenMoney waits to go final">
  <RukenMoney {onback} view={only({ ...november, state: "closed", finalOn: null, paidOn: null })} />
</Story>
<Story asChild name="RukenMoney money for later">
  <RukenMoney {onback} view={only({ ...november, aside: 10_445, ruken: 1_318_732 })} />
</Story>
<Story asChild name="RukenMoney money from before">
  <RukenMoney {onback} view={only({ ...november, split: 10_445, ruken: 1_339_622 })} />
</Story>
<Story asChild name="RukenMoney put aside and given back">
  <RukenMoney {onback} view={only({ ...november, aside: 20_890, split: 1_910, freed: 10_445, ruken: 1_320_642 })} />
</Story>
<Story asChild name="RukenMoney everything that can happen">
  <RukenMoney
    {onback}
    view={only({ ...november, turned: 499, earlier: 999, again: 999, fixed: -25, ruken: 1_328_702 })}
  />
</Story>
<Story asChild name="RukenMoney pool that goes on">
  <RukenMoney {onback} view={only({ ...november, onward: 47_000, brought: 1_200, owed: 1_763_200 })} />
</Story>
<Story asChild name="RukenMoney a month that lost money">
  <RukenMoney
    {onback}
    view={only({
      ...december,
      paidOn: null,
      in: 0,
      memberships: 0,
      extras: 0,
      sold: 0,
      back: 999,
      makers: -470,
      owed: -470,
      ruken: -529,
      fees: -59,
      costs: 59,
    })}
  />
</Story>
<Story asChild name="RukenMoney nothing yet"><RukenMoney {onback} view={{ spans: [] }} /></Story>
<Story asChild name="RukenMoney month to close"><RukenMoney {onback} {view} close={row("due", "2026-12-10")} /></Story>
<Story asChild name="RukenMoney month waits for your yes"><RukenMoney {onback} {view} close={row("yours")} /></Story>
<Story asChild name="RukenMoney month waits for a yes"><RukenMoney {onback} {view} close={row("waits")} /></Story>
<Story asChild name="RukenMoney month too early to close">
  <RukenMoney {onback} {view} close={row("early", "2026-12-10")} />
</Story>
<Story asChild name="RukenMoney month closed"><RukenMoney {onback} {view} close={row("final", "2026-12-10")} /></Story>

<Story asChild name="RukenMoney disputes to answer">
  <RukenMoney {onback} {view} close={row("final", "2026-12-10")} disputes={{ n: 2, ask: null }} />
</Story>
<Story asChild name="RukenMoney a dispute waits for your yes">
  <RukenMoney {onback} {view} disputes={{ n: 0, ask: "yours" }} />
</Story>
<Story asChild name="RukenMoney no disputes"><RukenMoney {onback} {view} disputes={{ n: 0, ask: null }} /></Story>

<Story asChild name="Disputes">
  <Disputes
    {onback}
    view={disputes([
      hat,
      { ...hat, id: "two", name: "Dana Marsh", cents: 999, thing: null, ask: "yours" },
      { ...hat, id: "three", name: null, state: "answered" },
      { ...hat, id: "four", state: "answered", giving: true },
      { ...hat, id: "five", state: "won", endedAt: "2026-12-02T18:00:00Z" },
      { ...hat, id: "six", state: "lost", endedAt: "2026-11-20T18:00:00Z" },
    ])}
  />
</Story>
<Story asChild name="Disputes none"><Disputes {onback} view={disputes([])} /></Story>
<Story asChild name="Disputes not in the books yet">
  <Disputes {onback} view={disputes([], { coming: [{ cents: 499, by: "2026-12-20T18:00:00Z" }] })} />
</Story>
<Story asChild name="Disputes Coinflow didn't say"><Disputes {onback} view={disputes([], { sure: false })} /></Story>
<Story asChild name="Disputes a second refund waits">
  <Disputes
    {onback}
    view={disputes([hat], {
      asks: [
        {
          kind: "refund",
          id: "refund",
          about: { id: "dana", name: "Dana Marsh" },
          by: "Kai",
          mine: false,
          why: "Paid twice",
          at: "2026-12-10T17:00:00Z",
          seat: "second",
          reason: "other",
          cents: 999,
        },
      ],
    })}
  />
</Story>

<Story asChild name="DisputeCase to answer"><DisputeCase {onback} {onagain} view={dispute()} /></Story>
<Story asChild name="DisputeCase writing">
  <DisputeCase {onback} {onagain} view={dispute()} sample={{ typed: fought.answered.words }} />
</Story>
<Story asChild name="DisputeCase sending">
  <DisputeCase {onback} {onagain} view={dispute()} sample={{ typed: fought.answered.words, saving: "fight" }} />
</Story>
<Story asChild name="DisputeCase nothing written">
  <DisputeCase {onback} {onagain} view={dispute()} sample={{ says: "Write an answer first." }} />
</Story>
<Story asChild name="DisputeCase Coinflow didn't say">
  <DisputeCase
    {onback}
    {onagain}
    view={dispute()}
    sample={{
      typed: fought.answered.words,
      says: "Coinflow didn't say if it got this. Wait a minute, then send it again.",
    }}
  />
</Story>
<Story asChild name="DisputeCase your own money">
  <DisputeCase {onback} {onagain} view={dispute({ own: true })} />
</Story>
<Story asChild name="DisputeCase read only">
  <DisputeCase {onback} {onagain} view={dispute({ can: false, played: 0 })} />
</Story>
<Story asChild name="DisputeCase giving back">
  <DisputeCase {onback} {onagain} view={dispute()} sample={{ asking: true, why: "They never opened the game." }} />
</Story>
<Story asChild name="DisputeCase giving a membership back">
  <DisputeCase
    {onback}
    {onagain}
    view={dispute({ cents: 999, thing: null, game: null, losing: ofMembership })}
    sample={{ asking: true }}
  />
</Story>
<Story asChild name="DisputeCase giving back alone">
  <DisputeCase
    {onback}
    {onagain}
    view={dispute({ alone: true })}
    sample={{ asking: true, why: "They never opened the game.", code: "123456" }}
  />
</Story>
<Story asChild name="DisputeCase wrong numbers">
  <DisputeCase
    {onback}
    {onagain}
    view={dispute()}
    sample={{ asking: true, why: "They never opened the game.", problem: "wrong" }}
  />
</Story>
<Story asChild name="DisputeCase only Ruken pays">
  <DisputeCase
    {onback}
    {onagain}
    view={dispute({ losing: { ...ofExtra, maker: null, ruken: 0, costs: 499, again: true } })}
    sample={{ asking: true }}
  />
</Story>
<Story asChild name="DisputeCase waits for your yes">
  <DisputeCase {onback} {onagain} view={dispute({ ask: giveBack("second") })} />
</Story>
<Story asChild name="DisputeCase waits for someone else">
  <DisputeCase {onback} {onagain} view={dispute({ ask: giveBack("own") })} />
</Story>
<Story asChild name="DisputeCase waits and it's your own money">
  <DisputeCase {onback} {onagain} view={dispute({ own: true, ask: giveBack("first") })} />
</Story>
<Story asChild name="DisputeCase sent"><DisputeCase {onback} {onagain} view={dispute(fought)} /></Story>
<Story asChild name="DisputeCase given back">
  <DisputeCase
    {onback}
    {onagain}
    view={dispute({
      state: "answered",
      answer: "give_back",
      answered: { at: "2026-12-10T17:00:00Z", who: "Ava", words: null },
    })}
  />
</Story>
<Story asChild name="DisputeCase answered at Coinflow">
  <DisputeCase {onback} {onagain} view={dispute({ state: "answered" })} />
</Story>
<Story asChild name="DisputeCase won">
  <DisputeCase {onback} {onagain} view={dispute({ ...fought, state: "won", losing: null, turned: true })} />
</Story>
<Story asChild name="DisputeCase lost">
  <DisputeCase {onback} {onagain} view={dispute({ ...fought, state: "lost", fee: 1_500 })} />
</Story>
<Story asChild name="DisputeCase lost and they left">
  <DisputeCase
    {onback}
    {onagain}
    view={dispute({
      state: "lost",
      name: null,
      played: null,
      losing: { ...ofExtra, maker: { name: null, cents: 319 } },
    })}
  />
</Story>
<Story asChild name="Desk a dispute to give back">
  <Desk
    view={{ name: "Ava", photo: null, job: "owner", firstWeek: false, ticked: false, unreported: null, rooms: [] }}
    desk={{ now, rows: [], asks: [giveBack("second")], rest: null, away: null, watch: null, solo: false }}
  />
</Story>

<Story asChild name="RukenMoney a fix waits for your yes"><RukenMoney {onback} {view} fix={{ ask: "yours" }} /></Story>
<Story asChild name="FixForm"><FixForm {onback} {onagain} view={fixes()} /></Story>
<Story asChild name="FixForm a maker's statement">
  <FixForm {onback} {onagain} view={fixes()} sample={{ form: typed }} />
</Story>
<Story asChild name="FixForm Ruken's books">
  <FixForm
    {onback}
    {onagain}
    view={fixes({
      odd: [
        { id: "one", ...twice },
        { id: "two", what: "dispute", why: "payment", cents: 499, number: "DP-201" },
      ],
    })}
    sample={{ form: { against: "books", odd: "one", amount: "0", why: "One payment came as two." } }}
  />
</Story>
<Story asChild name="FixForm no such maker">
  <FixForm {onback} {onagain} view={fixes()} sample={{ form: typed, says: "No maker has that address." }} />
</Story>
<Story asChild name="FixForm no final month">
  <FixForm {onback} {onagain} view={fixes({ months: [], sure: false })} />
</Story>
<Story asChild name="FixForm nobody paid yet">
  <FixForm {onback} {onagain} view={fixes({ early: true, months: [] })} />
</Story>
<Story asChild name="FixForm read only">
  <FixForm {onback} {onagain} view={fixes({ can: false, odd: [{ id: "one", ...twice }] })} />
</Story>
<Story asChild name="FixForm gives money">
  <FixForm {onback} {onagain} view={fixes()} sample={{ form: typed, look: { fix: line, alone: false } }} />
</Story>
<Story asChild name="FixForm takes money off alone">
  <FixForm
    {onback}
    {onagain}
    view={fixes()}
    sample={{ form: { ...typed, way: "less" }, look: { fix: { ...line, cents: -638 }, alone: true }, code: "123456" }}
  />
</Story>
<Story asChild name="FixForm books wrong numbers">
  <FixForm
    {onback}
    {onagain}
    view={fixes()}
    sample={{
      form: { against: "books", way: "less", amount: "12.40", why: "Coinflow took a fee twice." },
      look: { fix: ofBooks, alone: false },
      problem: "wrong",
    }}
  />
</Story>
<Story asChild name="FixForm only settles">
  <FixForm
    {onback}
    {onagain}
    view={fixes({ odd: [{ id: "one", ...twice }] })}
    sample={{
      form: { against: "books", odd: "one", amount: "0", why: "One payment came as two." },
      look: { fix: { ...ofBooks, cents: 0, settles: twice }, alone: false },
    }}
  />
</Story>
<Story asChild name="FixForm waits for your yes">
  <FixForm {onback} {onagain} view={fixes({ asks: [fixAsk("second")] })} />
</Story>
<Story asChild name="FixForm waits for someone else">
  <FixForm {onback} {onagain} view={fixes({ asks: [fixAsk("own", ofBooks)] })} />
</Story>
<Story asChild name="Desk a fix">
  <Desk
    view={{ name: "Ava", photo: null, job: "owner", firstWeek: false, ticked: false, unreported: null, rooms: [] }}
    desk={{ now, rows: [], asks: [fixAsk("second")], rest: null, away: null, watch: null, solo: false }}
  />
</Story>

<Story asChild name="MonthClose not checked"><MonthClose {onback} {onagain} view={close({})} /></Story>
<Story asChild name="MonthClose checking">
  <MonthClose {onback} {onagain} view={close({})} sample={{ saving: "check" }} />
</Story>
<Story asChild name="MonthClose Coinflow is down">
  <MonthClose {onback} {onagain} view={close({})} sample={{ says: "Couldn't reach Coinflow. Try again." }} />
</Story>
<Story asChild name="MonthClose agrees"><MonthClose {onback} {onagain} view={ready} /></Story>
<Story asChild name="MonthClose agrees with payouts nobody can explain">
  <MonthClose {onback} {onagain} view={close({ stop: null, check: checked(unsure) })} />
</Story>
<Story asChild name="MonthClose opened again">
  <MonthClose {onback} {onagain} view={close({ stop: null, check: checked({ ...unsure, payouts: null }) })} />
</Story>
<Story asChild name="MonthClose differs">
  <MonthClose
    {onback}
    {onagain}
    view={close({
      stop: "differs",
      check: checked({ ...matches, theirsCents: 1_759_000 }, [
        { what: "payment", id: "pay_1", ours: null, theirs: 999 },
        { what: "refund", id: "ref_1", ours: 999, theirs: null },
        { what: "dispute", id: "dis_1", ours: 499, theirs: 999 },
        { what: "late_payment", id: "pay_2", cents: 999 },
        { what: "sending", id: "payout1", cents: 186_200 },
        { what: "held", ours: 1_809_000, theirs: 1_759_000 },
        { what: "more", count: 1_200 },
      ]),
    })}
  />
</Story>
<Story asChild name="MonthClose only waits">
  <MonthClose
    {onback}
    {onagain}
    view={close({
      stop: "differs",
      check: checked(matches, [
        { what: "sending", id: "payout1", cents: 186_200 },
        { what: "late_refund", id: "pay_3", cents: 999 },
      ]),
    })}
  />
</Story>
<Story asChild name="MonthClose found more">
  <MonthClose
    {onback}
    {onagain}
    view={close({ stop: null, check: checked(unsure) })}
    sample={{ says: "This check found more that waits, or that we had to guess about. Read it, then close." }}
  />
</Story>
<Story asChild name="MonthClose too early">
  <MonthClose
    {onback}
    {onagain}
    view={close({ stop: "early", check: checked(matches) }, { now: Date.parse("2026-12-08T18:00:00Z") })}
  />
</Story>
<Story asChild name="MonthClose an earlier month first">
  <MonthClose {onback} {onagain} view={close({ stop: "earlier", check: checked(matches) })} />
</Story>
<Story asChild name="MonthClose check too old">
  <MonthClose {onback} {onagain} view={close({ check: { ...checked(matches), at: "2026-12-08T17:48:00Z" } })} />
</Story>
<Story asChild name="MonthClose books changed">
  <MonthClose {onback} {onagain} view={close({ stop: "moved", check: checked(matches) })} />
</Story>
<Story asChild name="MonthClose asking"><MonthClose {onback} {onagain} view={ready} sample={{ asking: true }} /></Story>
<Story asChild name="MonthClose asking alone">
  <MonthClose {onback} {onagain} view={{ ...ready, alone: true }} sample={{ asking: true }} />
</Story>
<Story asChild name="MonthClose sending the ask">
  <MonthClose {onback} {onagain} view={ready} sample={{ asking: true, saving: "final" }} />
</Story>
<Story asChild name="MonthClose waits for your yes">
  <MonthClose {onback} {onagain} view={close(waits("second", unsure))} />
</Story>
<Story asChild name="MonthClose waits for someone else">
  <MonthClose {onback} {onagain} view={close(waits("own"))} />
</Story>
<Story asChild name="MonthClose waits and you can only read">
  <MonthClose {onback} {onagain} view={close(waits("job"), { can: false })} />
</Story>
<Story asChild name="MonthClose waits on an old check">
  <MonthClose {onback} {onagain} view={close({ ...waits("second"), stop: "unchecked" })} />
</Story>
<Story asChild name="Desk a month to close">
  <Desk
    view={{ name: "Ava", photo: null, job: "owner", firstWeek: false, ticked: false, unreported: null, rooms: [] }}
    desk={{ now, rows: [], asks: [waits("second", unsure).ask!], rest: null, away: null, watch: null, solo: false }}
  />
</Story>
<Story asChild name="MonthClose alone">
  <MonthClose {onback} {onagain} view={close(waits("alone", unsure), { alone: true })} />
</Story>
<Story asChild name="MonthClose read only">
  <MonthClose {onback} {onagain} view={close({ stop: null, check: checked(matches) }, { can: false })} />
</Story>
<Story asChild name="MonthClose closed"><MonthClose {onback} {onagain} view={closed} /></Story>
<Story asChild name="MonthClose saving the books">
  <MonthClose {onback} {onagain} view={closed} sample={{ saving: "file" }} />
</Story>
<Story asChild name="MonthClose books not saved">
  <MonthClose {onback} {onagain} view={closed} sample={{ says: "The file didn't arrive. Try again." }} />
</Story>
<Story asChild name="MonthClose still open">
  <MonthClose {onback} {onagain} view={close({ state: "open", stop: "open" })} />
</Story>
<Story asChild name="MonthClose no month yet"><MonthClose {onback} {onagain} view={close(null, { past: [] })} /></Story>

<Story asChild name="RukenMoney payday ready to start"><RukenMoney {onback} {view} payday={paydayRowOf({})} /></Story>
<Story asChild name="RukenMoney payday waits for your yes">
  <RukenMoney {onback} {view} payday={paydayRowOf({ state: "asked", ask: "yours", all: 3 })} />
</Story>
<Story asChild name="RukenMoney payday is sending">
  <RukenMoney {onback} {view} payday={paydayRowOf({ state: "sending", n: 120, all: 471 })} />
</Story>
<Story asChild name="RukenMoney payday before any final month">
  <RukenMoney {onback} {view} payday={paydayRowOf({ day: null, state: "not-yet" })} />
</Story>
<Story asChild name="RukenMoney payday done">
  <RukenMoney {onback} {view} payday={paydayRowOf({ state: "done", n: 471, all: 471 })} />
</Story>
<Story asChild name="Payday no month is final">
  <Payday
    {onback}
    {onagain}
    view={payday("not-yet", { day: null, finalOn: null, waitsFor: "2026-11", owed: null, people: [] })}
  />
</Story>
<Story asChild name="Payday ready"><Payday {onback} {onagain} view={canStart} /></Story>
<Story asChild name="Payday ready all shown and one refused twice">
  <Payday
    {onback}
    {onagain}
    view={{
      ...canStart,
      people: [payRow("Reed", 5_200, { twice: true }), ...toPay],
      next: { ...seenList, refused: 1 },
    }}
    sample={{ all: true }}
  />
</Story>
<Story asChild name="Payday nobody can be paid">
  <Payday
    {onback}
    {onagain}
    view={payday("ready", { next: { ...seenList, count: 0, cents: 0, refused: 0 }, people: [] })}
  />
</Story>
<Story asChild name="Payday payouts are off"><Payday {onback} {onagain} view={{ ...canStart, off: true }} /></Story>
<Story asChild name="Payday read only"><Payday {onback} {onagain} view={{ ...canStart, can: false }} /></Story>
<Story asChild name="Payday starting"><Payday {onback} {onagain} view={canStart} sample={{ asking: "start" }} /></Story>
<Story asChild name="Payday starting alone">
  <Payday {onback} {onagain} view={{ ...canStart, alone: true }} sample={{ asking: "start", code: "123456" }} />
</Story>
<Story asChild name="Payday wrong numbers">
  <Payday {onback} {onagain} view={canStart} sample={{ asking: "start", problem: "wrong" }} />
</Story>
<Story asChild name="Payday asking Coinflow">
  <Payday {onback} {onagain} view={canStart} sample={{ asking: "start", code: "123456", saving: "start" }} />
</Story>
<Story asChild name="Payday Coinflow is down">
  <Payday {onback} {onagain} view={canStart} sample={{ says: "Coinflow didn't answer. Try again." }} />
</Story>
<Story asChild name="Payday Coinflow holds too little">
  <Payday {onback} {onagain} view={canStart} sample={{ short: { has: 201_100, needs: 284_420 } }} />
</Story>
<Story asChild name="Payday waits for your yes">
  <Payday {onback} {onagain} view={payday("asked", { run: payRun({ yes: null }), ask: payAsk("second") })} />
</Story>
<Story asChild name="Payday waits for someone else">
  <Payday
    {onback}
    {onagain}
    view={payday("asked", { run: payRun({ by: "Ava", mine: true, yes: null }), ask: payAsk("own") })}
    sample={{ notAsked: 2 }}
  />
</Story>
<Story asChild name="Payday approved"><Payday {onback} {onagain} view={payday("approved", { run: payRun() })} /></Story>
<Story asChild name="Payday sending">
  <Payday
    {onback}
    {onagain}
    view={payday("sending", { run: payRun({ went: { n: 2, cents: 280_320 } }), people: wentOut })}
  />
</Story>
<Story asChild name="Payday stopping">
  <Payday
    {onback}
    {onagain}
    view={payday("sending", { run: payRun({ went: { n: 2, cents: 280_320 } }), people: wentOut })}
    sample={{ asking: "stop" }}
  />
</Story>
<Story asChild name="Payday stopping without a why">
  <Payday
    {onback}
    {onagain}
    view={payday("approved", { run: payRun() })}
    sample={{ asking: "stop", says: "Say why first." }}
  />
</Story>
<Story asChild name="Payday stopped before anybody was paid">
  <Payday
    {onback}
    {onagain}
    view={payday("stopped", {
      run: payRun({ yes: null, ended: stoppedBy }),
      next: { ...seenList, refused: 0 },
      before: [{ ...lists[0]!, went: { n: 0, cents: 0 } }],
    })}
  />
</Story>
<Story asChild name="Payday stopped half way">
  <Payday
    {onback}
    {onagain}
    view={payday("stopped", {
      run: payRun({ went: { n: 1, cents: 186_200 }, onWay: 1, ended: stoppedBy }),
      next: { ...seenList, count: 1, cents: 4_100, refused: 1 },
      people: [toPay[2]!],
      before: lists,
    })}
  />
</Story>
<Story asChild name="Payday ended because Coinflow held too little">
  <Payday
    {onback}
    {onagain}
    view={payday("short", {
      run: payRun({
        went: { n: 1, cents: 186_200 },
        ended: { by: null, person: false, why: "The provider holds too little to go on" },
      }),
      next: { ...seenList, refused: 0 },
      before: lists,
    })}
  />
</Story>
<Story asChild name="Payday done">
  <Payday
    {onback}
    {onagain}
    view={payday("done", {
      run: payRun({ went: { n: 3, cents: 284_420 } }),
      waitsFor: "2026-12",
      people: toPay.map(one => ({ ...one, state: "paid" as const })),
      before: [lists[1]!],
    })}
  />
</Story>
<Story asChild name="Payday some didn't go through">
  <Payday
    {onback}
    {onagain}
    view={payday("done", {
      run: payRun({
        went: { n: 3, cents: 284_420 },
        yes: { by: "Ava", mine: true, at: "2026-12-10T17:40:00Z", alone: true },
      }),
      waitsFor: "2026-12",
      people: wentWrong,
    })}
    sample={{ all: true }}
  />
</Story>
<Story asChild name="Payday a list of before">
  <Payday
    {onback}
    {onagain}
    view={payday("stopped", {
      finalOn: null,
      owed: null,
      can: false,
      run: payRun({ went: { n: 1, cents: 186_200 }, ended: stoppedBy }),
      people: [wentOut[0]!, payRow("Marsh Co.", 94_120, { state: "left_out", reason: "stopped", way: usdc })],
    })}
  />
</Story>
<Story asChild name="Payday a payout nobody can explain">
  <Payday {onback} {onagain} view={withLost()} sample={{ all: true }} />
</Story>
<Story asChild name="Payday a payout nobody can explain read only">
  <Payday {onback} {onagain} view={{ ...withLost({ can: [] }), can: false }} />
</Story>
<Story asChild name="Payday asking Coinflow about a payout">
  <Payday {onback} {onagain} view={withLost()} sample={{ lost: { saving: "look" } }} />
</Story>
<Story asChild name="Payday Coinflow is down for a payout">
  <Payday
    {onback}
    {onagain}
    view={withLost()}
    sample={{ lost: { says: "Coinflow didn't answer. Try again. Nothing was written down." } }}
  />
</Story>
<Story asChild name="Payday what Coinflow answered">
  <Payday {onback} {onagain} view={withLost()} sample={{ lost: { asking: true } }} />
</Story>
<Story asChild name="Payday what Coinflow answered without its number">
  <Payday
    {onback}
    {onagain}
    view={withLost()}
    sample={{ lost: { ...typedIt, number: "", says: "Type Coinflow's number first." } }}
  />
</Story>
<Story asChild name="Payday what Coinflow answered alone">
  <Payday {onback} {onagain} view={withLost({ alone: true })} sample={{ lost: { ...typedIt, said: "not_sent" } }} />
</Story>
<Story asChild name="Payday never sent while Coinflow still says it was">
  <Payday
    {onback}
    {onagain}
    view={withLost({ search: "sent", held: true })}
    sample={{ lost: { ...typedIt, said: "not_sent", number: "" } }}
  />
</Story>
<Story asChild name="Payday Coinflow answers about another payout">
  <Payday
    {onback}
    {onagain}
    view={withLost({ search: "another", held: true })}
    sample={{ lost: { ...typedIt, said: "not_sent", number: "" } }}
  />
</Story>
<Story asChild name="Payday what Coinflow answered saving">
  <Payday {onback} {onagain} view={withLost()} sample={{ lost: { ...typedIt, saving: "ask" } }} />
</Story>
<Story asChild name="Payday what Coinflow answered waits for your yes">
  <Payday {onback} {onagain} view={withLost({ state: "asked", can: [], ask: saidAsk("second") })} />
</Story>
<Story asChild name="Payday never sent waits for your yes while Coinflow still says it was">
  <Payday
    {onback}
    {onagain}
    view={withLost({
      state: "asked",
      can: [],
      search: "sent",
      held: true,
      ask: saidAsk("second", { said: "not_sent", search: "sent", held: true }),
    })}
  />
</Story>
<Story asChild name="Payday what Coinflow answered waits for someone else">
  <Payday
    {onback}
    {onagain}
    view={withLost({ state: "asked", can: [], ask: saidAsk("own", { said: "not_sent", number: null }) })}
  />
</Story>
<Story asChild name="Payday Coinflow's answer changed">
  <Payday {onback} {onagain} view={withLost()} sample={{ lost: { changed: true } }} />
</Story>
<Story asChild name="Payday a payout arrived after all">
  <Payday {onback} {onagain} view={withLost({ state: "arrived", can: ["came_back"] })} />
</Story>
<Story asChild name="Payday a payout was never sent">
  <Payday {onback} {onagain} view={withLost({ state: "not-sent", reason: "not-sent", can: [] })} />
</Story>
<Story asChild name="Payday a payout came back">
  <Payday {onback} {onagain} view={withLost({ state: "came-back", reason: "bank", can: [] })} />
</Story>
<Story asChild name="Desk what Coinflow answered">
  <Desk
    view={{ name: "Ava", photo: null, job: "owner", firstWeek: false, ticked: false, unreported: null, rooms: [] }}
    desk={{ now, rows: [], asks: [saidAsk("second")], rest: null, away: null, watch: null, solo: false }}
  />
</Story>
<Story asChild name="Desk a payday">
  <Desk
    view={{ name: "Ava", photo: null, job: "owner", firstWeek: false, ticked: false, unreported: null, rooms: [] }}
    desk={{ now, rows: [], asks: [payAsk("second")], rest: null, away: null, watch: null, solo: false }}
  />
</Story>

<Story asChild name="RukenMoney held payouts">
  <RukenMoney {onback} {view} disputes={{ n: 0, ask: null }} held={{ n: 2, cents: 41_200, ask: null }} />
</Story>
<Story asChild name="RukenMoney held money waits for your yes">
  <RukenMoney {onback} {view} held={{ n: 1, cents: 32_000, ask: "yours" }} />
</Story>
<Story asChild name="HeldMoney">
  <HeldMoney
    {onback}
    {onagain}
    view={holds([
      cloud,
      {
        ...cloud,
        id: "two",
        game: null,
        studio: "Marsh Co.",
        month: "2026-10",
        cents: 9_200,
        says: "studio",
        note: null,
        by: null,
      },
    ])}
  />
</Story>
<Story asChild name="HeldMoney from ticked accounts">
  <HeldMoney {onback} {onagain} view={holds([{ ...cloud, accounts: ticked }])} />
</Story>
<Story asChild name="HeldMoney creator pay">
  <HeldMoney
    {onback}
    {onagain}
    view={holds([
      {
        ...cloud,
        studio: "Rosa",
        game: null,
        cents: 188,
        note: null,
        pay: { source: "Pixel Fern", studioFirst: true, players: [{ made: cloud.at, came: cloud.at, cents: 188 }] },
      },
    ])}
  />
</Story>
<Story asChild name="HeldMoney of someone who closed their account">
  <HeldMoney {onback} {onagain} view={holds([{ ...cloud, studio: null, cents: 9_600, stays: 9_600 }])} />
</Story>
<Story asChild name="HeldMoney shared with someone who closed their account">
  <HeldMoney {onback} {onagain} view={holds([{ ...cloud, stays: 9_600 }])} sample={{ id: "one", end: "pay" }} />
</Story>
<Story asChild name="HeldMoney that is partly your own">
  <HeldMoney {onback} {onagain} view={holds([{ ...cloud, note: null, own: true }])} />
</Story>
<Story asChild name="HeldMoney none"><HeldMoney {onback} {onagain} view={holds([])} /></Story>
<Story asChild name="HeldMoney for a Checker">
  <HeldMoney {onback} {onagain} view={holds([cloud, { ...cloud, id: "two", asked: true }], { can: false })} />
</Story>
<Story asChild name="HeldMoney paying it">
  <HeldMoney {onback} {onagain} view={holds()} sample={{ id: "one", end: "pay", why: club }} />
</Story>
<Story asChild name="HeldMoney paying someone suspended">
  <HeldMoney
    {onback}
    {onagain}
    view={holds([{ ...cloud, until: "2026-12-24T18:00:00Z" }])}
    sample={{ id: "one", end: "pay" }}
  />
</Story>
<Story asChild name="HeldMoney it was fake">
  <HeldMoney
    {onback}
    {onagain}
    view={holds()}
    sample={{ id: "one", end: "fake", why: "One person made all 14 accounts on one day.", code: "123456" }}
  />
</Story>
<Story asChild name="HeldMoney alone">
  <HeldMoney {onback} {onagain} view={alone} sample={{ id: "one", end: "pay", why: club, code: "123456" }} />
</Story>
<Story asChild name="HeldMoney nothing written">
  <HeldMoney
    {onback}
    {onagain}
    view={holds()}
    sample={{ id: "one", end: "pay", code: "123456", says: "Say why first." }}
  />
</Story>
<Story asChild name="HeldMoney wrong numbers">
  <HeldMoney {onback} {onagain} view={holds()} sample={{ id: "one", end: "pay", why: club, problem: "wrong" }} />
</Story>
<Story asChild name="HeldMoney asking">
  <HeldMoney
    {onback}
    {onagain}
    view={holds()}
    sample={{ id: "one", end: "pay", why: club, code: "123456", saving: true }}
  />
</Story>
<Story asChild name="HeldMoney waits for your yes">
  <HeldMoney {onback} {onagain} view={holds([{ ...cloud, asked: true, ask: letGo("second") }])} />
</Story>
<Story asChild name="HeldMoney has to be asked again">
  <HeldMoney
    {onback}
    {onagain}
    view={holds([
      { ...cloud, stays: 12_800, asked: true, ask: letGo("second", "money_hold_paid", { stays: 12_800, moved: true }) },
    ])}
  />
</Story>
<Story asChild name="HeldMoney fake play waits for your yes">
  <HeldMoney {onback} {onagain} view={holds([{ ...cloud, asked: true, ask: letGo("second", "money_hold_fake") }])} />
</Story>
<Story asChild name="HeldMoney waits for someone else">
  <HeldMoney {onback} {onagain} view={holds([{ ...cloud, asked: true, ask: letGo("own") }])} />
</Story>
<Story asChild name="HeldMoney waits and it's your own money">
  <HeldMoney
    {onback}
    {onagain}
    view={holds([
      {
        ...cloud,
        asked: true,
        ask: letGo("first", "money_hold_paid", { note: null, accounts: [], own: true }),
        note: null,
        own: true,
      },
    ])}
  />
</Story>
<Story asChild name="Desk held money to let go">
  <Desk
    view={{ name: "Ava", photo: null, job: "owner", firstWeek: false, ticked: false, unreported: null, rooms: [] }}
    desk={{ now, rows: [], asks: [letGo("second")], rest: null, away: null, watch: null, solo: false }}
  />
</Story>

<Story asChild name="HeldPlays pick a game"><HeldPlays {onback} {onagain} {onvisit} view={plays} /></Story>
<Story asChild name="HeldPlays creator pay">
  <HeldPlays
    {onback}
    {onagain}
    {onvisit}
    view={{
      ...fern,
      studio: { id: "fern", name: "Rosa", owed: 188, people: [] },
      creator: {
        id: "rosa",
        source: "Pixel Fern",
        players: [{ id: "one", made: cloud.at, came: cloud.at, cents: 188 }],
      },
    }}
  />
</Story>
<Story asChild name="HeldPlays no month is final">
  <HeldPlays {onback} {onagain} {onvisit} view={{ ...plays, months: [], month: null, games: [] }} />
</Story>
<Story asChild name="HeldPlays nobody has that address">
  <HeldPlays {onback} {onagain} {onvisit} view={{ ...plays, at: "pixel-frn", missing: true, games: [] }} />
</Story>
<Story asChild name="HeldPlays a studio"><HeldPlays {onback} {onagain} {onvisit} view={fern} /></Story>
<Story asChild name="HeldPlays a studio that made nothing">
  <HeldPlays {onback} {onagain} {onvisit} view={{ ...plays, at: "marsh-co", games: [] }} />
</Story>
<Story asChild name="HeldPlays holding the month">
  <HeldPlays {onback} {onagain} {onvisit} view={fern} sample={{ what: "month" }} />
</Story>
<Story asChild name="HeldPlays a game"><HeldPlays {onback} {onagain} {onvisit} view={jump()} /></Story>
<Story asChild name="HeldPlays ticked">
  <HeldPlays {onback} {onagain} {onvisit} view={jump()} sample={{ ticked: [long("a"), long("b")] }} />
</Story>
<Story asChild name="HeldPlays ticked more than is left">
  <HeldPlays {onback} {onagain} {onvisit} view={jump({ left: 9_000 })} sample={{ ticked: [long("a"), long("b")] }} />
</Story>
<Story asChild name="HeldPlays one is held already">
  <HeldPlays
    {onback}
    {onagain}
    {onvisit}
    view={jump({
      left: 30_600,
      accounts: [account("a", 18_000, 412.5, 18_000), account("b", 14_000, 390), account("c", 470, 1)],
    })}
    sample={{ ticked: [long("b")] }}
  />
</Story>
<Story asChild name="HeldPlays whose it is">
  <HeldPlays {onback} {onagain} {onvisit} view={jump()} sample={{ who: long("b") }} />
</Story>
<Story asChild name="HeldPlays asking why">
  <HeldPlays {onback} {onagain} {onvisit} view={jump()} sample={{ who: long("b"), gate: { why: "money" } }} />
</Story>
<Story asChild name="HeldPlays asking why fails">
  <HeldPlays
    {onback}
    {onagain}
    {onvisit}
    view={jump()}
    sample={{ who: long("b"), gate: { why: "money", says: "That didn't work. Nothing changed. Try again." } }}
  />
</Story>
<Story asChild name="HeldPlays after the why">
  <HeldPlays
    {onback}
    {onagain}
    {onvisit}
    view={jump()}
    sample={{
      who: long("b"),
      gate: { why: "money", whose: { name: "tomtom", href: "/staff/accounts/" + long("tomtom") } },
    }}
  />
</Story>
<Story asChild name="HeldPlays someone left">
  <HeldPlays
    {onback}
    {onagain}
    {onvisit}
    view={jump({ accounts: [{ ...account("a", 18_000, 412.5), gone: true }, account("b", 14_000, 390)] })}
  />
</Story>
<Story asChild name="HeldPlays money of your own">
  <HeldPlays {onback} {onagain} {onvisit} view={{ ...plays, at: "pixel-fern", games: [], own: true }} />
</Story>
<Story asChild name="HeldPlays all of it is held">
  <HeldPlays {onback} {onagain} {onvisit} view={jump({ left: 0 })} />
</Story>
<Story asChild name="HeldPlays as many as one press takes">
  <HeldPlays
    {onback}
    {onagain}
    {onvisit}
    view={jump({ accounts: crowd, more: true })}
    sample={{ ticked: crowd.slice(1).map(({ id }) => id) }}
  />
</Story>
<Story asChild name="HeldPlays shares that differ">
  <HeldPlays {onback} {onagain} {onvisit} view={jump({ accounts: null })} />
</Story>
<Story asChild name="HeldPlays no plays">
  <HeldPlays {onback} {onagain} {onvisit} view={jump({ accounts: [] })} />
</Story>
<Story asChild name="HeldPlays holding">
  <HeldPlays
    {onback}
    {onagain}
    {onvisit}
    view={jump()}
    sample={{ ticked: [long("a"), long("b")], what: "ticked", reason: "plays", note: cloud.note! }}
  />
</Story>
<Story asChild name="HeldPlays nothing written">
  <HeldPlays
    {onback}
    {onagain}
    {onvisit}
    view={{ ...jump(), two: false }}
    sample={{ what: "game", says: "Pick what they read, and write your note first." }}
  />
</Story>
<Story asChild name="HeldPlays saving">
  <HeldPlays
    {onback}
    {onagain}
    {onvisit}
    view={jump()}
    sample={{ what: "game", reason: "check", note: cloud.note!, saving: true }}
  />
</Story>
<Story asChild name="RukenMoney questions to answer">
  <RukenMoney {onback} {view} close={row("final", "2026-12-10")} questions={3} />
</Story>
<Story asChild name="RukenMoney no questions"><RukenMoney {onback} {view} questions={0} /></Story>
<Story asChild name="MoneyQuestions"><MoneyQuestions {onback} {onagain} view={asks} /></Story>
<Story asChild name="MoneyQuestions one is your own">
  <MoneyQuestions {onback} {onagain} view={{ ...asks, n: 1, rows: [{ ...asks.rows[0]!, own: true }] }} />
</Story>
<Story asChild name="MoneyQuestions about held money">
  <MoneyQuestions
    {onback}
    {onagain}
    view={{
      ...asks,
      n: 1,
      rows: [
        {
          ...asks.rows[0]!,
          studio: null,
          about: "Held money",
          says: "Which plays?",
          held: "$412.00 · We're checking this month's plays.",
        },
      ],
    }}
  />
</Story>
<Story asChild name="MoneyQuestions read only">
  <MoneyQuestions {onback} {onagain} view={{ ...asks, can: false }} />
</Story>
<Story asChild name="MoneyQuestions sending">
  <MoneyQuestions
    {onback}
    {onagain}
    view={asks}
    sample={{ id: "q1", answer: "The tax was higher in two states.", saving: true }}
  />
</Story>
<Story asChild name="MoneyQuestions no answer typed">
  <MoneyQuestions {onback} {onagain} view={asks} sample={{ id: "q1", says: "Write an answer first." }} />
</Story>
<Story asChild name="MoneyQuestions some about a statement that changed">
  <MoneyQuestions {onback} {onagain} view={{ ...asks, n: 4, missing: 2 }} />
</Story>
<Story asChild name="MoneyQuestions none">
  <MoneyQuestions {onback} {onagain} view={{ ...asks, n: 0, rows: [] }} />
</Story>

<Story asChild name="Payday creators"><Payday {onback} {onagain} view={creatorPayday} /></Story>
<Story asChild name="WhoCanBePaid held creator pay">
  <WhoCanBePaid
    {onback}
    {onagain}
    view={who({ held: [owedTo("dana", "Dana Marsh", 4800, "ready", { creatorCents: 1800 })] })}
    tab="held"
  />
</Story>
<Story asChild name="Payday look at these first"><Payday {onback} {onagain} view={lookFirst} /></Story>
<Story asChild name="Payday look at these first read only">
  <Payday
    {onback}
    {onagain}
    view={{
      ...lookFirst,
      can: false,
      opens: false,
      holds: false,
      look: looks.map(one => (one.kind === "wallet" ? { ...one, ask: false } : one)),
    }}
  />
</Story>
<Story asChild name="Payday look at these first and nobody to ask">
  <Payday {onback} {onagain} view={{ ...canStart, look: cantAsk }} />
</Story>
<Story asChild name="Payday nothing looks odd"><Payday {onback} {onagain} view={{ ...canStart, look: [] }} /></Story>
<Story asChild name="Payday asking about a wallet">
  <Payday {onback} {onagain} view={lookFirst} sample={{ wallet: "marsh" }} />
</Story>
<Story asChild name="Payday look first and wait for your yes">
  <Payday
    {onback}
    {onagain}
    view={payday("asked", { run: payRun({ yes: null }), ask: payAsk("second"), look: looks.slice(0, 2) })}
  />
</Story>
<Story asChild name="RukenMoney who can be paid"><RukenMoney {onback} {view} people={{ n: 4, cents: 14_100 }} /></Story>
<Story asChild name="RukenMoney everyone can be paid"><RukenMoney {onback} {view} people={{ n: 0, cents: 0 }} /></Story>

<Story asChild name="WhoCanBePaid who can't"><WhoCanBePaid {onback} {onagain} view={who()} /></Story>
<Story asChild name="WhoCanBePaid ready"><WhoCanBePaid {onback} {onagain} view={who()} tab="ready" /></Story>
<Story asChild name="WhoCanBePaid asking">
  <WhoCanBePaid {onback} {onagain} view={who()} tab="ready" sample={{ saving: "dana" }} />
</Story>
<Story asChild name="WhoCanBePaid asked already">
  <WhoCanBePaid {onback} {onagain} view={who()} tab="ready" sample={{ says: "We asked them already." }} />
</Story>
<Story asChild name="WhoCanBePaid new wallets nobody asks about">
  <WhoCanBePaid
    {onback}
    {onagain}
    view={who({
      ready: [
        owedTo("fern", "Pixel Fern", 186_200, "ready", { not: "bank" }),
        owedTo("dana", "Dana Marsh", 94_120, "ready", { not: "usdc" }),
        owedTo("ava", "Ava", 31_000, "ready", { not: "own" }),
      ],
    })}
    tab="ready"
  />
</Story>
<Story asChild name="WhoCanBePaid many"><WhoCanBePaid {onback} {onagain} view={crowded} tab="ready" /></Story>
<Story asChild name="WhoCanBePaid searching">
  <WhoCanBePaid {onback} {onagain} view={crowded} tab="ready" sample={{ search: "maker 12" }} />
</Story>
<Story asChild name="WhoCanBePaid finds nobody">
  <WhoCanBePaid {onback} {onagain} view={crowded} tab="ready" sample={{ search: "Zed" }} />
</Story>
<Story asChild name="WhoCanBePaid under the least"><WhoCanBePaid {onback} {onagain} view={who()} tab="small" /></Story>
<Story asChild name="WhoCanBePaid held"><WhoCanBePaid {onback} {onagain} view={who()} tab="held" /></Story>
<Story asChild name="WhoCanBePaid left Ruken"><WhoCanBePaid {onback} {onagain} view={who()} tab="gone" /></Story>
<Story asChild name="WhoCanBePaid everyone can">
  <WhoCanBePaid {onback} {onagain} view={who({ cant: [], small: [], held: [], gone: [] })} />
</Story>
<Story asChild name="WhoCanBePaid somebody is below zero">
  <WhoCanBePaid {onback} {onagain} view={who({}, { owes: [owedTo("acorn", "Acorn Labs", -1_000, "owes")] })} />
</Story>
<Story asChild name="WhoCanBePaid read only">
  <WhoCanBePaid
    {onback}
    {onagain}
    view={who({ ready: canBePaid.map(one => ({ ...one, ask: false })) }, { opens: false, holds: false })}
    tab="ready"
  />
</Story>
<Story asChild name="WhoCanBePaid no month is final">
  <WhoCanBePaid
    {onback}
    {onagain}
    view={who({ cant: [], small: [], held: [], ready: [], gone: [] }, { month: null, next: "2026-11" })}
  />
</Story>

<Story asChild name="PaymentPage an extra"><PaymentPage {onback} view={payment()} /></Story>
<Story asChild name="PaymentPage an extra with tax">
  <PaymentPage
    {onback}
    view={payment({
      tax: 41,
      ruken: 124,
      studio: { id: long("marsh"), name: "Marsh Co.", cents: 290, month: "2026-12" },
    })}
  />
</Story>
<Story asChild name="PaymentPage a dispute to answer">
  <PaymentPage {onback} view={payment({ dispute: { id: "one", state: "open", by: "2026-12-20T18:00:00Z" } })} />
</Story>
<Story asChild name="PaymentPage a dispute that was won">
  <PaymentPage {onback} view={payment({ dispute: { id: "one", state: "won", by: "2026-12-20T18:00:00Z" } })} />
</Story>
<Story asChild name="PaymentPage a dispute that was lost">
  <PaymentPage
    {onback}
    view={payment({
      dispute: { id: "one", state: "lost", by: "2026-12-20T18:00:00Z" },
      back: { kind: "dispute", at: "2026-12-10T17:00:00Z", month: "2026-12", studio: 319 },
    })}
  />
</Story>
<Story asChild name="PaymentPage a membership">
  <PaymentPage {onback} view={payment({ ...ofMember, studio: null, pool: 470 })} />
</Story>
<Story asChild name="PaymentPage a membership somebody brought">
  <PaymentPage {onback} view={payment(ofMember)} />
</Story>
<Story asChild name="PaymentPage a membership that went back">
  <PaymentPage
    {onback}
    view={payment({ ...ofMember, back: { kind: "refund", at: "2026-12-10T17:00:00Z", month: "2026-12", studio: 100 } })}
  />
</Story>
<Story asChild name="PaymentPage a year put aside">
  <PaymentPage
    {onback}
    view={payment({ ...ofMember, cents: 9_999, fee: 320, ruken: 4_839, pool: 4_840, studio: null, aside: true })}
  />
</Story>
<Story asChild name="PaymentPage the buyer left"><PaymentPage {onback} view={payment({ buyer: null })} /></Story>
<Story asChild name="PaymentPage read only"><PaymentPage {onback} view={payment({ opens: false })} /></Story>
<Story asChild name="PaymentPage a dispute read only">
  <PaymentPage
    {onback}
    view={payment({
      dispute: { id: "one", state: "open", by: "2026-12-20T18:00:00Z" },
      buyer: { id: null, name: "tomtom" },
      opens: false,
    })}
  />
</Story>
<Story asChild name="PaymentPage a membership with a dispute">
  <PaymentPage
    {onback}
    view={payment({ ...ofMember, dispute: { id: "one", state: "answered", by: "2026-12-20T18:00:00Z" } })}
  />
</Story>
<Story asChild name="PaymentPage asking why"><PaymentPage {onback} view={payment()} sample={{ why: "money" }} /></Story>
<Story asChild name="PaymentPage asking why fails">
  <PaymentPage
    {onback}
    view={payment()}
    sample={{ why: "money", says: "That didn't work. Nothing changed. Try again." }}
  />
</Story>
<Story asChild name="PaymentPage after the why">
  <PaymentPage
    {onback}
    view={payment()}
    sample={{ why: "money", whose: { name: "tomtom", href: "/staff/accounts/" + long("tomtom") } }}
  />
</Story>
