import { afterEach, beforeEach, describe, expect, it, spyOn, type Mock } from "bun:test";
import {
  keyReadsMoney,
  MONEY_SINCE,
  moneyOn,
  payoutsOf,
  takingsOf,
  taxFormsOf,
} from "../../../src/features/money/adapters.ts";
import { readPayouts, readTakings, readTaxForms } from "../../../src/features/money/answers.ts";
import { toMonth } from "../../../src/features/money/calendar.ts";
import { fakePayouts } from "../../../src/features/money/fake-payouts.ts";
import { fakeTakings } from "../../../src/features/money/fake-takings.ts";
import { fakeTaxForms } from "../../../src/features/money/fake-tax.ts";
import { NoAnswer } from "../../../src/features/money/store/incoming.ts";
import type { Payouts, Takings, TaxForms, Way } from "../../../src/features/money/ports.ts";
import type { FakeRows } from "../../../src/features/money/store/fake-rows.ts";

type Row = NonNullable<Awaited<ReturnType<FakeRows["payout"]>>>;
const rootOf = (production: boolean) => ({
  auth: { production, secret: "synthetic", baseURL: "https://example.test" },
});

describe("in production", () => {
  const root = rootOf(true),
    takings = takingsOf(root),
    payouts = payoutsOf(root),
    taxForms = taxFormsOf(root);

  it("is off, and every question to a provider throws", async () => {
    expect([takings.name, payouts.name, taxForms.name, moneyOn(root)]).toEqual(["off", "off", "off", false]);
    for (const ask of [
      () => takings.costs({ id: "one", cents: 499 }),
      () => takings.disputes(new Date(0)),
      () => takings.answer("one", { giveBack: true }),
      () => takings.report(toMonth("2027-03")),
      () => payouts.bankForm("one", "/"),
      () => payouts.person("one"),
      () => payouts.held(),
      () => payouts.find("one"),
      () => payouts.send({ key: "one", person: "one", to: { bank: "fake-bank" }, cents: 499 }),
      () => taxForms.form("one", "us", "/"),
      () => taxForms.state("one"),
    ])
      await expect(ask()).rejects.toThrow("Money is off");
  });
});

it("reads money for a computer only when it was let in since money opened", () => {
  const production = rootOf(true),
    since = "2027-06-01T15:00:00Z",
    before = new Date("2027-06-01T14:59:59Z"),
    after = new Date(since);
  expect([before, after].map(at => keyReadsMoney(production, at, since, true))).toEqual([false, true]);
  // On, and nobody said since when: no computer reads any.
  expect(keyReadsMoney(production, after, null, true)).toBe(false);
  // While nobody is paid there is no amount to read, and in a preview nobody real is there.
  expect([keyReadsMoney(production, before, null, false), keyReadsMoney(rootOf(false), before, since)]).toEqual([
    true,
    true,
  ]);
  // The commit that turns money on says since when.
  expect(moneyOn(production)).toBe(MONEY_SINCE !== null);
});

it("is the fakes everywhere else", () => {
  const root = rootOf(false);
  expect([takingsOf(root).name, payoutsOf(root).name, taxFormsOf(root).name, moneyOn(root)]).toEqual([
    "fake",
    "fake",
    "fake",
    true,
  ]);
});

describe("the fake for money that came in", () => {
  it.each([
    [99, 33],
    [499, 44],
    [999, 59],
    [1, 30],
  ])("keeps 2.9% to the nearest cent and 30 cents of %i", async (cents, feeCents) => {
    expect(await fakeTakings({ between: async () => [] }).costs({ id: "one", cents })).toEqual({
      feeCents,
      taxCents: 0,
      refundFeeCents: 0,
    });
  });

  it("reports a month from its first moment in Chicago to the next one's", async () => {
    const asked: string[][] = [],
      takings = fakeTakings({
        between: async (from, to) => {
          asked.push([from.toISOString(), to.toISOString()]);
          return [];
        },
      });
    for (const month of ["2027-03", "2027-12"]) await takings.report(toMonth(month));
    // The clocks change on 14 March 2027.
    expect(asked).toEqual([
      ["2027-03-01T06:00:00.000Z", "2027-04-01T05:00:00.000Z"],
      ["2027-12-01T06:00:00.000Z", "2028-01-01T06:00:00.000Z"],
    ]);
  });
});

