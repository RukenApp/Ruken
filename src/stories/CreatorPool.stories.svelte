<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import type { PoolAskPage as Question, PoolGame, PoolPage } from "../features/money/creator-pool.ts";
  import {
    toMonth,
    type MoneyPage as Money,
    type StatementPage as Statement,
  } from "../features/money/money.browser.ts";
  import { CreatorPool, MoneyPage, PoolAskPage, StatementPage } from "../features/studio/studio.browser.ts";

  const { Story } = defineMeta({ title: "Studio/Creator pool" });
  const visit = () => undefined,
    form = { visit, percents: [0, 5, 10, 15, 20], splits: [70, 50, 30] };
  const from = toMonth("2027-01"),
    now = { percent: 10, clips: 70 },
    next = { percent: 15, clips: 50 };
  const off: PoolPage = {
    yours: true,
    now: null,
    next: null,
    from,
    again: null,
    ended: false,
    shares: false,
    shared: false,
    ask: null,
    games: [],
  };
  const game: PoolGame = {
    game: "Moss Runner",
    month: toMonth("2026-11"),
    cents: 6440,
    players: 38,
    clips: 26,
    streams: 12,
    creators: [
      { name: "rosaplays", players: 15, cents: 2600 },
      { name: "Leo", players: 12, cents: 1932 },
      { name: "Mia", players: 11, cents: 1908 },
    ],
  };
  const small = (counts: PoolGame["creators"][number]["players"][]): PoolGame => ({
    game: "Moss Runner",
    month: game.month,
    cents: 6440,
    creators: counts.map((players, i) => ({ name: ["rosaplays", "Leo", "Mia"][i]!, players })),
  });
  const on: PoolPage = { ...off, shared: true, now, next: now, games: [game] };
  const ask: Question["ask"] = {
    id: "a".repeat(24),
    state: "open",
    asker: "Mia",
    yours: false,
    deal: next,
    from,
    stuck: false,
    people: [
      { name: "Mia", asker: true, you: false, says: "yes" },
      { name: "Leo", asker: false, you: true, says: "waiting" },
    ],
  };
  const question: Question = {
    ask,
    now,
    next: now,
    again: null,
    shares: [
      { name: "Mia", percent: 60 },
      { name: "Leo", percent: 40 },
    ],
  };
  const mine = { ...ask, yours: true, people: ask.people.map(person => ({ ...person, you: person.asker })) };
  const money: Money = {
    asks: [],
    studios: [{ name: "Pixel Fern", yours: true, open: [], year: null, statements: [], shares: null, waits: [] }],
    pay: null,
    under18: false,
    leastCents: 2500,
    paused: false,
    late: null,
    missing: [],
  };
  const statement: Statement = {
    id: "nov",
    month: game.month,
    studio: "Pixel Fern",
    finalOn: "2026-12-10",
    paid: null,
    coming: null,
    overdue: false,
    cents: 58000,
    fake: 0,
    mayAsk: false,
    questions: [],
    people: [
      { key: "person:0", name: "Mia", you: true, percent: 100, cents: 58000, way: null, mine: null, waits: null },
    ],
    lines: [
      { key: "pool:one", gameId: "one", game: game.game, seconds: 360000, cents: 64400 },
      {
        key: "creators",
        cents: -6440,
        creators: { percent: 10, games: [{ gameId: "one", madeCents: 64400, cents: 6440 }] },
      },
      { key: "creators-back", cents: 40 },
    ],
  };
</script>

<Story asChild name="off"><CreatorPool {...form} page={off} /></Story>
<Story asChild name="on"><CreatorPool {...form} page={on} paid /></Story>
<Story asChild name="asked"><CreatorPool {...form} page={{ ...on, ask: mine }} /></Story>
<Story asChild name="to-answer"><PoolAskPage {visit} page={question} /></Story>
<Story asChild name="changing"><CreatorPool {...form} page={{ ...on, next }} /></Story>
<Story asChild name="shares-asked"><CreatorPool {...form} page={{ ...on, shares: true }} /></Story>
<Story asChild name="off next month"><CreatorPool {...form} page={{ ...on, next: { percent: 0, clips: 70 } }} /></Story>
<Story asChild name="over"><CreatorPool {...form} page={{ ...off, ended: true, again: "2026-12-30" }} /></Story>
<Story asChild name="said no">
  <PoolAskPage
    {visit}
    page={{
      ...question,
      ask: { ...ask, people: ask.people.map(person => (person.you ? { ...person, says: "no" } : person)) },
    }}
  />
</Story>
<Story asChild exportName="ThirtySixAndTwoSmall" name="36 and two small">
  <CreatorPool {...form} page={{ ...on, games: [small([36, "few", "few"])] }} paid />
</Story>
<Story asChild exportName="FifteenAndFourteenAndOneSmall" name="15 and 14 and one small">
  <CreatorPool {...form} page={{ ...on, games: [small([15, 14, "few"])] }} paid />
</Story>
<Story asChild name="Money card">
  <MoneyPage
    {visit}
    page={money}
    pools={{
      asks: [],
      own: {
        now,
        next,
        from,
        ended: false,
        games: [{ game: game.game, month: game.month, cents: game.cents, creators: 3 }],
      },
    }}
  />
</Story>
<Story asChild name="Statement lines"><StatementPage {statement} /></Story>
