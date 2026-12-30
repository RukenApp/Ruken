<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { toMonth, type EarnedMonth as Month, type EarnedPage as Page } from "../features/money/money.browser.ts";
  import { EarnedMonth, EarnedPage } from "../features/studio/studio.browser.ts";

  const { Story } = defineMeta({ title: "Studio/What you earned" });
  const november = toMonth("2026-11"),
    october = toMonth("2026-10");
  const statement: Month = {
    id: "a".repeat(24),
    month: november,
    cents: 2317,
    paid: null,
    finalOn: "2026-12-10",
    holds: [],
    mayAsk: true,
    questions: [],
    lines: [
      { key: "clips:fern:moss", game: "Moss Runner", studio: "Pixel Fern", source: "clips", players: 11, cents: 1907 },
      {
        key: "streams:marsh:coin",
        game: "Coin Hill",
        studio: "Marsh Co.",
        source: "streams",
        players: "few",
        cents: 410,
      },
    ],
  };
  const home: Page = {
    month: toMonth("2026-12"),
    final: "2027-01-10",
    players: 10,
    under18: false,
    shared: false,
    paid: 0,
    payments: 0,
    waits: 0,
    coming: { cents: 3007, on: "2026-12-15" },
    latest: statement.lines,
    held: [],
    months: [
      { month: november, cents: 2317, paid: null },
      { month: october, cents: 690, paid: null },
    ],
  };
</script>

<Story asChild name="c-earn"><EarnedPage page={home} on /></Story>
<Story asChild name="off">
  <EarnedPage page={{ ...home, months: [], latest: [], coming: null, players: "few" }} on={false} />
</Story>
<Story asChild name="so-far"><EarnedPage page={{ ...home, months: [], latest: [], coming: null }} on /></Story>
<Story asChild name="held">
  <EarnedPage
    page={{
      ...home,
      months: [],
      latest: [],
      coming: null,
      players: "few",
      held: [{ key: "held:one", month: november, cents: 700, reason: "plays" }],
    }}
    on
  />
</Story>
<Story asChild name="young"><EarnedPage page={{ ...home, coming: null, under18: true }} on /></Story>
<Story asChild name="paid">
  <EarnedPage
    page={{
      ...home,
      shared: true,
      coming: null,
      payments: 1,
      paid: 3007,
      months: home.months.map(m => ({ ...m, paid: "2026-12-15" })),
    }}
    on
  />
</Story>
<Story asChild name="c-stmt"><EarnedMonth page={statement} /></Story>
<Story asChild name="returned">
  <EarnedMonth
    page={{
      ...statement,
      cents: 2230,
      lines: [...statement.lines, { key: "players-back", source: "players-back", players: "few", cents: -87 }],
    }}
  />
</Story>
<Story asChild name="asked">
  <EarnedMonth
    page={{
      ...statement,
      questions: [{ line: statement.lines[0]!.key, says: "Why only 11 players?", answer: null, answeredOn: null }],
    }}
  />
</Story>
<Story asChild name="failed"><EarnedMonth page={null} /></Story>