describe("the fake for money going out", () => {
  const solana = (end: string): Way => ({ usdc: "So1anaWa11et" + end, network: "solana" });
  const fake = (row: Row | null, held = 0) =>
    fakePayouts({
      payout: async () => row,
      held: async () => held,
      person: async () => ({ check: "passed", tax: "done", bank: null }),
    });
  const send = (to: Way, sends = 1) =>
    fake({ state: "sending", sends, to }).send({ key: "k", person: "p", to, cents: 100 });
  const find = (to: Way | null, state: Row["state"]) => fake({ state, sends: 2, to }).find("k");

  /** What each story answers to a first and a second try, and to a look at each state a payout can be in then. */
  const stories: [
    story: string,
    end: string,
    first: string,
    second: string,
    looks: Partial<Record<Row["state"], string>>,
  ][] = [
    ["paid", "1ana", "sent", "sent", { sending: "paid", sent: "paid", paid: "paid" }],
    ["refused", "dead", "refused", "refused", { sending: "none", failed: "none" }],
    ["unsure", "fade", "unsure", "sent", { sending: "none", sent: "paid", paid: "paid" }],
    ["seen", "feed", "seen", "seen", { sending: "none", paid: "none" }],
    ["back-early", "bead", "sent", "sent", { sending: "returned", sent: "returned", returned: "returned" }],
    ["back-late", "cafe", "sent", "sent", { sending: "paid", sent: "paid", paid: "returned", returned: "returned" }],
    ["failed-late", "deaf", "sent", "sent", { sending: "paid", sent: "paid", paid: "failed", returned: "failed" }],
    ["stuck", "beef", "sent", "sent", { sending: "stuck", sent: "stuck", paid: "stuck" }],
  ];
  it.each(stories)(
    "tells the story of one that is %s, to a bank and to a wallet",
    async (story, end, first, second, looks) => {
      for (const [to, fault] of [
        [{ bank: "fake-bank:" + story }, "bank"],
        [solana(end), "wallet"],
      ] as const) {
        const answers = [await send(to, 1), await send(to, 3)];
        expect(answers.map(answer => Object.keys(answer)[0])).toEqual([first, second]);
        if (story === "refused") expect(answers[0]).toEqual({ refused: fault });
        for (const [state, says] of Object.entries(looks)) {
          const found = await find(to, state as Row["state"]);
          if (says === "none") expect(found, state).toEqual({ none: true });
          else
            expect(found, state).toEqual({
              id: "fake:payout:k",
              status: says as "paid",
              feeCents: 25,
              ...(says !== "paid" && { reason: fault }),
            });
        }
      }
    },
  );

  it("gives a payout one id, whether it is sent or found", async () => {
    expect(await send(solana("1ana"))).toEqual({ sent: "fake:payout:k" });
    expect(await find(null, "sent")).toMatchObject({ id: "fake:payout:k", status: "paid" });
  });

  it("has never seen one that was not sent", async () => {
    for (const state of ["ready", "left_out"] as const)
      expect(await find({ bank: "fake-bank" }, state)).toEqual({ none: true });
    expect(await fake(null).find("k")).toEqual({ none: true });
  });

  it("holds what the ledger says, and is owed what it is short", async () => {
    expect(await fake(null, 10310).held()).toEqual({ readyCents: 10310, comingCents: 0, owedCents: 0 });
    expect(await fake(null, -44).held()).toEqual({ readyCents: 0, comingCents: 0, owedCents: 44 });
  });

  it("sends people to the test form and back", async () => {
    const rows = { person: async () => ({ check: "none" as const, tax: "fix" as const, bank: null }) };
    expect(await fake(null).bankForm("p", "/studio/money/pay?a=1&b=2")).toEqual({
      url: "/studio/money/pay/test-form?form=bank&back=%2Fstudio%2Fmoney%2Fpay%3Fa%3D1%26b%3D2",
    });
    expect(await fakeTaxForms(rows).form("p", "other", "/")).toEqual({
      url: "/studio/money/pay/test-form?form=tax&where=other&back=%2F",
    });
    expect(await fakeTaxForms(rows).state("p")).toEqual({ state: "fix" });
    expect(await fake(null).person("p")).toEqual({ check: "passed", bank: null });
  });
});

