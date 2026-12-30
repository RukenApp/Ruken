<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import type {
    Fans,
    MoneyPage as Page,
    OwnPay,
    StudioMoney,
    StudioSharer,
    WayEnd,
  } from "../features/money/money.browser.ts";
  import { MoneyPage, StudioHome } from "../features/studio/studio.browser.ts";

  const { Story } = defineMeta({ title: "Studio/Money" });
  const visit = () => undefined,
    LONG = "The Wonderfully Long Pixel Fern Workshop";
  const month = (text: string) => text as StudioMoney["open"][number]["month"];
  const bank: WayEnd = { kind: "bank", last4: "4410" },
    wallet: WayEnd = { kind: "usdc", last4: "3fA9" };
  const you: StudioSharer = { name: "Mia", you: true, percent: 60, next: 60, asked: null },
    leo: StudioSharer = { name: "Leo", you: false, percent: 40, next: 40, asked: null };
  const shares: NonNullable<StudioMoney["shares"]> = {
    name: "Pixel Fern",
    handle: "pixelfern",
    yours: true,
    friends: false,
    page: "/@pixelfern/money",
    people: [you, leo],
    from: null,
    ask: null,
    ended: false,
  };
  const fern: StudioMoney = {
    name: "Pixel Fern",
    yours: true,
    open: [{ month: month("2026-12"), cents: 21460, final: "2027-01-10" }],
    year: { cents: 256855, upTo: month("2026-11") },
    statements: [
      { id: "nov", month: month("2026-11"), cents: 58840, mine: "final", paidOn: null },
      { id: "oct", month: month("2026-10"), cents: 48895, mine: "paid", paidOn: "2026-11-16" },
      { id: "sep", month: month("2026-09"), cents: 41230, mine: "paid", paidOn: "2026-10-15" },
      { id: "aug", month: month("2026-08"), cents: -500, mine: "final", paidOn: null },
    ],
    shares,
    waits: [null, null],
  };
  const ready: OwnPay = {
    state: "ready",
    cents: 35304,
    way: bank,
    coming: "2026-12-15",
    overdue: false,
    days: { next: "2026-12-15", after: "2027-01-15" },
    last: null,
    refusedOn: null,
    onlyWay: true,
    unchecked: false,
    fixTax: false,
    taxDone: true,
    held: [],
    fake: [],
  };
  const base: Page = {
    asks: [],
    studios: [fern],
    pay: ready,
    under18: false,
    leastCents: 2500,
    paused: false,
    late: null,
    missing: [],
  };
  const waits = (state: OwnPay["state"], more: Partial<OwnPay> = {}): Page => ({
    ...base,
    pay: { ...ready, state, coming: null, ...more },
  });
  const alone: StudioMoney = {
    ...fern,
    year: null,
    statements: [],
    open: [{ month: month("2026-12"), cents: 0, final: "2027-01-10" }],
    shares: { ...shares, people: [{ ...you, percent: 100, next: 100 }] },
    waits: [null],
  };
  const nothing: Page = { ...waits("nothing", { cents: 0, way: null, taxDone: false }), studios: [alone] };
  const asks: Page["asks"] = [{ id: "a".repeat(24), asker: "Kite Loft", handle: "kiteloft", answer: null }],
    held = [{ id: "held", cents: 41200, says: "plays" as const }],
    fake = [{ id: "fake", cents: 41200, month: month("2026-11") }];
  const ten = [
    "Mia",
    "Bartholomew Featherstonehaugh-Quinn",
    "Cleo",
    "Dorian",
    "Esme",
    "Florian",
    "Greta",
    "Hugo",
    "Ines",
    "Wilhelmina Vandenberghe-Okonkwo-Lee-Hart",
  ].map((name, i): StudioSharer => ({ name, you: !i, percent: 10, next: 10, asked: null }));
  const long: StudioMoney = {
    ...fern,
    name: LONG,
    yours: false,
    year: { cents: 120_000_000, upTo: month("2026-11") },
    statements: fern.statements.map(one => ({ ...one, id: one.id + "2", cents: 10_000_000 })),
    shares: { ...shares, name: LONG, handle: "longfern", yours: false, people: ten },
    waits: ten.map((_, i) => (i % 3 === 1 ? "no-way" : i % 3 === 2 ? "waits" : null)),
  };
  const pay = "/studio/money/pay";
  const none: Fans = { studio: "Pixel Fern", handle: "pixelfern", count: 0, months: [], ends: null, ended: 0 },
    fans: Fans = { ...none, count: 4, months: [{ month: month("2026-11"), cents: 880 }], ends: "2027-08-04" };
</script>

<Story asChild name="nothing yet"><MoneyPage {visit} page={nothing} /></Story>
<Story asChild name="nothing yet, with a way to add a bank"><MoneyPage {visit} {pay} page={nothing} /></Story>
<Story asChild name="nothing yet, with a bank">
  <MoneyPage {visit} {pay} open page={{ ...nothing, pay: { ...nothing.pay!, way: bank, taxDone: true } }} />
