<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import type { StatementPage as Page } from "../features/money/money.browser.ts";
  import { StatementPage } from "../features/studio/studio.browser.ts";

  const { Story } = defineMeta({ title: "Studio/Statement" });
  type Person = Page["people"][number];
  const month = (text: string) => text as Page["month"],
    LONG = "The Wonderfully Long Pixel Fern Workshop";
  const mia: Person = {
    key: "person:0",
    name: "Mia",
    you: true,
    percent: 60,
    cents: 35304,
    way: { kind: "bank", last4: "4410" },
    mine: null,
    waits: null,
  };
  const leo: Person = {
    key: "person:1",
    name: "Leo",
    you: false,
    percent: 40,
    cents: 23536,
    way: null,
    mine: null,
    waits: "no-way",
  };
  const november: Page = {
    id: "nov",
    month: month("2026-11"),
    studio: "Pixel Fern",
    finalOn: "2026-12-10",
    paid: null,
    coming: "2026-12-15",
    overdue: false,
    cents: 58840,
    fake: 0,
    people: [mia, leo],
    mayAsk: true,
    questions: [],
    lines: [
      { key: "sales:one", cents: 64000, sales: 64, game: "Moss Garden" },
      { key: "fees:one", cents: -4000, game: "Moss Garden" },
      { key: "ruken:one", cents: -18000, game: "Moss Garden", percents: [30] },
      { key: "pool:one", cents: 15960, seconds: 4_464_000, game: "Moss Garden" },
      { key: "fans", cents: 880, fans: 4 },
    ],
  };
  const waits: Page = {
    ...november,
    coming: null,
    people: [
      { ...mia, way: null, mine: "waits" },
      { ...leo, waits: "waits" },
    ],
  };
  const below: Page = {
    ...november,
    coming: null,
    cents: -1500,
    people: [{ ...mia, percent: 100, cents: -1500, way: null }],
    lines: [
      {
        key: "fix:one",
        cents: -1000,
        says: "We paid you for a sale in August that was only a test.",
        aboutPeriod: month("2026-08"),
      },
      { key: "dispute:one", cents: -1100, game: "Moss Garden" },
      { key: "dispute-back:one", cents: 1100, game: "Moss Garden" },
      { key: "fan-back:one", cents: -500 },
    ],
  };
  const long: Page = {
    ...november,
    studio: LONG,
    cents: 117_680_000,
    lines: [
      ...november.lines.map(line => (line.percents ? { ...line, percents: [30, 25] } : line)),
      ...november.lines
        .filter(line => line.game)
        .map(line => ({
          ...line,
          key: line.key + "2",
          cents: line.cents * 2000,
          game: "Bartholomew's Endless Underwater Railway Station",
        })),
    ],
    people: [
      "Mia",
      "Bartholomew Featherstonehaugh-Quinn",
      "Cleo",
      "Dorian",
      "Esme",
      "Florian",
      "Greta",
      "Hugo",
      null,
      "Wilhelmina Vandenberghe-Okonkwo-Lee-Hart",
    ].map((name, i): Person => ({
      key: "person:" + i,
      name,
      you: !i,
      percent: 10,
      cents: 11_768_000,
      way: i ? null : mia.way,
      mine: null,
      waits: i % 3 === 1 ? "no-way" : i % 3 === 2 ? "waits" : null,
    })),
  };
  const waiting = { line: "fees:one", says: "Why is this so much?", answer: null, answeredOn: null };
  const answered = {
    line: "person:0",
    says: "Is this before my tax?\nI thought it was after.",
    answer: "It's before your own tax. We never take tax out of your share.",
    answeredOn: "2026-12-14",
  };
</script>

<Story asChild name="coming"><StatementPage statement={november} /></Story>
<Story asChild name="paid"><StatementPage statement={{ ...november, coming: null, paid: "2026-12-16" }} /></Story>
<Story asChild name="paid to a wallet">
  <StatementPage
    statement={{
      ...november,
      coming: null,
      paid: "2026-12-15",
      people: [
        { ...mia, way: { kind: "usdc", last4: "3fA9" } },
        { ...leo, waits: null },
      ],
    }}
  />
</Story>
<Story asChild name="payday is late">
  <StatementPage statement={{ ...november, coming: null, overdue: true, people: [{ ...mia, way: null }, leo] }} />
</Story>
<Story asChild name="your share waits"><StatementPage statement={waits} /></Story>
<Story asChild name="part of your share waits">
  <StatementPage
    statement={{ ...november, coming: null, paid: "2026-12-15", people: [{ ...mia, mine: "part" }, leo] }}
  />
</Story>
<Story asChild name="part of your share went back">
  <StatementPage statement={{ ...november, coming: null, paid: "2026-12-15", fake: 10000 }} />
</Story>
<Story asChild name="all of your share went back">
  <StatementPage statement={{ ...november, coming: null, fake: 35304, people: [{ ...mia, way: null }, leo] }} />
</Story>
<Story asChild name="below zero, with a fix"><StatementPage statement={below} /></Story>
<Story asChild name="two games, long names and ten people"><StatementPage statement={long} /></Story>
<Story asChild name="saving"><StatementPage statement={november} sample="saved" /></Story>
<Story asChild name="didn't save"><StatementPage statement={november} sample="failed" /></Story>
<Story asChild name="asked and answered">
  <StatementPage statement={{ ...november, questions: [waiting, answered] }} />
</Story>
<Story asChild name="asked again">
  <StatementPage statement={{ ...november, questions: [answered, { ...waiting, line: "person:0" }] }} />
</Story>
<Story asChild name="asked about held money">
  <StatementPage
    statement={{
      ...november,
      questions: [
        {
          ...answered,
          line: "held:one",
          says: "Which plays?",
          answer: "Forty accounts played it from one computer on November 3.",
        },
      ],
    }}
  />
</Story>
<Story asChild name="too late to ask">
  <StatementPage statement={{ ...november, mayAsk: false, questions: [answered] }} />
</Story>
<Story asChild name="failed"><StatementPage statement={null} /></Story>