describe("an answer from outside", () => {
  let logged: Mock<typeof console.error>;
  beforeEach(() => {
    logged = spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    logged.mockRestore();
  });

  /** Ports that answer `value` to everything, whatever it is, or throw it when it is an error. */
  function answering(value: unknown) {
    const say = async () => {
      if (value instanceof Error) throw value;
      return value as never;
    };
    return {
      takings: readTakings({ name: "coinflow", costs: say, disputes: say, answer: say, report: say } satisfies Takings),
      payouts: readPayouts({
        name: "coinflow",
        bankForm: say,
        person: say,
        held: say,
        send: say,
        find: say,
      } satisfies Payouts),
      taxForms: readTaxForms({ name: "fake", form: say, state: say } satisfies TaxForms),
    };
  }
  const payout = { key: "secret-key", person: "secret-person", to: { bank: "secret-token" }, cents: 35304 };
  const asks = (value: unknown) => {
    const { takings, payouts, taxForms } = answering(value);
    return {
      costs: () => takings.costs({ id: "one", cents: 499 }),
      disputes: () => takings.disputes(new Date(0)),
      answer: () => takings.answer("one", { fight: "They played it." }),
      report: () => takings.report(toMonth("2027-03")),
      bankForm: () => payouts.bankForm("one", "/"),
      person: () => payouts.person("one"),
      held: () => payouts.held(),
      send: () => payouts.send(payout),
      find: () => payouts.find("one"),
      form: () => taxForms.form("one", "us", "/"),
      state: () => taxForms.state("one"),
    };
  };
  const down = { down: true },
    NOT_KNOWN: Record<keyof ReturnType<typeof asks>, unknown> = {
      costs: NoAnswer,
      disputes: down,
      answer: "unsure",
      report: down,
      bankForm: down,
      person: down,
      held: down,
      send: { unsure: true },
      find: down,
      form: down,
      state: down,
    };

  /** What a call answers, or what kind of error it throws. */
  const answerOf = (ask: () => Promise<unknown>) => ask().catch((error: Error) => error.constructor);

  it.each([
    ["an error", new Error("secret-token")],
    ["nothing", undefined],
    ["a page of HTML", "<html>"],
    ["an empty object", {}],
    ["a word no port has", { status: "completed", id: "one" }],
  ])("is not known when it is %s", async (_, value) => {
    for (const [call, ask] of Object.entries(asks(value)))
      expect(await answerOf(ask), call).toEqual(NOT_KNOWN[call as keyof typeof NOT_KNOWN] as never);
    expect(logged).toHaveBeenCalledTimes(Object.keys(NOT_KNOWN).length);
    expect(JSON.stringify(logged.mock.calls)).not.toMatch(/secret|35304/);
  });

  it.each([
    ["costs", { feeCents: 44.5, taxCents: 0 }],
    ["costs", { feeCents: -1, taxCents: 0 }],
    ["costs", { feeCents: "44", taxCents: 0 }],
    ["costs", { feeCents: Number.MAX_SAFE_INTEGER + 1, taxCents: 0 }],
    [
      "report",
      [
        { id: "one", kind: "payment", cents: 499 },
        { id: "", kind: "payment", cents: 499 },
      ],
    ],
    ["held", { readyCents: 100, comingCents: 0 }],
    ["send", { sent: "one", refused: "bank" }],
    ["send", { sent: "" }],
    ["send", { refused: "maybe" }],
    ["find", { id: "one", status: "paid", none: true }],
    ["find", { none: false }],
    ["person", { check: "passed", bank: { token: "t", last4: "123456789", country: "US" } }],
    // Only the fake sends people to a page of ours, and nobody is sent anywhere without https.
    ["bankForm", { url: "http://example.test" }],
    ["bankForm", { url: "/studio/money/pay/test-form" }],
    ["bankForm", { url: "javascript:alert(1)" }],
    ["bankForm", { url: "" }],
    ["form", { url: "http://example.test" }],
    ["form", { url: "//example.test" }],
    ["form", { url: "/\\example.test" }],
    ["form", { url: "/\t/example.test" }],
  ] as const)("is not known when %s gets %j", async (call, value) => {
    expect(await answerOf(asks(value)[call])).toEqual(NOT_KNOWN[call] as never);
  });

  it("passes on the disputes it can read, and says where one can't be", async () => {
    const one = {
      id: "secret-one",
      paymentId: "p",
      cents: 499,
      feeCents: 1500,
      reason: "fraud",
      openedAt: new Date(0),
      respondBy: new Date(1),
      state: "open",
    };
    const two = { ...one, id: "secret-two" },
      strange = { ...one, state: "escalated" };
    expect(await asks([one, strange, two, null]).disputes()).toEqual([
      one,
      { unread: true },
      two,
      { unread: true },
    ] as never);
    expect(logged.mock.calls).toEqual([["Disputes the provider sent that can't be read: 2 of 4"]]);
    expect(await asks([strange]).disputes()).toEqual(down as never);
  });

  it.each([
    ["costs", { feeCents: 44, taxCents: 0 }],
    ["costs", { feeCents: 44, taxCents: 3, refundFeeCents: 0 }],
    ["costs", { wait: true }],
    ["answer", "too-late"],
    [
      "disputes",
      [
        {
          id: "d",
          paymentId: "p",
          cents: 499,
          feeCents: 1500,
          reason: "fraud",
          openedAt: new Date(0),
          respondBy: new Date(1),
          state: "open",
        },
      ],
    ],
    ["disputes", []],
    ["report", [{ id: "one", kind: "refund", cents: 999 }]],
    ["bankForm", { url: "https://example.test" }],
    ["form", { url: "https://example.test" }],
    ["form", { url: "/studio/money/pay/test-form?form=tax&back=%2F" }],
    ["person", { check: "waiting", bank: null }],
    ["held", { readyCents: 0, comingCents: 5, owedCents: 1 }],
    ["send", { sent: "one" }],
    ["send", { short: true }],
    ["send", { seen: true }],
    ["send", { refused: "wallet" }],
    ["find", { id: "one", status: "stuck", reason: "bank", feeCents: 25 }],
    ["find", { id: "one", status: "sent" }],
    ["find", { none: true }],
    ["state", { state: "done" }],
  ] as const)("is passed on when %s gets %j", async (call, value) => {
    expect(await asks(value)[call]()).toEqual(value as never);
    expect(logged).not.toHaveBeenCalled();
  });
});