</Story>
<Story asChild name="off">
  <MoneyPage {visit} {pay} page={{ ...nothing, pay: { ...nothing.pay!, state: "off" } }} />
</Story>
<Story asChild name="off, with shares and an ask">
  <MoneyPage
    {visit}
    open
    page={{
      ...nothing,
      asks,
      studios: [{ ...fern, year: null, statements: [], open: alone.open }],
      pay: { ...nothing.pay!, state: "off" },
    }}
  />
</Story>
<Story asChild name="failed"><MoneyPage {visit} page={null} /></Story>
<Story asChild name="only an ask"><MoneyPage {visit} page={{ ...base, asks, studios: [], pay: null }} /></Story>
<Story asChild name="only an ask, answered">
  <MoneyPage {visit} page={{ ...base, asks: [{ ...asks[0]!, answer: "yes" }], studios: [], pay: null }} />
</Story>
<Story asChild name="asks, one of them answered">
  <MoneyPage
    {visit}
    {pay}
    page={{ ...base, asks: [...asks, { id: "b".repeat(24), asker: "Moss Works", handle: "mossworks", answer: "yes" }] }}
  />
</Story>
<Story asChild name="coming"><MoneyPage {visit} {pay} open page={{ ...base, asks }} /></Story>
<Story asChild name="coming on another day than the 15th">
  <MoneyPage {visit} {pay} page={{ ...base, pay: { ...ready, coming: "2026-11-16" } }} />
</Story>
<Story asChild name="paid">
  <MoneyPage
    {visit}
    {pay}
    page={waits("nothing", { cents: 0, last: { cents: 35304, on: "2026-12-15", arrived: true, way: bank } })}
  />
</Story>
<Story asChild name="sent, and not there after its payday">
  <MoneyPage
    {visit}
    {pay}
    page={waits("nothing", { cents: 0, last: { cents: 35304, on: null, arrived: false, way: bank } })}
  />
</Story>
<Story asChild name="paid, but for a part that is held">
  <MoneyPage
    {visit}
    {pay}
    page={{
      ...waits("nothing", { cents: 0, held, last: { cents: 35304, on: "2026-12-15", arrived: true, way: bank } }),
      studios: [
        { ...fern, statements: fern.statements.map((one, i) => (i ? one : { ...one, mine: "part" as const })) },
      ],
    }}
  />
</Story>
<Story asChild name="paused"><MoneyPage {visit} {pay} page={{ ...waits("ready"), paused: true }} /></Story>
<Story asChild name="late">
  <MoneyPage
    {visit}
    {pay}
    page={{
      ...waits("ready"),
      late: month("2026-11"),
      studios: [{ ...fern, open: [...fern.open, { month: month("2026-11"), cents: 58840, final: null }] }],
    }}
  />
</Story>
<Story asChild name="payday is late">
  <MoneyPage
    {visit}
    {pay}
    page={waits("ready", { overdue: true, days: { next: "2027-01-15", after: "2027-02-16" } })}
  />
</Story>
<Story asChild name="payday was stopped">
  <MoneyPage
    {visit}
    {pay}
    page={{
      ...base,
      pay: { ...ready, overdue: true, coming: "2027-01-15", days: { next: "2027-01-15", after: "2027-02-16" } },
    }}
  />
</Story>
<Story asChild name="paid, but for a part that went back">
  <MoneyPage
    {visit}
    {pay}
    page={{
      ...waits("nothing", { cents: 0, fake, last: { cents: 35304, on: "2026-12-15", arrived: true, way: bank } }),
      studios: [
        { ...fern, statements: fern.statements.map((one, i) => (i ? one : { ...one, mine: "fake" as const })) },
      ],
    }}
  />
</Story>
<Story asChild name="one statement is missing">
  <MoneyPage {visit} {pay} page={{ ...base, missing: ["dec"], studios: [{ ...fern, year: null }] }} />
</Story>
<Story asChild name="held"><MoneyPage {visit} {pay} page={{ ...base, pay: { ...ready, held } }} /></Story>
<Story asChild name="suspended"><MoneyPage {visit} {pay} page={waits("suspended")} /></Story>
<Story asChild name="in-flight"><MoneyPage {visit} {pay} page={waits("in-flight")} /></Story>
<Story asChild name="owes"><MoneyPage {visit} {pay} page={waits("owes", { cents: -362 })} /></Story>
<Story asChild name="held, and you can ask">
  <MoneyPage
    {visit}
    {pay}
    page={{
      ...base,
      pay: { ...ready, held: [{ ...held[0]!, ask: { statement: "nov", mayAsk: true, questions: [] } }] },
    }}
  />
</Story>
<Story asChild name="held, asked and answered">
  <MoneyPage
    {visit}
    {pay}
    page={{
      ...base,
      pay: {
        ...ready,
        held: [
          {
            ...held[0]!,
            ask: {
              statement: "nov",
              mayAsk: true,
              questions: [
                {
                  line: "held:held",
                  says: "Which plays?",
                  answer: "Forty accounts played it from one computer on November 3.",
                  answeredOn: "2026-12-14",
                },
                { line: "held:held", says: "When will you know?", answer: null, answeredOn: null },
              ],
            },
          },
        ],
      },
    }}
  />
</Story>
<Story asChild name="held, too late to ask">
  <MoneyPage
    {visit}
    {pay}
    page={{
      ...base,
      pay: { ...ready, held: [{ ...held[0]!, ask: { statement: "nov", mayAsk: false, questions: [] } }] },
    }}
  />
</Story>
<Story asChild name="under-18">
  <MoneyPage {visit} {pay} page={{ ...waits("under-18", { way: null, days: null, held }), under18: true }} />
</Story>
<Story asChild name="suspended, nothing yet">
  <MoneyPage {visit} {pay} page={{ ...nothing, pay: { ...nothing.pay!, state: "suspended" } }} />
</Story>
<Story asChild name="under-18, while payday is paused">
  <MoneyPage {visit} {pay} page={{ ...waits("under-18", { way: null, days: null }), under18: true, paused: true }} />
</Story>
<Story asChild name="under-18, nothing yet">
  <MoneyPage {visit} {pay} page={{ ...nothing, pay: { ...nothing.pay!, days: null }, under18: true }} />
</Story>
<Story asChild name="no-way"><MoneyPage {visit} {pay} page={waits("no-way", { way: null })} /></Story>
<Story asChild name="no-way, before there is a page to add a bank">
  <MoneyPage {visit} page={waits("no-way", { way: null })} />
</Story>
<Story asChild name="bank-no"><MoneyPage {visit} {pay} page={waits("bank-no", { refusedOn: "2026-12-15" })} /></Story>
<Story asChild name="bank-no, a wallet">
  <MoneyPage {visit} {pay} page={waits("bank-no", { refusedOn: "2026-12-15", way: wallet })} />
</Story>
<Story asChild name="confirm">
  <MoneyPage {visit} {pay} page={waits("confirm", { way: wallet, onlyWay: false })} />
</Story>
<Story asChild name="checking"><MoneyPage {visit} {pay} page={waits("checking")} /></Story>
<Story asChild name="check-no"><MoneyPage {visit} {pay} page={waits("check-no")} /></Story>
<Story asChild name="check-no, never checked">
  <MoneyPage {visit} {pay} page={waits("check-no", { unchecked: true })} />
</Story>
<Story asChild name="tax"><MoneyPage {visit} {pay} page={waits("tax", { taxDone: false })} /></Story>
<Story asChild name="tax, needs fixing">
  <MoneyPage {visit} {pay} page={waits("tax", { fixTax: true, taxDone: false })} />
</Story>
<Story asChild name="next-time"><MoneyPage {visit} {pay} page={waits("next-time")} /></Story>
<Story asChild name="next-time, while a statement is late">
  <MoneyPage
    {visit}
    {pay}
    page={{ ...waits("next-time", { days: { next: "2026-12-15", after: null } }), late: month("2026-11") }}
  />
</Story>
<Story asChild name="pay-no"><MoneyPage {visit} {pay} page={waits("pay-no")} /></Story>
<Story asChild name="small"><MoneyPage {visit} {pay} page={waits("small", { cents: 1900 })} /></Story>
<Story asChild name="shares asked">
  <MoneyPage
    {visit}
    {pay}
    open
    page={{
      ...base,
      studios: [
        {
          ...fern,
          shares: {
            ...shares,
            people: [
              { ...you, asked: 50 },
              { ...leo, asked: 40 },
              { name: "Sam", you: false, percent: 0, next: 0, asked: 10 },
            ],
            ask: { id: "c".repeat(24), waitsFor: ["Leo", "Sam"], stuck: false },
          },
          waits: [null, null, null],
        },
      ],
    }}
  />
</Story>
<Story asChild name="shares that start next month">
  <MoneyPage
    {visit}
    {pay}
    page={{
      ...base,
      studios: [
        {
          ...fern,
          shares: {
            ...shares,
            people: [{ ...you, next: 50 }, leo, { name: "Sam", you: false, percent: 0, next: 10, asked: null }],
            from: month("2027-01"),
          },
          waits: [null, "no-way", null],
        },
      ],
    }}
  />
</Story>
<Story asChild name="two studios, long names and ten people">
  <MoneyPage {visit} {pay} page={{ ...base, pay: { ...ready, cents: 10_000_000 }, studios: [fern, long] }} />
</Story>
<Story asChild name="nothing yet, with a link for fans"><MoneyPage {visit} {pay} fans={none} page={nothing} /></Story>
<Story asChild name="with fans"><MoneyPage {visit} {pay} open {fans} page={base} /></Story>
<Story asChild name="with fans, and a share in someone else's studio">
  <MoneyPage {visit} {pay} {fans} page={{ ...base, studios: [fern, { ...long, name: "Kite Loft" }] }} />
</Story>
<Story asChild name="the Studio's home">
  <StudioHome {visit} count={3} name="Pixel Fern" money={{ title: "Money", line: "December so far: $214.60" }} />
</Story>
<Story asChild name="the Studio's home, for someone an ask names">
  <StudioHome {visit} count={0} money={{ title: "Money", line: "Shares wait for your answer" }} />
</Story>
